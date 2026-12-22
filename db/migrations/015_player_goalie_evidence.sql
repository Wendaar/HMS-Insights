-- Bounded goalie evidence correction. No automatic history refresh or queue update.
begin;
create or replace function player_intelligence_refresh_game(target uuid) returns void language plpgsql as $$
declare g games%rowtype;
begin
 perform pg_advisory_xact_lock(hashtextextended(lower(target::text),0));
 select * into g from games where game_id=target;
 if not found then return; end if;
 if g.status<>'FINISHED' then delete from player_intelligence_facts where game_id=target; return; end if;
 with roster as (
  select (r->>'id')::uuid player_id,(r->>'teamId')::uuid team_id,
   case when (r->>'isGoalie')::boolean then 'goalie' else 'skater' end role,r
  from jsonb_array_elements(coalesce(g.event_snapshot->'roster','[]')) r
 ), people as (
  select player_id,team_id,'skater' role from player_game_stats where game_id=target
  union select player_id,team_id,'goalie' from goalie_game_stats where game_id=target
  union select player_id,team_id,role from roster
 ), values_to_store as (
 select g.organization_id,p.player_id,g.game_id,p.role,p.team_id,g.competition_id,g.season_id,g.group_id,g.phase_id,g.played_on,g.started_at,
 jsonb_build_object(
  'opponentId',case when p.team_id=g.home_team_id then g.away_team_id else g.home_team_id end,
  'opponentLogoUrl',case when p.team_id=g.home_team_id then (select team_logo_url from team_game_stats where game_id=target and team_id=g.away_team_id) else (select team_logo_url from team_game_stats where game_id=target and team_id=g.home_team_id) end,
  'reportVerified',not coalesce((g.event_snapshot->>'acceptanceFixture')::boolean,false),
  'evidence',case when g.event_snapshot->>'playerEvidenceSource' in ('verified-source','synthetic-acceptance') then jsonb_build_object(
   'source',g.event_snapshot->>'playerEvidenceSource',
   'pimVerified',g.event_snapshot #> array['playerEvidence',p.player_id::text,'pimVerified'],
   'gaVerified',g.event_snapshot #> array['playerEvidence',p.player_id::text,'gaVerified'],
   'appearanceVerified',g.event_snapshot #> array['playerEvidence',p.player_id::text,'appearanceVerified'],
   'appearanceKnown',g.event_snapshot #> array['playerEvidence',p.player_id::text,'appearanceKnown'],
   'shotsVerified',g.event_snapshot #> array['playerEvidence',p.player_id::text,'shotsVerified'],
   'timeOnIceVerified',g.event_snapshot #> array['playerEvidence',p.player_id::text,'timeOnIceVerified'],
   'toiSeconds',g.event_snapshot #> array['playerEvidence',p.player_id::text,'toiSeconds'],
   'winVerified',g.event_snapshot #> array['playerEvidence',p.player_id::text,'winVerified'],
   'shutoutVerified',g.event_snapshot #> array['playerEvidence',p.player_id::text,'shutoutVerified'],
   'starsVerified',g.event_snapshot #> array['playerEvidence',p.player_id::text,'starsVerified'],
   'stars',g.event_snapshot #> array['playerEvidence',p.player_id::text,'stars']) else null end,
  'name',coalesce(s.player_name,k.player_name,r.r->>'name',''),
  'portraitUrl',coalesce(s.player_image_template_url,s.player_image_url,k.player_image_template_url,k.player_image_url,r.r->>'imageUrl'),
  'number',r.r->'number','position',r.r->>'position',
  'team',t.team_name,'teamLogoUrl',coalesce(t.team_logo_template_url,t.team_logo_url),'color',t.primary_color,
  'competition',g.competition_name,'season',g.season_name,'group',g.group_name,'phase',g.phase_name,
  'opponent',case when p.team_id=g.home_team_id then g.away_team_name else g.home_team_name end,
  'score',concat(g.home_score,':',g.away_score),'result',t.result,
  'goals',case when g.event_snapshot #>> '{collections,goals}'='true' and not coalesce(g.score_was_overridden,false) then s.goals else null end,
  'assists',case when g.event_snapshot #>> '{collections,goals}'='true' and not coalesce(g.score_was_overridden,false) then s.assists else null end,
  'pim',case when p.role='goalie' then case when g.event_snapshot #>> array['playerEvidence',p.player_id::text,'pimVerified']='true' and g.event_snapshot->>'playerEvidenceSource'='verified-source' then (g.event_snapshot #>> array['playerEvidence',p.player_id::text,'pim'])::numeric else null end when g.event_snapshot #>> '{collections,penalties}'='true' then s.pim else null end,
  'saves',case when g.event_snapshot->>'playerEvidenceSource'='verified-source' and g.event_snapshot #>> array['playerEvidence',p.player_id::text,'shotsVerified']='true' then (g.event_snapshot #>> array['playerEvidence',p.player_id::text,'attributedSaves'])::numeric when g.event_snapshot #>> '{collections,saves}'='true' then k.saves else null end,
  'ga',case when g.event_snapshot->>'playerEvidenceSource'='verified-source' and g.event_snapshot #>> array['playerEvidence',p.player_id::text,'gaVerified']='true' then (g.event_snapshot #>> array['playerEvidence',p.player_id::text,'attributedGA'])::numeric when g.event_snapshot #>> '{collections,goals}'='true' and not coalesce(g.score_was_overridden,false) then k.goals_against else null end,
  'goalieComplete',false,
  'importedAt',g.updated_at
 ) fact
 from people p left join player_game_stats s on s.game_id=target and s.player_id=p.player_id
 left join goalie_game_stats k on k.game_id=target and k.player_id=p.player_id
 left join roster r on r.player_id=p.player_id and r.team_id=p.team_id and r.role=p.role
 left join team_game_stats t on t.game_id=target and t.team_id=p.team_id
 where p.team_id in (g.home_team_id,g.away_team_id)
 )
 insert into player_intelligence_facts select * from values_to_store
 on conflict(organization_id,player_id,game_id,role) do update set
 team_id=excluded.team_id,competition_id=excluded.competition_id,season_id=excluded.season_id,group_id=excluded.group_id,phase_id=excluded.phase_id,
 played_on=excluded.played_on,started_at=excluded.started_at,fact=excluded.fact
 where (player_intelligence_facts.team_id,player_intelligence_facts.competition_id,player_intelligence_facts.season_id,player_intelligence_facts.group_id,player_intelligence_facts.phase_id,player_intelligence_facts.played_on,player_intelligence_facts.started_at,player_intelligence_facts.fact-'importedAt')
 is distinct from (excluded.team_id,excluded.competition_id,excluded.season_id,excluded.group_id,excluded.phase_id,excluded.played_on,excluded.started_at,excluded.fact-'importedAt');
 delete from player_intelligence_facts f where f.game_id=target and not exists (
  select 1 from player_game_stats s where s.game_id=target and s.player_id=f.player_id and f.role='skater'
  union all select 1 from goalie_game_stats k where k.game_id=target and k.player_id=f.player_id and f.role='goalie'
  union all select 1 from jsonb_array_elements(coalesce(g.event_snapshot->'roster','[]')) r where lower(r->>'id')=f.player_id::text and (case when (r->>'isGoalie')::boolean then 'goalie' else 'skater' end)=f.role
 );
end $$;

commit;
