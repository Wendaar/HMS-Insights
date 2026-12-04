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

These are retained **legacy Team Comparison** values, tested for equality. Real Data Feedback #01 supersedes the former orange-draw/dark-text rule for Player Universe and future opt-in surfaces. Existing apps keep their current styling. Visible letters may be omitted on form tiles, but assistive labels identify outcome, output, opponent, date and report action. Unknown stays unknown; outcome does not imply individual performance.

### Semantic metrics · approved Real Data Feedback #01

Additive `--hms-semantic-*` tokens in the shared CSS are opt-in. Player Universe locally maps the existing outcome tokens to this palette; it does not change legacy root outcome values.

| Metric | Semantic token | Surface |
| --- | --- | --- |
| G / W | `goals` / `win` | `#26764f` |
| A | `assists` | `#285445` |
| PT | `points` | `#298653` |
| D / R | `draw` | `#52616e` |
| L / P | `loss` | `#a84442` |
| PIM / TM | `pim` | `#623b3f` |
| Stars / awards | `award` | `#62543b`, gold accent `#e5bf72` |
| GP / neutral | `games` | `#334b59` |

Use white result-tile typography, including G+A, and accessible W/D/L descriptions. These darker approved surfaces support white text; do not put white small text on the retained bright legacy greens/orange. Goals/assists/points retain distinct green roles in summary cards, form and chart series. Historical numeric columns use light semantic tints with dark corresponding ink and right alignment. Penalty fractions remain exact source minutes, never rounded into invented integer penalties.

`metricIcon(metric)` / `metricGlyph(metric)` in `public/hms-sport-ui.js` are reusable GP, G, A, PT, W, D, L, PIM and Stars conventions: jersey, target, paired assist chevrons, lightning, check, equality, cross, timer and star. Use shield/check for Fair Play. Icons supplement labels; decorative SVGs are hidden from assistive technology. Rate icons inherit the underlying metric. No new icon/font dependency.

Ordinary navigation, selected tabs and filter buttons use dark surfaces, light text and subtle teal borders. Gold is reserved for achievements, Stars and meaningful award accents. These rules apply to new work; no automatic retrofit of Game Report, Team Compare, Leaders, Studio or existing embeds.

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

Player Universe now uses `renderAchievementBadge` from `public/players/achievement-artwork.js`, including milestones and personal records. This is the existing central replaceable artwork component; its temporary artwork is retained unchanged. `sportingBadge` remains available for legacy consumers without restyling them. GP, W, G, A, PT, ★, SV, SO and streak/record labels remain distinct. A point streak uses PT…PT. No new temporary trophy/ribbon artwork or icon package.

An attained level is an actual reached threshold, not a current total, next target or invented award. Unknown/unattained values stay distinct. Provide an accessible descriptive label. Presentation does not grant official-award status, media permission or publication. Featured header clubs use the prepared Achievement Engine's attained catalog tier in the current scope; they need not equal the displayed total or the finer Player Performance milestone ladder. Do not silently change either threshold catalog to make numbers match.

Player milestones show all available supported metrics by default in GP, W, G, A, PT, Stars order; unknown unsupported goalie metrics stay absent. The achieved row uses the composed metric/threshold badge. Records use the same metric shapes without pretending that a record is an official milestone.

## Coverage and statistics

A real source is not proof of a complete career. Retain the single profile-level partial-history indicator and source explanation until actual expected/available/usable coverage can verify completeness. Repeating the partial-history sentence in every module kicker is unnecessary.

The Czech label Starty counts recorded lineup observations in this model; keep the adjacent explanation. It is not proof of actual ice time or a verified goalie appearance. A future verified-appearance metric must remain distinct.

Season/team breakdown columns are right-aligned for numbers and left-aligned for identity. PIM uses known canonical penalties. Stars uses only explicitly verified per-game Stars evidence, separately per org/player/game/role/season/team. Unknown remains null, a verified zero remains zero; official season Stars totals are not copied into per-game history. Player Intelligence `player-intelligence-v1.1` adds these nullable seasonal/overview Stars counts; prepare existing persisted cubes through bounded generation-checked drain, not a public-request scan. No schema migration is required.

## Player Universe Feedback02: semantic metrics and achievement levels

Opt-in registry: `public/players/metric-ui.js`; existing Game Center/Insights/Leaders/Team Compare colors and icon consumers are not retrofitted. Stable IDs: games, goals, assists, points, wins, draws, losses, penalty_minutes, fair_play, hat_trick, stars, all_stars, awards/mvp, saves, shutouts. Approved symbols: jersey, target, puck pass, converging paths/plus, W shield, equals, X, warning, checked shield, top hat, one/three stars, actual award trophy, glove, mask. EN PT (never PTS); CS B; GP/CS Z retains recorded-start semantics; SV/CS ZÁK; SO/CS N. Full CS/EN accessible labels required.

Foreground palette on dark panels: G/W #62D59A, A #A0D4B8, PT #28C982, draws #AAB8C3, losses/PIM #F18888, games/saves/shutouts #8EBFE4, FP #8ED8B2, stars/awards #E5BF72. Existing contrast-adjusted dark tile backgrounds and **white result typography** remain. Gold is not a normal button color. Numbers and W/D/L accessible labels convey meaning independently of color. PIM is a statistic, not an award.

Level1 metric vectors16/24/32px; level2 `renderAchievementBadge` local metallic shield frame + independent metric tint/vector + localized live abbreviation/value/state; level3 source-labelled prestige trophy/three-star illustration. Compact/standard/large and locked/progress/earned/unavailable are explicit. Existing threshold tiers (including legacy teal/platinum) are unchanged; bronze/silver/gold/diamond/legend art support does not define grants. Four-plus digits/valid decimals are real text; unavailable displays an em dash. Trusted local SVG/PNG/WebP slots only, no remote SVG markup or runtime image generation. Artwork registry supports org-scoped overrides and fallback; state labels are localized. See [Feedback02 evidence](../project-docs/player-universe/real-data-feedback-02/ACCEPTANCE.md).


### Player Universe Feedback03

Game Log reuses Historical Breakdown metric icons and semantic column colors: G green, A softer green, points stronger green, TM muted red, Stars gold. Result tiles retain the accepted W/D/L palette and are accessible Game Report links. Missing evidence is an em dash, never an inferred zero. Scoped team logos select existing statistical contexts; portrait masks affect presentation only. Other applications are unchanged.
