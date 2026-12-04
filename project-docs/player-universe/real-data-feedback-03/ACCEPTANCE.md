# Real Data Feedback03

## Follow-up: portrait layers and Game Log

Owner-requested correction after PR111: the photograph is explicitly isolated below identity text and the featured badge shelf, whose buttons retain opaque dark backgrounds. Achievements overrides its legacy90px portrait/grid rules with a full-height background portrait; no Hall artwork is changed. Date/opponent headers and values align left, result headers/tiles align centrally, numeric metrics retain right alignment. Game Log adds the existing canonical opponent logo through the shared sporting-image whitelist, with a missing/broken-image fallback. This is an additive API field; no extra SQL, import, migration or projection preparation is required.

Verification:762 regression tests pass, including the actual PostgreSQL opponent-logo DTO path. Local read-only browser checks cover desktop/mobile Overview and Achievements, matching photo/container height, background positioning, badge hit-testing, no mobile page overflow and explicit table alignment. Production promotion is authorized by the owner's request to complete this pending deployment; final hosted evidence is recorded in its PR.

Focused maintenance on production PR110. Original specification is preserved unchanged; the identical duplicate was not a second work item. Owner authorizes production promotion after regression. No schema, access-policy, published configuration or historical-import changes.

## Source and shared contract

HMS public game metadata has nested GameStars[].Player.playerId and Lineups[].Player.logoUrl. The canonical adapter previously omitted GameStars. A shared versioned evidence mapper now binds game date, both teams, final scores and roster membership before accepting awards; absent/malformed evidence stays unknown, an explicit empty array is known zero. Duplicate or foreign awards invalidate evidence. All existing summary, performance, milestone, achievement and log consumers share the same verified-star contract. Official rankings retain their existing verified source.

The operator's current-season HMS table has Petr Urban / Fanklub Lev Praha:9 starts,1 Star; Projektový ústav:9 starts,0 Stars. The award is recorded on2026-11-02 in game f62e6f1f-98ca-11f1-8bdf-ef2495d048f3. Source screenshots and private source comparison are retained outside Git; no registrations or credentials are copied into documentation. The other awarded player in that report provides a second representative reconciliation. Earlier historical Stars remain unknown until their source evidence is prepared; this task does not claim complete career award coverage. Existing Star Club thresholds are preserved.

Portrait metadata updates piggyback on existing official-statistics refreshes and finished-game imports. Safe image metadata is changed only when different, stored in the existing prepared state, preserved atomically through statistical rebuilds and gated by existing portrait permission. No visitor upstream fetch, database write, new table, scheduled job or organization-wide projection rebuild is introduced.

## Presentation

The existing hero now uses full-height object-fit photographs with intersecting soft edge masks, natural proportions and initials fallback. Team logos are deduplicated in the applicable context; a logo selects that team, updates branding/statistics and reorders the remaining logos. Externally locked team contexts stay locked. The shared Game Log uses historical metric icons/colors, includes known points/TM/Stars, and makes the result tile the existing Game Report link. Missing scores retain an accessible report fallback.

Both goal maps retain canonical categorical bubbles, selected-zone interactions, filters, red net frame and concise coverage. The technical expandable methodology and zone listing are removed. A categorical-zone caption avoids implying measured coordinates. No Hall artwork changes.

## Bounded correction runbook

Use the existing protected population operator, operation evidence, one owned finished game per request. It refreshes source metadata only, applies an idempotent CAS correction and marks affected player projections dirty through the existing database function. Immediately drain affected statistics/achievements in batches of2 before the next game. Refresh supported official ranking caches after the last generation change. Never restart history for this correction. Source transfer is bounded to4MB, one upstream request,100 SQL/20seconds per operator batch; campaign cost and pressure guards remain active.

## Verification

Local in-memory PostgreSQL integration and browser fixtures exercise real shared handlers without a production database. Targeted coverage includes source identity, missing/zero, replay, award revocation, tenant boundaries, portrait-only updates surviving rebuilds, multi-team selection and locked scopes. Full regression:762 tests passed before the final UI binding correction; final rerun and production execution evidence follow in the delivery record. Desktop/mobile browser checks found and corrected the missing team-button binding;390px has no horizontal page overflow. Production visual and source verification remain a release gate, not a claim of completed deployment in this document.

Deferred: Cards, Spotlight, final achievement artwork, older Stars catch-up and older-season historical import. No statistical values or photographs are fabricated.
