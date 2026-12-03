# HMS Player Universe — Real Data Feedback #01

The product owner has started reviewing actual PHM player profiles in production private mode.

Implement the following focused UI, UX and data-presentation improvements.

Do not start Player Cards, Broadcast Spotlight or Hall of Glory redesign yet.

Preserve the current production architecture, prepared-data model, publication controls and existing application compatibility.

## 1. Shared HMS Sports UI conventions

Update HMS-SPORT-UI.md with a consistent semantic color and icon system.

Use the existing Game Center visual conventions wherever applicable.

- Goals: positive green.
- Assists: softer, more muted green.
- Points: prominent positive green.
- Wins: green.
- Draws: neutral gray.
- Losses: red.
- Penalty minutes: muted red.
- Stars, trophies and significant achievements: gold.
- Games played and neutral statistics: existing dark/blue palette.

Introduce reusable metric icons for GP, G, A, PT, W, D, L, PIM and Stars.

Reuse existing components and design tokens.

Do not apply gold styling to ordinary navigation, filter buttons or active tabs.

Maintain accessible foreground/background contrast.

Scope implementation changes to Player Universe. Document the shared conventions for future use elsewhere without globally restyling existing production applications.

## 2. Player Identity and navigation

- Show the actual authorized player portrait whenever available.
- Use initials only as fallback.
- Investigate why existing real player portraits are not currently rendered.
- Reuse the approved player avatar source and publication/media policies.
- Replace gold Overview/Achievements tab backgrounds with dark surfaces and subtle active-state emphasis.
- Preserve team branding.
- Investigate why featured achievement thresholds may differ from the displayed player statistics. Verify statistical context and badge selection.

Do not redesign the achievement artwork in this task.

## 3. Career Overview

Apply the shared semantic colors to the main statistics.

Games remain neutral, goals green, assists softer green and points prominent green.

Preserve existing statistical calculations and context filters.

Use understandable context and recorded-history labels.

## 4. Current Form

- Use white or another verified high-contrast light foreground on green/red result tiles.
- Preserve opponent logos, dates, result semantics and individual G+A breakdown.
- Apply consistent metric colors to Goals, Assists and Points.
- Remove unnecessary gold styling from ordinary controls.
- Simplify technical wording.

## 5. Milestones and Personal Records

Preserve existing calculations and functionality.

Do not create another temporary badge collection.

Reuse the centralized replaceable Achievement Badge component wherever the older trophy/ribbon implementation remains.

Final artwork will be supplied separately.

## 6. Player Development — chart redesign

The current monthly goal chart is confusing because independent monthly totals are connected as if they were cumulative career totals.

Implement clearly differentiated visualization modes:

A. Period totals:
- Monthly and seasonal totals using bar charts.
- Goals, assists, points, games, PIM and other supported metrics.

B. Cumulative development:
- Running season or recorded-career totals.
- Line or area chart.
- Clearly labelled starting context and accumulation period.

C. Performance trends:
- Points per game, goals per game and supported rate statistics.
- Rolling averages over played games.
- Line charts are appropriate for these values.

Use reusable metric icons and semantic colors.

For integer-count charts, use integer ticks and exact values.

Use readable localized month/season names.

Include useful tooltips and distinguish missing observations from zero.

Do not compare incomplete season totals as though the seasons were complete.

Do not introduce a heavy new charting dependency unnecessarily.

Reuse prepared Player Intelligence data and preserve existing performance limits.

## 7. Fair Play

- Replace the current diamond-like icon with a shield-check icon.
- Change Czech label “TM / známý zápas” to “TM na zápas”.
- Simplify the presentation of clean-game streaks.
- Move technical coverage explanations into a compact information tooltip or expandable methodology section.
- Preserve actual data-coverage calculations.

## 8. Opponent DNA

Avoid displaying empty best/worst opponent sections when useful recorded data exists.

Implement adaptive sample eligibility:

- Prefer opponents with at least three recorded games.
- If insufficient opponents qualify, allow two-game samples.
- If still insufficient, show relevant one-game performances with clear sample-size context.

Always show the actual number of games and points per game.

Do not present a single game as evidence of long-term opponent dominance.

Keep individual productivity separate from team-result statistics.

Display real opponent logos and compact top/bottom lists.

Avoid misleading duplicate best/worst entries when the available sample is too small.

Preserve optional minimum-game filtering.

## 9. My Hockey World — real venue locations

Inspect the existing HMS Venues entity and available name, nickname, location, website and logo fields.

Create or reuse a persistent verified venue-location registry.

For missing coordinates:

- Resolve venue locations once using available HMS metadata, official venue websites and an approved geographic lookup source.
- Verify venue identity before storing coordinates.
- Persist latitude, longitude, city, physical-site identity and location provenance.
- Allow authorized operator correction.
- Respect geocoding service usage and licensing requirements.

Do not perform geocoding on player-profile requests.

Do not require the product owner to manually research every known stadium if reliable public venue information exists.

Group multiple ice surfaces at the same physical stadium into one geographic map point where verified.

Example: ICERINK Red and ICERINK Yellow remain distinct HMS venues but may share one verified physical site.

Preserve ice-surface breakdowns in the selected venue detail.

Count verified physical sites for Arena Explorer.

Unresolved venues remain in the venue list but outside the geographic map.

Use actual venue logos and existing colored W/D/L components.

Prepare verified venue locations through a bounded operator action, not visitor-triggered processing.

## 10. Scoring DNA and Goal Target Map

- Hide all zero-value labels and zero-value bubbles.
- Show positive goal counts only.
- Preserve soft green bubbles scaled to the number of goals.
- Reuse actual HMS zone definitions.
- Do not invent precise shot coordinates.
- Render the goal frame red.
- Use two vertical posts and the top crossbar, with no bottom crossbar.

Replace long visible technical explanations with concise coverage labels.

Examples:

“9 z 11 gólů se zaznamenanou zónou”

“10 z 11 gólů se zaznamenaným zásahem”

Detailed methodology must remain accessible through an information tooltip or expandable help section.

## 11. Special Teams

Preserve the existing visualization and calculations.

Remove unnecessary technical copy about map filters, canonical events and internal source collections from the default player-facing layout.

Retain important availability and coverage information in concise language.

Place detailed diagnostics in expandable methodology or the protected management interface.

## 12. Historical Breakdown

Apply shared metric colors:

- Goals: subtle green column.
- Assists: softer green column.
- Points: stronger green emphasis.
- Penalty minutes: subtle red.
- Stars: gold.
- Games: neutral.

Preserve team logos, season and competition breakdowns.

Investigate the actual source units for fractional penalty-minute values, including the displayed 1.75 value.

Do not silently round or alter source statistics without verifying their meaning.

## 13. Private access UX

The product owner wants to experience the actual player page without a visible Private Universe banner, access-key field or repeated login button.

Preserve owner-only server authorization for now.

Implement or reuse a secure, time-limited owner session established through the existing authorized Control Center or a separate login entry point.

After successful authorization:

- Allow navigation between protected PHM player profiles without repeatedly entering the key.
- Render the clean standalone profile layout.
- Hide private administration and login controls from the profile content.
- Preserve direct profile URLs and browser navigation.
- Preserve publication restrictions and organization isolation.

Prefer an existing secure session mechanism or an HttpOnly, Secure session cookie with appropriate expiry, revocation and CSRF protection.

Do not store the master owner secret in localStorage, URLs or browser-readable cookies.

Do not weaken authorization merely because player UUIDs are difficult to guess.

Public publication is not authorized by this task.

## 14. Performance and production safety

Preserve all existing Performance & Cost Contract requirements.

- No visitor-triggered historical imports or projection rebuilding.
- No visitor-triggered geocoding.
- No continuous polling.
- No unnecessary database writes or upstream requests.
- Reuse prepared statistics and shared components.
- No new paid infrastructure.

Keep existing Game Center, Game Report, Insights/Příklepy, published embeds, Leaders, Team Compare, Broadcast Studio, Social Studio and scheduled workflows unaffected.

## 15. Delivery

Implement the focused corrections and provide:

- Updated desktop/mobile screenshots.
- Direct protected links to actual PHM player profiles.
- Verification of portraits and context-dependent statistics.
- Actual venue-map results where locations can be verified.
- Functional and visual regression evidence.
- Confirmation that existing production services remain functional.
- Short summary of unresolved real-data dependencies.

Create one reviewable PR.

Avoid another extensive architecture or readiness audit.

Follow the established production change and deployment workflow.

Do not automatically expose Player Universe publicly.

Hall of Glory product feedback and final achievement artwork will follow separately.