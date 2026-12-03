# HMS Player Universe — V0: Product Architecture & Data Audit

**Repository:** Wendaar/HMS-Insights

## Project objective

Create a premium, modular, multi-organization hockey player profile ecosystem, providing players with career statistics, personal analytics, achievements, gamification, historical content and collectible player cards.

The project will have four cooperating components:

- **Player Intelligence:** shared data, aggregation and analytics layer.
- **Player Profile:** public interactive profile and Site Builder widget.
- **Player Card:** downloadable collectible cards and Social Media Studio integration.
- **Player Spotlight:** Broadcast Studio player presentation overlays.

The implementation must reuse existing HMS-Insights infrastructure wherever possible.

## Scope of this task — AUDIT ONLY

Do not implement the complete feature yet. Do not modify production behavior, deploy, introduce unnecessary infrastructure or perform destructive database changes.

Inspect the repository and prepare the product specification, verified data availability matrix, architecture and incremental implementation roadmap.

## Existing documentation and implementation

Start with:

- `AGENTS.md`
- `project-docs/HMS_OVERVIEW.md`
- `project-docs/APPLICATIONS.md`

Inspect relevant existing documentation:

- `docs/UNIVERSAL-WIDGETS.md`
- `docs/PUBLIC-PORTAL.md`
- `docs/GAME-CENTER.md`
- `docs/INSIGHT-TYPES.md`
- `docs/PRIKLEPY-ROADMAP.md`
- `docs/ALL-STARS.md`
- `docs/MEDIA-STUDIO.md`
- `docs/PHOTO-PICKER.md`
- `docs/TEAM-COMPARISON.md`
- `docs/BROADCAST-V2.md`

Inspect actual implementation, routes, database repositories, schemas and tests, particularly:

- `src/web/player-card-handler.js`
- `src/app/player-card.js`
- `src/domain/player-rankings.js`
- `src/infrastructure/postgres-repository.js`
- Universal Widgets and Leaders providers
- Game Center and goal-location visualizations
- Insights and player achievement processing
- Existing Stars, MVP, weighted scoring or rating implementations
- Photo Archive and shared photo picker

Preserve the existing game-specific player card functionality and public contracts.

## Target feature modules

The full Player Profile roadmap includes:

1. Player Identity: portrait, name, jersey number, position, handedness, age, height, weight, country, hometown, location background, current and former team logos, career totals and featured badges.
2. Context Selector: organization, career, season, competition, group, phase and team.
3. Career Overview: aggregate statistics and historical competition/team breakdowns.
4. Player Rankings: team, division, competition and age-cohort rankings.
5. Current Form and Player Development: recent games, rolling averages, monthly and seasonal trends.
6. Team Impact: team results with and without the player in the lineup.
7. Commitment: lineup participation, eligible-game attendance and consecutive appearances.
8. Adaptive Milestones: next reachable goals based on individual career and season statistics.
9. Fair Play: penalty minutes, penalty-free games and clean-game streaks.
10. Special Teams: PPG, SHG and additional verified statistics.
11. Stadium Map: played games and individual statistics by venue.
12. Scoring DNA: normalized goal-origin and goal-target visualizations.
13. Opponent DNA: historical statistics and team results against opponents.
14. Achievements and Trophy Room: official awards, Insights, career badges and records.
15. Game Log: paginated historical matches and related media links.
16. Photo Gallery: approved and publicly publishable player photographs.
17. Collectible Player Cards: configurable original HMS graphic templates and downloads.
18. HERO Rating, HERO XP and Current Form as distinct indicators.
19. Future extensions: Player Compare, Hockey Chemistry, Career Timeline, Personal Records and Hockey Wrapped.

Provide separate statistical models for skaters and goalies.

## Data availability audit

For every proposed module, document:

- Existing verified HMS API fields and endpoints.
- Existing local data and reusable computation.
- Historical availability and completeness.
- Whether the data can be reliably calculated.
- Missing fields or upstream HMS dependencies.
- Recommended implementation phase.
- Estimated computational and API costs.

Specifically inspect availability of upcoming biographical fields, historical team membership, lineup records, goal coordinates, special-teams classifications, official awards, goalie appearances and actual goalie time on ice.

Do not invent API fields or present planned HMS API changes as already available.

## Architecture requirements

Design a single reusable Player Intelligence layer for Public Portal, Social Studio and Broadcast Studio.

Evaluate existing PostgreSQL storage, imported game snapshots, shared rankings, existing synchronization jobs and caching infrastructure before proposing any new database or deployment.

The design must support:

- Organization-scoped player identities and ownership validation.
- Career, season, competition, group, phase and team statistics.
- Incremental aggregation and bounded historical backfill.
- Idempotent imports and correction/deletion handling.
- Persistent caching and cache invalidation.
- Deduplication of games and statistics across scopes.
- Small initial profile payloads and lazy-loaded advanced modules.
- Paginated game logs and photo galleries.
- Data freshness and completeness indicators.
- Explicit distinction between missing data and actual zero values.
- No direct browser access to privileged HMS APIs.
- No unnecessary continuous polling.
- Reusable versioned data contracts for all three consuming applications.

Do not calculate entire player histories directly from HMS on every profile request.

## Statistical integrity

Define reliable formulas, eligibility rules and minimum sample sizes.

Attendance and with/without comparisons must only include verified relevant team membership periods. Absence from the lineup does not imply lack of commitment.

Normalize goal coordinates to a consistent attacking direction. Do not calculate shooting percentage from goal-only data.

Goalie save percentage must be calculated from actual saves and shots faced. Zero shots faced means the percentage is undefined, not automatically 0% or 100%.

Do not average percentages or double-count overlapping official statistics.

Investigate existing rating or weighted Stars logic before proposing a new HERO Rating. Do not publish a rating formula until validated on representative real data.

## Public profile and Site Builder integration

Propose a new `player-profile` widget using the existing Universal Widgets registry and configuration workflow.

Support:

- Fixed player, dynamic player context and player search.
- Named context pickers rather than manually entered UUIDs.
- Module visibility and order.
- Full and compact display presets.
- Organization/team branding.
- Czech and English localization.
- Responsive layout.
- Standalone player profile URL.
- Existing preview, publish and iframe embedding workflow.
- Context locking for organization-specific and competition-specific websites.
- Future links from Leaders, team rosters, Game Reports and Insights.

The visual direction is premium sports editorial design inspired by professional hockey profiles, sports-game attributes, athlete dashboards and collectible trading cards.

## Privacy and publication

Use explicit public-field allowlists. Respect organization boundaries, profile visibility, minor-player protections and permitted media publication.

Public profiles should never expose exact addresses, private contact information, unrestricted dates of birth, registration records, credentials or protected archive listings.

Audit the distinction between private photo archive access and publicly publishable player images.

## Required deliverables

Create a focused feature branch and a documentation-only PR containing:

1. HMS Player Universe master product specification.
2. Verified data availability and API dependency matrix.
3. Proposed data model, architecture and API contracts.
4. Module dependencies and implementation roadmap.
5. Performance strategy and measurable request/latency budgets.
6. Privacy, security, migration and regression risks.
7. V1 acceptance criteria and an implementation-ready V1 task.

Place documentation according to existing repository conventions and update the application/documentation index if appropriate.

V1 should deliver an attractive working Player Profile with Identity, Context Selector, Career Overview, Rankings, Game Log and Site Builder embedding. Subsequent modules must be independently implementable and testable.

No production deployment or merge in this task.

Distinguish verified existing functionality from proposed features and unresolved upstream HMS dependencies.