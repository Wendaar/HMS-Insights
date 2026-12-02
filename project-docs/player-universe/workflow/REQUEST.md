# HMS Player Universe — Master Roadmap & Product Development Workflow

## Current status

Continue from the latest Player Universe Real Data Pilot, PR #90, and its dependencies #87, #88 and #89.

Complete the product owner's current feedback corrections first.

The product owner and ChatGPT are jointly defining the product functionality, visual design, user experience and development priorities. Codex is responsible for technical implementation, integration, testing and delivery according to these approved specifications.

GitHub must become the shared source of truth between these environments.

## 1. Preserve the complete product vision

Create and maintain:

`project-docs/player-universe/MASTER-ROADMAP.md`

Reconcile all requirements from the original Player Universe specification, subsequent implementation documents and the roadmap below.

No original product requirement may disappear simply because it is not included in the current implementation phase.

For every feature, maintain:

- Description and intended product behavior.
- Planned implementation phase.
- Implementation status.
- Related PR.
- Functional specification.
- Visual reference.
- Synthetic data validation.
- Real data validation.
- Product-owner acceptance.
- Upstream dependencies.
- Production readiness.

Distinguish between implemented, validated, accepted, blocked, planned and deployed.

## 2. Complete master roadmap

### V0 — Product Architecture

Completed audit and architectural foundation.

### V1 — Player Intelligence & Player Profile

- Shared Player Intelligence data layer.
- Player Identity.
- Career statistics.
- Multi-team and multi-season contexts.
- Player Rankings.
- Historical Breakdown.
- Game Log.
- Site Builder integration.
- Standalone profiles and embeds.

### V2a — Gamification & Performance

- Adaptive Milestones / Road to Glory.
- Current Form.
- Player Development.
- Fair Play.
- Opponent DNA.
- Personal Records.

### Real Data Pilot

- Representative actual PHM player profiles.
- Data provenance and completeness.
- Statistical reconciliation.
- Product-owner feedback corrections.
- Performance validation.

### V2b — Hockey Analytics

Next implementation phase.

**My Hockey World:**

- Interactive geographic stadium map.
- Numbered arena markers indicating games played.
- Venue rankings.
- Games, goals, assists, points and team results per venue.
- Favourite venues by productivity and results.
- Clickable venue detail and game history.
- Foundation for Arena Explorer achievements.

**Scoring DNA:**

- Hockey rink visualization.
- Historical goal-origin distribution.
- Goal-zone intensity visualization.
- Goal counts and percentages by zone.
- EV/PPG/SHG situation filters.
- Reuse existing Game Center / Game Report goal-location logic.
- Distinguish categorical zones from actual measured coordinates.

**Goal Target Map:**

- Front-facing hockey goal visualization.
- Color-coded target-zone intensity.
- Goal counts and percentages.
- Selectable goal zones.
- Appropriate goalie version where attribution permits.
- Reuse the actual HMS zone definitions.

**Special Teams:**

- Power-play goals.
- Short-handed goals.
- Even-strength goals.
- Unknown situations.
- Visual scoring breakdown.
- Additional special-teams metrics only when verified data supports them.

### V2c.1 — Achievements & Trophy Room

- Player-specific Insights / Příklepy history.
- Game Stars.
- Hattricks and notable performances.
- Career and seasonal achievements.
- Official awards and medals.
- Published All Stars selections.
- Milestone badges.
- Fair Play badges.
- Arena Explorer badges.
- Locked and unlocked achievements.
- Featured achievement badges in the profile header.
- Distinguish computed achievements from official awards.
- Integration with Official Closing when its approved data contract is available.

### V2c.2 — Collectible Player Cards & Social Studio

Create original HMS collectible card collections inspired by classic and modern hockey trading cards.

Initial design directions:

- HERO Classics.
- HERO Elite.
- Rookie Edition.
- Legacy Collection.
- All-Star Edition.
- Champion Edition.
- Milestone Edition.

Features:

- Create My Player Card directly from Player Profile.
- Select collection.
- Select player team and statistical context.
- Select permitted photograph.
- Front and optional back of the card.
- Team colors, logos and organization branding.
- Role-appropriate statistics.
- Achievements and milestone graphics.
- High-quality PNG export.
- Optional QR code leading to the player profile.
- Reusable templates in Social Media Studio.

Do not copy existing commercial card designs. Develop an original HMS collectible identity.

### V2d — Broadcast Player Spotlight

- Explicit player selection.
- Player presentation graphics.
- Career and season statistics.
- Current Form.
- Personal Records.
- Milestones and achievements.
- Selected collectible-style presentation templates.
- Shared Player Intelligence contracts.
- Broadcast Studio PREVIEW/PROGRAM compatibility.
- No unnecessary polling or unauthorized live publication.

### Production Readiness

- Controlled historical data preparation.
- Verified statistical coverage.
- Incremental synchronization.
- Data correction and deletion handling.
- Publication and portrait permissions.
- Performance and capacity validation.
- Multi-organization readiness.
- Safe migration and rollback.
- Explicit production release approval.

### V3 — Advanced Player Intelligence

Preserve all of the following requirements:

- Expanded player biography.
- Age and age cohorts.
- Height and weight.
- Handedness.
- Country and hometown.
- Subtle hometown map background.
- Verified current and former team identities.
- Photo Archive gallery and carousel.
- Team Impact: results with and without the player.
- Commitment: eligible-game attendance and participation streaks.
- HERO Rating.
- HERO XP.
- Role-specific player attributes and radar visualizations.
- Age-cohort rankings and comparisons.

Missing upstream API data must be tracked as a dependency, not used as a reason to remove the feature permanently.

### V4 — Advanced Hockey Experience

- Player Compare.
- Hockey Chemistry and teammate statistics.
- Most frequent assisting/scoring partners.
- Career Timeline.
- Hockey Wrapped / personalized season recap.
- Shareable player achievements and season summaries.

## 3. Visual design development rules

Create:

`project-docs/player-universe/DESIGN-PRINCIPLES.md`

Document the following permanent workflow for Player Universe:

1. Product concepts and visual designs are prepared by the product owner and ChatGPT.
2. Approved visual designs are delivered to Codex as functional specifications, HTML/CSS/JS reference prototypes and reference screenshots.
3. Codex must inspect the supplied references before implementing the corresponding phase.
4. Approved visual hierarchy, component layout, presentation and interactions must be preserved.
5. Existing HMS fonts, branding, accessibility and accepted application design conventions take precedence over incidental prototype styling.
6. Do not independently replace approved graphical components with generic tables.
7. Do not substantially redesign approved components without product-owner approval.
8. Technical adaptations are allowed when necessary for responsive behavior, accessibility, performance or data integrity.
9. Significant visual deviations must be documented and justified.
10. Each implementation must include functional and visual acceptance evidence.

The HTML prototypes are visual and interaction references. Production calculations and data must come from the shared Player Intelligence layer.

Reuse the approved V2a package as the working example of this process.

## 4. Documentation and artifacts

For each future phase, preserve the supplied artifacts in a dedicated directory under:

`project-docs/player-universe/`

Each phase should have:

- CODEX-SPEC.md
- VISUAL-PROTOTYPE.html
- DESKTOP.png
- MOBILE.png
- ACCEPTANCE.md
- Actual implementation screenshots and validation evidence.

Preserve original approved reference artifacts separately from implementation outputs.

Update the existing application/documentation index.

Update MASTER-ROADMAP.md after each implementation phase.

## 5. Technical principles

Continue following AGENTS.md.

Preserve:

- Existing Player Intelligence architecture.
- Organization isolation.
- Shared statistical calculations.
- Publication controls and media permissions.
- Existing HMS integrations.
- Preview isolation.
- Cache and performance budgets.
- Existing accepted V1 and V2a functionality.
- Distinction between missing data and actual zero values.
- Distinction between synthetic and real data.

Do not start unrelated development or introduce additional paid infrastructure.

## 6. Scope of the current task

Complete the current Real Data Pilot feedback corrections.

Create and reconcile MASTER-ROADMAP.md.

Create DESIGN-PRINCIPLES.md.

Register the remaining product features and their planned phases.

V2b is the next development phase, but do not implement it yet.

Wait for the dedicated V2b functional specification, interactive visual prototype and reference screenshots supplied by the product owner.

Do not independently invent the V2b visual design.

Do not merge or deploy to production.

Report the completed feedback corrections, documentation paths, remaining blockers and readiness for V2b.