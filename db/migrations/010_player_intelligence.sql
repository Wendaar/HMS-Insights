-- Additive, explicit migration. Public readers never run DDL.
begin;
create table if not exists player_intelligence_state (
 organization_id uuid not null, player_id uuid not null,
 generation bigint not null default 1, cached_generation bigint not null default 0,
 projection jsonb,
 retry_after timestamptz not null default now(),attempts integer not null default 0,
 updated_at timestamptz not null default now(), aggregated_at timestamptz,
 primary key (organization_id,player_id)
);
create index if not exists player_intelligence_dirty_idx on player_intelligence_state (organization_id,updated_at) where generation<>cached_generation;
create table if not exists player_intelligence_facts (
 organization_id uuid not null, player_id uuid not null, game_id uuid not null references games(game_id) on delete cascade,
 role text not null check(role in ('skater','goalie')), team_id uuid not null,
 competition_id uuid not null, season_id uuid not null, group_id uuid not null, phase_id uuid not null,
 played_on date not null, started_at timestamp not null, fact jsonb not null,
 primary key(organization_id,player_id,game_id,role)
);
create index if not exists player_intelligence_log_idx on player_intelligence_facts (organization_id,player_id,role,played_on desc,started_at desc,game_id desc);
create table if not exists player_intelligence_rankings (
 organization_id uuid not null, scope_key text not null, role text not null,
 projection jsonb not null, source_generation bigint not null, refreshed_at timestamptz not null default now(),
 primary key(organization_id,scope_key,role)
);
create table if not exists player_intelligence_organizations(organization_id uuid primary key,generation bigint not null default 1);
create table if not exists player_intelligence_ranking_items (
 organization_id uuid not null,scope_key text not null,role text not null,record_key text not null,
 player_id uuid not null,context_team_key text not null,projection jsonb not null,
 primary key(organization_id,scope_key,role,record_key),
 foreign key(organization_id,scope_key,role) references player_intelligence_rankings(organization_id,scope_key,role) on delete cascade
);
create index if not exists player_intelligence_rank_player_idx on player_intelligence_ranking_items(organization_id,scope_key,role,player_id,context_team_key);
create table if not exists player_intelligence_publications (
 namespace text not null, organization_id uuid not null, player_id uuid not null,
 public boolean not null default false, portrait_allowed boolean not null default false,
 revision bigint not null default 1, updated_at timestamptz not null default now(),
 primary key(namespace,organization_id,player_id)
);
-- Every changed contribution invalidates a persistent generation in the same
-- transaction. Cascades on deletion retain identity/policy but remove all facts.
create or replace function player_intelligence_dirty() returns trigger language plpgsql as $$
begin
 -- Acquire tenant generation before individual players consistently, avoiding
 -- opposite player-order deadlocks between two imported games of one tenant.
 insert into player_intelligence_organizations values(coalesce(new.organization_id,old.organization_id),1)
 on conflict(organization_id) do update set generation=player_intelligence_organizations.generation+1;
 insert into player_intelligence_state(organization_id,player_id) values(coalesce(new.organization_id,old.organization_id),coalesce(new.player_id,old.player_id))
 on conflict(organization_id,player_id) do update set generation=player_intelligence_state.generation+1,updated_at=now(),retry_after=now(),attempts=0;
 -- Keep owned scope proof for a bounded lazy refresh. Public reads require the
 -- exact current generation, so an older ranking can never be served here.
 return null;
end $$;
drop trigger if exists player_intelligence_fact_dirty on player_intelligence_facts;
create trigger player_intelligence_fact_dirty after insert or update or delete on player_intelligence_facts for each row execute function player_intelligence_dirty();

-- Called at deferred commit time after canonical writes, including legacy writers. Facts
-- contain an allowlisted contribution, never the source response or biography.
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
  'name',coalesce(s.player_name,k.player_name,r.r->>'name',''),
  'portraitUrl',coalesce(s.player_image_template_url,s.player_image_url,k.player_image_template_url,k.player_image_url,r.r->>'imageUrl'),
  'number',r.r->'number','position',r.r->>'position',
  'team',t.team_name,'teamLogoUrl',coalesce(t.team_logo_template_url,t.team_logo_url),'color',t.primary_color,
  'competition',g.competition_name,'season',g.season_name,'group',g.group_name,'phase',g.phase_name,
  'opponent',case when p.team_id=g.home_team_id then g.away_team_name else g.home_team_name end,
  'score',concat(g.home_score,':',g.away_score),'result',t.result,
  'goals',case when g.event_snapshot #>> '{collections,goals}'='true' and not coalesce(g.score_was_overridden,false) then s.goals else null end,
  'assists',case when g.event_snapshot #>> '{collections,goals}'='true' and not coalesce(g.score_was_overridden,false) then s.assists else null end,
  'pim',case when g.event_snapshot #>> '{collections,penalties}'='true' then s.pim else null end,
  'saves',case when g.event_snapshot #>> '{collections,saves}'='true' then k.saves else null end,
  'ga',case when g.event_snapshot #>> '{collections,goals}'='true' and not coalesce(g.score_was_overridden,false) then k.goals_against else null end,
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
  union all select 1 from jsonb_array_elements(coalesce(g.event_snapshot->'roster','[]')) r where r->>'id'=f.player_id::text and (case when (r->>'isGoalie')::boolean then 'goalie' else 'skater' end)=f.role
 );
end $$;
create or replace function player_intelligence_game_changed() returns trigger language plpgsql as $$
begin
 if tg_op='UPDATE' and old.organization_id<>new.organization_id then raise exception 'Game organization cannot change'; end if;
 perform player_intelligence_refresh_game(new.game_id); return null;
end $$;
drop trigger if exists player_intelligence_game_changed on games;
create constraint trigger player_intelligence_game_changed after insert or update on games deferrable initially deferred for each row execute function player_intelligence_game_changed();
create or replace function player_intelligence_child_changed() returns trigger language plpgsql as $$
begin perform player_intelligence_refresh_game(coalesce(new.game_id,old.game_id)); return null; end $$;
drop trigger if exists player_intelligence_child_changed on player_game_stats;
create constraint trigger player_intelligence_child_changed after insert or update or delete on player_game_stats deferrable initially deferred for each row execute function player_intelligence_child_changed();
drop trigger if exists player_intelligence_child_changed on goalie_game_stats;
create constraint trigger player_intelligence_child_changed after insert or update or delete on goalie_game_stats deferrable initially deferred for each row execute function player_intelligence_child_changed();
drop trigger if exists player_intelligence_child_changed on team_game_stats;
create constraint trigger player_intelligence_child_changed after insert or update or delete on team_game_stats deferrable initially deferred for each row execute function player_intelligence_child_changed();
-- Ownership guard also survives the existing delete/reinsert import transaction.
-- Immutable ownership ledger prevents delete/reinsert tenant reassignment.
create table if not exists player_intelligence_game_owners(game_id uuid primary key,organization_id uuid not null,deleted boolean not null default false,deletion_verified_at timestamptz);
insert into player_intelligence_game_owners(game_id,organization_id) select game_id,organization_id from games on conflict do nothing;
create or replace function player_intelligence_owner() returns trigger language plpgsql as $$
begin
 insert into player_intelligence_game_owners(game_id,organization_id) values(new.game_id,new.organization_id) on conflict do nothing;
 if not exists(select 1 from player_intelligence_game_owners where game_id=new.game_id and organization_id=new.organization_id) then raise exception 'Game organization cannot change'; end if;
 if exists(select 1 from player_intelligence_game_owners where game_id=new.game_id and deleted) then raise exception 'Verified deleted game cannot be reimported'; end if;
 return new;
end $$;
drop trigger if exists player_intelligence_owner on games;
create trigger player_intelligence_owner before insert or update on games for each row execute function player_intelligence_owner();
commit;
