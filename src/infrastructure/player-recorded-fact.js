import {recordedSourceVersion} from '../domain/player-recorded-fact.js';
export const recordedGameFingerprintSQL=`md5(concat_ws('|',g.game_id,g.organization_id,g.played_on,g.status,g.home_team_id,g.away_team_id,g.home_score,g.away_score,g.updated_at))`;
export const validRecordedSourceSQL=`rs.tool='player-preparation' and rs.organization=g.organization_id::text and rs.slug='recorded-source-'||g.game_id::text and rs.draft->>'version'='${recordedSourceVersion}' and rs.draft->>'fingerprint'=${recordedGameFingerprintSQL}`;
// One compact context for paged reads and preparation. Source cache is tenant-
// and revision-bound; public requests never fetch sources or prepare history.
export const playerRecordedFactSQL=`f.fact
 || coalesce(g.event_snapshot #> array['recordedPlayerFacts',f.player_id::text||'|'||f.role],'{}'::jsonb)
 || coalesce((select rs.draft #> array['players',f.player_id::text||'|'||f.role] from hms_tool_instances rs where ${validRecordedSourceSQL}),'{}'::jsonb)
 || jsonb_build_object('recordedContext',jsonb_build_object(
 'teamResult',case when g.home_score=g.away_score then 'DRAW' when (f.team_id=g.home_team_id and g.home_score>g.away_score) or (f.team_id=g.away_team_id and g.away_score>g.home_score) then 'WIN' else 'LOSS' end,
 'teamGA',case when f.team_id=g.home_team_id then g.away_score else g.home_score end,
 'teamSaves',case when f.team_id=g.home_team_id then g.event_snapshot #> '{recordedTeamTotals,homeSaves}' else g.event_snapshot #> '{recordedTeamTotals,awaySaves}' end,
 'savesKnown',g.event_snapshot #>> '{collections,saves}'='true' and jsonb_typeof(g.event_snapshot->'events')='array',
 'goalsKnown',g.event_snapshot #>> '{collections,goals}'='true' and jsonb_typeof(g.event_snapshot->'events')='array',
 'penaltiesKnown',g.event_snapshot #>> '{collections,penalties}'='true' and jsonb_typeof(g.event_snapshot->'events')='array') ||
 (select jsonb_build_object(
 'saveEvents',count(*) filter(where e->>'type'='save' and lower(e->>'teamId')=f.team_id::text),
 'namedSaves',count(*) filter(where e->>'type'='save' and lower(e->>'teamId')=f.team_id::text and e #>> '{player,id}' is not null),
 'ownSaves',count(*) filter(where e->>'type'='save' and lower(e->>'teamId')=f.team_id::text and lower(e #>> '{player,id}')=f.player_id::text),
 'goalEvents',count(*) filter(where e->>'type'='goal' and lower(e->>'teamId')=case when f.team_id=g.home_team_id then g.away_team_id else g.home_team_id end::text),
 'namedGA',count(*) filter(where e->>'type'='goal' and lower(e->>'teamId')=case when f.team_id=g.home_team_id then g.away_team_id else g.home_team_id end::text and e #>> '{allowedBy,id}' is not null),
 'ownGA',count(*) filter(where e->>'type'='goal' and lower(e->>'teamId')=case when f.team_id=g.home_team_id then g.away_team_id else g.home_team_id end::text and lower(e #>> '{allowedBy,id}')=f.player_id::text),
 'penaltyEvents',count(*) filter(where e->>'type'='penalty' and lower(e #>> '{player,id}')=f.player_id::text),
 'timedPenalties',count(e->>'penaltyMinutes') filter(where e->>'type'='penalty' and lower(e #>> '{player,id}')=f.player_id::text),
 'pim',coalesce(sum((e->>'penaltyMinutes')::numeric) filter(where e->>'type'='penalty' and lower(e #>> '{player,id}')=f.player_id::text),0))
 from jsonb_array_elements(case when jsonb_typeof(g.event_snapshot->'events')='array' then g.event_snapshot->'events' else '[]'::jsonb end) e))`;
