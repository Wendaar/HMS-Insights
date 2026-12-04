# HMS Player Universe — Real Data Feedback #03

Continue from the current production implementation, including merged PR #110.

The product owner accepts the overall Player Universe functionality and authorizes the following focused corrections and production deployment after successful regression testing.

Do not create another dedicated Preview environment or extensive readiness phase.

## 1. Player portrait synchronization

The product owner updated his profile photograph in HMS, but Player Universe still displays initials.

Investigate and correct:

- Actual HMS player/person avatar source.
- Portrait identity mapping.
- Prepared player metadata.
- Cache invalidation.
- Updated image URLs and asset versions.
- Existing media permissions.

Player Universe must reflect authorized portrait changes in HMS through the existing synchronization workflow.

Use initials only when no permitted and usable photograph is available.

Do not introduce visitor-triggered HMS requests, polling or full player projection rebuilds.

Verify the correction against the product owner's actual profile.

## 2. Game Stars — statistical correction

The official HMS player statistics show one Game Star for Petr Urban playing for Fanklub Lev Praha in 2026/27.

Player Universe currently does not display this correctly in Historical Breakdown or Hall of Glory.

Investigate the complete Game Stars source and aggregation pipeline.

Verify:

- Source availability and actual HMS field mapping.
- Player and person identity.
- Game and team attribution.
- Season and competition context.
- Imported canonical records.
- Player Intelligence aggregation.
- Achievement Engine contributions.

Use the same verified Game Stars contract across:

- Career Overview where applicable.
- Historical Breakdown.
- Player Rankings.
- Hall of Glory.
- Star Club.
- Adaptive Milestones.
- Game Achievements.
- Game Log.

Distinguish unavailable data from a verified zero.

Reconcile actual HMS statistics with representative real-player profiles, including the product owner's profile.

Do not hardcode the reported example.

If existing prepared data requires correction, update affected projections in bounded batches.

Do not restart the complete historical import unnecessarily.

## 3. Player header — integrated portrait

Follow the attached annotated screenshot.

The portrait should occupy the full height of the player identity hero section and visually blend into its background.

Requirements:

- Remove the appearance of an isolated rectangular photograph.
- Use appropriate object-fit and responsive cropping.
- Apply soft edge masks or gradient fading into the team-colored background.
- Preserve a sharp face and natural body proportions.
- Do not stretch or distort photographs.
- Preserve featured achievement badges and their readability.
- Handle portrait and landscape photographs.
- Provide a suitable initials fallback.
- Verify desktop, mobile, standalone and embed layouts.

Use CSS or lightweight reusable presentation components. Do not generate or process new player photographs at request time.

## 4. Player header — multi-team identity

Keep the primary team prominently displayed with its logo and name.

Additionally, show the logos of all other teams for which the player has recorded appearances within the applicable context.

When a specific team is selected:

- Make that team the primary identity.
- Update the team logo and name.
- Update the hero background using the selected team's branding.
- Update the applicable statistical context.
- Reorder the remaining team logos behind the primary team.

Allow team selection through the displayed logos where compatible with the existing context model.

When all teams are selected, use the latest recorded team as the default primary identity.

Do not show duplicate team logos.

Provide accessible team names and a compact mobile layout.

Preserve externally locked widget contexts.

## 5. Scoring DNA and Goal Target Map

Remove the entire visible “Jak číst mapu?” / “How to read the map?” expandable section from both player-facing modules.

Remove the associated technical zone list and lengthy methodological copy from the normal profile presentation.

Preserve:

- Actual HMS zone definitions.
- Verified goal counts.
- Positive green bubbles.
- Existing filters.
- Red goal frame.
- Selected-zone interactions.
- Accurate missing-data handling.

Where necessary, retain only a concise data-coverage indicator.

Keep detailed methodology available in documentation or protected diagnostics.

Do not imply that categorical zone centers are exact measured shot coordinates.

## 6. Game Log — visual consistency

Follow the attached annotated Game Log screenshot.

Reuse the shared HMS metric icons and semantic color conventions already implemented in Historical Breakdown.

Apply consistent styling to:

- GP where applicable.
- Goals: green.
- Assists: softer green.
- Points: stronger green.
- PIM/TM: muted red.
- Game Stars: gold.
- Results: existing win/draw/loss palette.

Include points, penalty minutes and Game Stars where verified data supports them.

Replace the separate Game Report link column with a clickable result tile linking directly to the existing Game Report.

Provide an accessible report-link fallback when a result is unavailable.

Do not change existing Game Report routes or functionality.

Preserve responsive readability and localized labels.

## 7. Performance and production safety

Preserve the existing Performance & Cost Contract.

- No full historical reimport.
- No organization-wide recalculation for presentation-only changes.
- No visitor-triggered data preparation.
- No continuous polling.
- No new paid infrastructure.
- Reuse shared components and existing prepared projections.
- Scope necessary statistical corrections to affected data and players.

Preserve all existing production services, including Game Center, Game Report, Insights/Příklepy, published embeds, Leaders, Team Compare, Broadcast Studio and Social Studio.

Do not change published configurations or current access policies.

## 8. Delivery and deployment

This is a focused production maintenance and polish task.

Use one short-lived working branch and reviewable PR against current main.

Reuse existing tests and production deployment procedures.

Run targeted regression checks and the relevant existing production-service smoke tests.

After successful checks, merge and deploy to the existing production project. The product owner authorizes this deployment within the specified scope.

If a destructive migration, substantial historical reimport, unexpected cost or regression is required, stop and report the blocker.

Provide:

- Updated production player-profile links.
- Verification of the corrected owner portrait.
- Reconciliation of actual Game Stars.
- Desktop and mobile screenshots.
- Confirmation of existing service compatibility.
- Concise report of actual database and API work.

Update the existing documentation and MASTER-ROADMAP.md.

Do not start Player Cards or Broadcast Spotlight in this task.