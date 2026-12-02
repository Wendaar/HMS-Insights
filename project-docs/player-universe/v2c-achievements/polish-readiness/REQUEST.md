# HMS Player Universe — V2c.1 Polish & Production Readiness

Continue from PR #95 and its dependencies, including PR #94.

The product owner accepts continuing with the existing functional architecture but does not yet accept the visual quality of Hall of Glory.

We are changing the immediate development priority.

Before implementing Collectible Player Cards or Broadcast Spotlight, prepare Player Universe for actual PHM sporting data and controlled production rollout.

## Work package A — Focused visual polish

### 1. Hover and focus states

Correct the Hall of Glory gateway hover/focus styling.

The current light/white hover background causes insufficient contrast with light foreground text.

Use a consistent dark elevated surface, subtle gold/teal border emphasis and accessible text contrast.

Inspect all buttons, cards, gateway tiles, badge details and navigation states for equivalent issues.

### 2. Achievement Badge component

The current trophy/ribbon graphics are not accepted as final artwork.

Create or refactor a reusable Achievement Badge presentation component with clearly separated data and visual assets.

Support:

- Achievement family.
- Metric and attained threshold.
- Tier.
- Unlocked, locked, in-progress and unavailable states.
- Compact, standard and large display variants.
- Accessible labels.
- Replaceable SVG, PNG or WebP artwork.
- Organization-specific asset overrides as a future extension.

Preserve existing achievement IDs and statistical contracts.

Do not couple achievement calculations to SVG geometry or individual artwork files.

Use a centralized asset registry or equivalent existing component mechanism.

The owner expects that a professional graphic designer may supply replacement artwork later.

Fix centering, overflowing numbers, text overlaps, inconsistent icon sizes and alignment.

Use clean temporary assets until the final artwork is supplied.

Do not spend excessive development time inventing final trophy artwork.

### 3. Hall artwork

Make the entrance artwork replaceable independently from the application.

Preserve readable hero typography and responsive composition.

The current schematic trophy illustration is temporary.

Do not introduce a runtime image-generation service.

### 4. Preserve functionality

Retain the six gateways, navigation, achievement details, progress, evidence, featured header badges and unlock behavior.

Do not change approved achievement rules merely to improve presentation.

## Work package B — Production Readiness

### 1. Review current implementation and release dependencies

Inspect:

- All stacked Player Universe PRs #87–#95.
- Current main.
- AGENTS.md.
- MASTER-ROADMAP.md.
- DESIGN-PRINCIPLES.md.
- HMS-SPORT-UI.md.
- All existing acceptance reports.
- Official Closing PR #82.
- Database migrations 009–013.

Prepare the correct integration, review and migration order.

Do not merge or deploy during this task.

### 2. Real PHM data inventory

Perform an authorized, bounded, read-only inventory of actual data availability.

Determine:

- Number of real players.
- Existing imported games.
- Available historical seasons.
- Coverage per season, competition, group and team.
- Existing official statistics and rankings.
- Příklepy and Game Stars coverage.
- Venue metadata and verified physical-site identities.
- Published All-Stars.
- Actual HMS Awards assignment availability.
- Goalie appearance, save and TOI coverage.
- Portrait and media permissions.

Prefer existing imported canonical records over repeated HMS requests.

Distinguish verified facts from missing, incomplete or unavailable data.

Do not introduce privileged production credentials into Preview.

If an approved read-only source path is unavailable, identify the exact required authorization or sanitized export.

### 3. Production preparation model

Design a controlled, resumable initial preparation of actual PHM player profiles.

Reuse the existing Player Intelligence and Achievement Engine.

Before any large preparation, report:

- Estimated player and game counts.
- Upstream request counts.
- Database reads and writes.
- Transaction counts.
- Storage requirements.
- Expected preparation duration.
- Estimated Vercel and Neon resource costs.

Use bounded batches, coalesced generations, existing cache infrastructure and changed-data-only writes.

Do not introduce a second player database.

Do not perform a full historical backfill during this task.

### 4. Incremental operating workflow

Define how prepared player statistics, rankings and achievements will remain up to date following:

- Finished game import.
- Game correction or deletion.
- Award assignment or removal.
- All-Stars publication.
- Official Closing publication.
- Achievement catalogue version changes.

Integrate with the existing authorized synchronization workflow where possible.

Avoid independent continuous polling jobs for each Player Universe module.

A visitor must never trigger preparation, historical imports or recalculation.

Evaluate the current manual drain requirements and recommend a reliable, cost-efficient operating cadence.

### 5. Capacity and cost

Review PR #95 performance evidence.

The paced 500-player workload succeeded, but the abrupt 500-arrival local scenario produced 488 HTTP 429 responses under the inherited guard.

Do not claim production burst readiness based on paced local tests.

Investigate:

- Existing per-organization and per-process limits.
- Shared database connection limits.
- Bounded queues and backpressure.
- Retry-After handling.
- Jittered and bounded client retries.
- Request cancellation and deduplication.
- Static asset caching.
- Safe prepared-response caching compatible with publication revocation.
- Vercel invocations and billed resource consumption.
- Neon compute, storage and transfer usage.

Do not simply remove protective limits.

Prepare safe load-test stages and stop thresholds.

No aggressive hosted load testing without explicit quota and budget approval.

No new paid infrastructure.

### 6. Controlled production rollout plan

Prepare a staged release:

Stage 1: Deploy integrated code with new features disabled by default.

Stage 2: Rehearse and verify additive database migrations in an isolated environment.

Stage 3: Prepare and reconcile a limited real PHM cohort.

Stage 4: Protected production verification with authorized operators.

Stage 5: Closed beta with approximately 10–20 explicitly approved players.

Stage 6: Gradual public activation through existing Site Builder and player publication controls.

Adjust technical ordering where necessary, ensuring migrations are available before dependent functionality is activated.

Player Universe must be independently disableable without impacting existing applications.

Provide rollback instructions that preserve canonical sporting records and do not disrupt Broadcast Studio, Social Studio, Game Center or existing portals.

### 7. Data visibility

Do not fabricate unavailable awards, portraits or statistics.

Unsupported modules must remain configurable, hidden or clearly unavailable.

Do not require every future Player Universe module or upstream HMS field to be complete before releasing the supported core.

Public publication must remain explicitly authorized.

## Delivery

Deliver:

- Updated isolated Preview with the focused visual fixes.
- Reusable achievement artwork component documentation.
- Real PHM data availability report.
- Production integration and migration plan.
- Initial preparation and incremental synchronization plan.
- Capacity and cost report.
- Closed-beta and public-beta rollout checklist.
- Monitoring and rollback instructions.
- Regression and visual acceptance evidence.
- Reviewable PR and updated MASTER-ROADMAP.md.

Preserve original approved visual reference artifacts. Record the owner's current visual feedback as a separate revision.

Do not start Collectible Player Cards or Broadcast Spotlight.

Do not merge, migrate production databases, publish real profiles or deploy production in this task.

Stop with an explicit GO / NO-GO recommendation and the exact remaining blockers for production rollout.