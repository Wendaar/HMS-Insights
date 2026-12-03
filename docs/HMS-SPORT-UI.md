# HMS sports UI conventions

Applies to new components and the current Player Profile. Existing Team Comparison, Game Report, Broadcast, Studio and other applications are not retrofitted in this change. Preserve the accepted profile identity and module hierarchy.

## Results

`public/hms-sport-ui.css` is the reusable source for new result surfaces. Use `.hms-outcome` with canonical `data-result="WIN|DRAW|LOSS|UNKNOWN"`.

| Outcome | Token | Color |
| --- | --- | --- |
| Win | `--hms-result-win` | `#48a94f` |
| Draw | `--hms-result-draw` | `#ed9b33` |
| Loss | `--hms-result-loss` | `#e5524d` |
| Unknown | `--hms-result-unknown` | `#53677c` |

These are the existing accepted Team Comparison `resultColors.W/D/L` values, tested for equality. Do not introduce muted alternate greens/reds, opacity or a neutral draw color. Prefer the defined dark foreground for small readable text. Visible letters may be omitted on the form tiles, but assistive labels must identify the outcome as well as output, opponent, date and report action. A missing result stays unknown. Do not infer individual performance from the outcome color.

## Typography

Two deliberate roles, using existing HMS assets:

- Display/headings/player names/large sporting numbers: `--hms-font-display`, **Barlow Condensed 700**, self-hosted Latin and Latin Extended assets already used by HMS. Use tabular numerals for comparable columns.
- Body/labels/forms/help text: `--hms-font-body`, **Segoe UI**, then system UI / Arial fallback. Preserve normal readable body weights; do not make paragraphs condensed display text.

The profile's former `PU Barlow` was already Barlow Condensed under a local alias. Team Comparison currently uses Barlow Condensed more broadly; Game Report declares Inter/system UI. They are not identical today. This establishes consistent roles for future work without changing those existing applications. Do not add a per-feature font alias, external font dependency or a third decorative family. Existing Studio export font choices remain a separate editorial capability.

Import only the two required font subsets, with font-display swap. New components should consume the shared tokens; merely adding them must not restyle unrelated apps. The current profile now uses the same display face for headings and prominent performance numbers.

## Regional dates

Use `sportLocale(org, explicitLocale)` and `sportDate(ISODate, locale, {year})` from `public/hms-sport-ui.js`. Region is independent of UI translation. PHM/Prague and the synthetic review organization default to **cs-CZ**, including when labels switch to English. Renderer callers can pass an explicit region; other organizations fall back to browser locale until verified organization regional metadata is available. Do not infer the USA from English text alone.

Compact Czech examples: `24.9`, `4.10`, `7.10`; full example `4.10.2026`. Explicit en-US: `9/24`, `10/4`. Unknown/invalid dates render an em dash. A date-only sporting record is never shifted by the visitor timezone; format it as a calendar date. Real instants, when needed, require an explicit organization timezone (PHM Europe/Prague). Never slice `YYYY-MM-DD` to display an American-looking month-day string.

## Sporting badges

Use `sportingBadge(metric, {level, compact, label})`. It produces a reusable trophy/ribbon SVG with metric-specific lettering and an optional achieved-level medallion. GP, W, G, A, PT, ★, SV, SO and streak/record variants are distinct. A point streak uses PT…PT. No bitmap generation or extra icon package.

`level` is an actual attained threshold, not the next target or an invented award. An unknown/unattained level has no number medallion. Provide an accessible descriptive label. Badge styling does not grant official-award status, media permission or publication. Reuse in future headers is supported by the component, but no header badge gallery or achievement ledger is added here.

Player milestones show all available supported metrics by default in GP, W, G, A, PT, Stars order; unknown unsupported goalie metrics stay absent. The achieved row uses the composed metric/threshold badge. Records use the same metric shapes without pretending that a record is an official milestone.

## Coverage and statistics

A real source is not proof of a complete career. Retain the single profile-level partial-history indicator and source explanation until actual expected/available/usable coverage can verify completeness. Repeating the partial-history sentence in every module kicker is unnecessary.

The Czech label Starty counts recorded lineup observations in this model; keep the adjacent explanation. It is not proof of actual ice time or a verified goalie appearance. A future verified-appearance metric must remain distinct.

Season/team breakdown columns are right-aligned for numbers and left-aligned for identity. PIM uses known canonical penalties. Stars uses only explicitly verified per-game Stars evidence, separately per org/player/game/role/season/team. Unknown remains null, a verified zero remains zero; official season Stars totals are not copied into per-game history. Player Intelligence `player-intelligence-v1.1` adds these nullable seasonal/overview Stars counts; prepare existing persisted cubes through bounded generation-checked drain, not a public-request scan. No schema migration is required.
