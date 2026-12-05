// Preparation consumes goals and venue proof, not full reports/rosters/media.
// Keep exact goal objects (including duplicates) and the original event bound.
// Canonical game storage and public Game Report reads remain untouched.
export const playerPreparationSnapshotSQL=`jsonb_build_object(
 'collections',g.event_snapshot->'collections','clockBasis',g.event_snapshot->'clockBasis',
 'acceptanceFixture',g.event_snapshot->'acceptanceFixture',
 'reviewedVenue',g.event_snapshot->'reviewedVenue','verifiedVenue',g.event_snapshot->'verifiedVenue',
 'sourceEventCount',case when jsonb_typeof(g.event_snapshot->'events')='array' then jsonb_array_length(g.event_snapshot->'events') else null end,
 'events',case when jsonb_typeof(g.event_snapshot->'events')='array' then
  (select coalesce(jsonb_agg(event order by event_order),'[]'::jsonb) from jsonb_array_elements(g.event_snapshot->'events') with ordinality as source(event,event_order) where event->>'type'='goal')
  else null end
)`;
