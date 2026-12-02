# HMS Player Universe — V2a Real Data Pilot

## Project status

The product owner accepts the V2a visual direction and wants to validate the existing Player Universe against representative real PHM sporting data before proceeding with additional feature modules.

Continue from PR #89 and its dependencies #88 and #87.

Do not start V2b yet.

## 1. Existing documentation and visual references

Follow AGENTS.md and read the current Player Universe architecture, data audit, implementation and V2a acceptance documentation.

Preserve the approved reference package:

- `project-docs/player-universe/v2a/V2A-CODEX-SPEC.md`
- `project-docs/player-universe/v2a/V2A-VISUAL-PROTOTYPE.html`
- `project-docs/player-universe/v2a/V2A-DESKTOP.png`
- `project-docs/player-universe/v2a/V2A-MOBILE.png`
- `project-docs/player-universe/v2a/ACCEPTANCE.md`

Do not redesign the accepted V1/V2a components.

## 2. Objective

Prepare a limited real-data pilot in the existing isolated hosted Preview environment.

Use actual verified PHM sporting records to validate the complete V1 and V2a functionality, statistical integrity, data completeness, visual presentation and performance.

Retain all existing synthetic DEMO profiles for future development and regression testing.

## 3. Real data inventory

First perform an authorized, bounded, read-only inventory of available sources.

Inspect:

- Existing imported canonical game records.
- Available historical seasons.
- Competition, group, phase and team coverage.
- Player and goalie game statistics.
- Official HMS statistical tables.
- Goal, assist and penalty event coverage.
- Game Stars.
- Available player portraits and team logos.
- Existing Game Report references.

Prefer reusing existing imported records instead of repeating historical HMS requests.

Report expected, available, missing and usable data separately.

Do not mark history as complete without supporting evidence.

## 4. Secure data access

Reuse existing approved server-side integration mechanisms.

Do not copy privileged production credentials into Preview.

If an approved read-only source access path is unavailable, use permitted public sporting data or propose a narrowly scoped, sanitized export for explicit authorization.

Do not bypass existing environment isolation or organization verification.

No private registration data, contact information, exact birth dates or recognition records may be exported.

## 5. Representative real-player selection

Select approximately 6–10 suitable PHM pilot profiles, subject to verified availability and publication permission.

Include:

- Experienced skater with extensive historical records.
- Multi-season player.
- Multi-team player.
- Productive scorer.
- Goalie.
- Rookie with limited history.
- Player with significant penalty history.
- Player with strong penalty-free performance.

Where available, prepare the product owner's own sporting profile as a protected test case. Resolve the correct player identity through verified organization/player records rather than name matching alone.

Avoid unnecessary expansion of the pilot population.

## 6. Data preparation

Build or extend the reviewed real-data provenance adapter.

Reuse the existing canonical import, Player Intelligence contribution, aggregation, cache and generation-invalidation mechanisms.

The same statistical calculations must process synthetic and real records.

Do not create a parallel analytics implementation specifically for real players.

Prepare bounded, resumable import or projection batches.

Use an explicit dry run with estimated game counts, API requests, storage and runtime before larger imports.

Prevent duplicate game contributions.

Preserve historical source provenance, missing-data states and organization ownership.

Never mix synthetic fixtures into real-player histories.

## 7. Validate every existing module

Validate the following against real sporting records:

### V1 modules

- Player Identity.
- Context Selector.
- Career Overview.
- Player Rankings.
- Historical Breakdown.
- Game Log.

### V2a modules

- Current Form.
- Adaptive Milestones / Road to Glory.
- Personal Bests.
- Player Development.
- Fair Play.
- Opponent DNA.

For each module, document which metrics are fully supported, partial or unavailable.

Reconcile representative calculations independently against canonical game facts and official HMS statistics where comparable.

Investigate discrepancies instead of silently adjusting values.

## 8. Goalie data integrity

Specifically investigate actual goalie appearance, saves, goals against, shots faced, shutout and time-on-ice evidence.

Do not reuse synthetic eligibility evidence for real goalies.

Do not infer verified appearances from lineup membership.

Do not calculate pooled GAA without valid playing time.

Do not publish misleading save percentage, wins or shutouts from incomplete attribution.

Show official exact-scope rates where permitted by the existing statistical rules.

Missing upstream data must remain unavailable.

## 9. Preview access and publication

Keep existing DEMO profiles available and explicitly labelled.

Add a clear protected Real Data Pilot entry point with named player selection and direct test links.

Use the existing profile management and Site Builder workflows.

Real-player profiles must remain protected and unpublished by default.

Any broader public publication requires separate policy review and authorization.

Use portraits only when permitted.

Verify that demo, real pilot and existing PHM/EUCHL configurations remain isolated.

Do not publish real profiles through existing production portals.

## 10. Visual acceptance

The approved V2a reference package remains the visual source of truth.

Compare actual real-player profiles against the accepted V1/V2a implementation.

Test:

- Long real player names.
- Czech diacritics.
- Different team logos and colors.
- Real portrait proportions.
- Missing portraits.
- Large career totals.
- Sparse histories.
- Incomplete statistical modules.
- Multiple seasons and team contexts.
- Desktop, mobile and iframe layouts.

Provide desktop and mobile screenshots of representative real-player profiles.

Do not hide legitimate data limitations by inserting mock values.

Make only necessary responsive, overflow or data-state corrections.

Document significant visual deviations.

## 11. Performance and operating cadence

Measure and report:

- Source API calls required for preparation.
- Existing imported-data reuse.
- Preparation time per player and game batch.
- Database storage and query costs.
- Warm profile and module p50/p95.
- Cold-start observations.
- Concurrent requests.
- Browser payload sizes.
- Historical synchronization and retry behavior.

Profile requests must not trigger full historical HMS retrieval.

Preserve bounded reads, persistent projections, publication checks and no continuous polling.

Propose a future operating cadence for updating profiles following finished games and corrections.

Do not introduce a new paid service or continuous synchronization job in this task.

## 12. Safety and regression requirements

- No production database migration.
- No production deployment or merge.
- No production configuration changes.
- No writes to HMS.
- No production credentials in Preview.
- No large-scale unbounded historical backfill.
- No impact on Broadcast, OBS, Social Studio or existing Public Portals.
- No unrelated feature development.
- Preserve all V1/V2a synthetic regression scenarios.

Run targeted and full regression tests.

Verify current migration and stacked PR compatibility.

## 13. Delivery

Deliver:

1. Working protected Real Data Pilot in the existing isolated hosted Preview.
2. Direct links to representative real-player profiles.
3. Direct link to the pilot player directory.
4. Existing DEMO profile links.
5. Real-data coverage and discrepancy report.
6. Independent statistical reconciliation results.
7. Desktop and mobile screenshots.
8. Performance measurements.
9. Remaining HMS API dependencies.
10. Recommended production data synchronization and release approach.
11. Reviewable PR with explicit branch dependencies.

Document actual limitations and distinguish verified real data from synthetic test evidence.

Proceed autonomously through safe, reversible work within the approved scope.

If a secure real-data access dependency blocks the pilot, stop at that boundary, explain precisely what authorization or export is needed, and retain all completed work.

Stop after Real Data Pilot delivery for product-owner acceptance.

Do not implement V2b or deploy to production.