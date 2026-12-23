// Bounded joins used by both preparation and the paged game log. No source HTTP
// calls or writes on a visitor request. Explicit individual source values win.
export const playerRecordedFactSQL=`f.fact || case when f.role='goalie' then jsonb_build_object(
 'ga',case when f.fact->>'recordedSourceRevision'='hms-recorded-player-v1' or f.fact #>> '{evidence,gaVerified}'='true' or f.fact #>> '{evidence,shotsVerified}'='true' then f.fact->'ga' else to_jsonb(case when f.team_id=g.home_team_id then g.away_score else g.home_score end) end,
 'saves',coalesce(nullif(f.fact->'saves','null'::jsonb),case when g.event_snapshot #>> '{collections,saves}'='true' and jsonb_typeof(g.event_snapshot->'events')='array' then (select to_jsonb(count(*)) from jsonb_array_elements(g.event_snapshot->'events') e where e->>'type'='save' and lower(e->>'teamId')=f.team_id::text) end),
 'pim',coalesce(nullif(f.fact->'pim','null'::jsonb),case when g.event_snapshot #>> '{collections,penalties}'='true' and jsonb_typeof(g.event_snapshot->'events')='array' then (select case when count(*)=count(e->>'penaltyMinutes') then to_jsonb(coalesce(sum((e->>'penaltyMinutes')::numeric),0)) else null end from jsonb_array_elements(g.event_snapshot->'events') e where e->>'type'='penalty' and lower(e #>> '{player,id}')=f.player_id::text) end)
 ) else '{}'::jsonb end`;
