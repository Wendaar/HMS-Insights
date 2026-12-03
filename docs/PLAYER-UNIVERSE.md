# HMS Player Universe — V0 product specification

Status: **proposal / audit only**, 2026-12-01. Repository baseline: `6cc6494ebd0a2bc354096c76993cd88ed21c8a77` (`main`). No runtime, schema, configuration or deployment change is part of V0.

Companion documents:

- [Evidence and data dependency matrix](PLAYER-UNIVERSE-DATA-AUDIT.md)
- [Architecture, contracts, performance and security](PLAYER-UNIVERSE-ARCHITECTURE.md)
- [Dependencies, implementation task and acceptance criteria](PLAYER-UNIVERSE-V1.md)

## Decision

Build one organization-scoped Player Intelligence read layer over existing HMS integration, PostgreSQL game snapshots, shared official statistics and ranking functions. Public Portal, Social Media Studio and Broadcast Studio consume its versioned public projections. Do not build three player databases, fetch entire histories on profile requests, or replace the existing game-specific Player Card.

The product promise is a clear, attractive account of a player's **known sporting history within the selected organization**, with source, scope and completeness visible. A career means the supported history in that organization, not a claim of the athlete's worldwide career. Profiles across organizations remain distinct even when an upstream player UUID happens to match. Cross-organization identity linking requires a future explicit ownership/consent process.

## Four cooperating products

| Product | Responsibility | Boundary |
| --- | --- | --- |
| Player Intelligence | Identity evidence, contexts, aggregates, ranking populations, provenance, coverage, public policy | Server-side facts and computations; no presentation-specific scores |
| Player Profile | Public editorial profile, standalone URL and `player-profile` widget | Shared full/compact renderer, local context selection, accessible navigation |
| Player Card | Original HMS collectible layouts and downloadable graphics | Later Studio adapter consumes a selected contract revision; preserve today's game card modal/API |
| Player Spotlight | Explicitly selected player overlays in Broadcast | Later adapter; selection never implicitly publishes to a live channel |

## V1 visitor experience

The first screen shows a large portrait or initials, name, selected team identity, known jersey/position, organization branding, context label and three or four role-appropriate headline statistics. It remains useful with no photograph. Below it: Career Overview, Rankings and Game Log. A brief coverage label links to details instead of interrupting every number with prose.

Career is available as an explicitly labelled recorded-history view; a season/group/phase selection has an exact scope label. The default comes from the published site/widget context, never a guess about the latest season. Missing bio fields are omitted. An observed team is labelled “last recorded team,” not “current club,” unless current membership is verified. Jersey number and position carry their source scope/date because they can change.

Skaters see appearances, goals, assists and points; goalies see separately labelled lineup observations, verified appearances where available, saves/goals against and an eligible save percentage. A mixed-role player can switch role; skater and goalie populations never share a ranking. A missing goalie appearance denominator does not remove the whole profile.

The log opens with 20 matches and a Load more control. It distinguishes imported report availability from fixture existence and offers verified media links only. Changing context resets pagination and cancels/discards obsolete responses. An empty valid context remains selected. An upstream failure is unavailable, not an empty season.

## Complete module inventory

Implementation phases below refer to [the roadmap](PLAYER-UNIVERSE-V1.md); availability and costs are specified per row in the [data matrix](PLAYER-UNIVERSE-DATA-AUDIT.md).

| Module | Product behavior | Statistical / publication boundary |
| --- | --- | --- |
| 1 Identity | Portrait, name, contextual number/position, team logos, headline totals; later handedness, age band, measurements, country, hometown and background | Verified optional fields only; no full birth date or inferred nationality/location. Former teams are observed stints until membership evidence exists |
| 2 Context Selector | Organization, career, competition, season, group, phase, team by name | Server validates hierarchy and locks; organization changes reset player and context |
| 3 Career Overview | Role-specific totals and season/competition/team breakdowns | Deduplicated games; partial career label; official seasonal totals are a separate basis |
| 4 Rankings | Team, division/group and competition populations; later age cohorts | Known population, metric, ties, sample and source; no rank from an incomplete table |
| 5 Form & Development | Last 5/10 appearances, rolling P/GP or verified goalie rates, monthly/season charts | No interpolation across missing games; no physical-development claim from scoring changes |
| 6 Team Impact | Results and goal differential with/without verified participation | Relevant membership intervals only; observational association, no causal claim |
| 7 Commitment | Neutral participation counts, eligible-game share, appearance streaks | No absence judgement; registration, eligibility and complete lineups required for attendance denominator |
| 8 Adaptive Milestones | Next reachable career/season goals and progress | Deterministic targets from known totals; partial-history progress explicitly partial |
| 9 Fair Play | PIM, penalty-free observed games and clean streaks | Missing penalty logs are unknown; discipline context is not character scoring |
| 10 Special Teams | PPG/SHG; later supported on-ice/assist/rate metrics | Official field or verified situation only; no invented PP assists or player PP opportunities |
| 11 Stadium Map | Venue list/map, games and individual totals | Venue IDs/names exist; geocoding/coordinates need verified venue data; no player residence inference |
| 12 Scoring DNA | Reuse rink-origin and net-target zones, coverage legends | Current fields are categories, not measured coordinates. No shooting percentage from goals |
| 13 Opponent DNA | Opponent-specific goals/assists/points and team results | Count distinct games, keep player production separate from team results |
| 14 Trophy Room | Official game awards, published All Stars, Insights, computed badges and records in separate categories | A nomination score or Insight is not an official trophy; record claim requires complete population |
| 15 Game Log | Historical matches, role statistics, reports/media, cursor pagination | Finished imported observations; unverified participation stays unverified |
| 16 Photo Gallery | Paginated approved player images with credit and revocation | Identity confirmation is insufficient proof of publication rights; private archive never becomes public |
| 17 Collectible Cards | Original templates, role/context/stat choice, download and Studio export | Freeze source revision/as-of on export; template licensing and permitted media |
| 18 Indicators | HERO Rating, HERO XP, Current Form as distinct concepts | Rating: validated comparative ability indicator, currently unavailable. XP: versioned non-monetary progression, correction-reversible. Form: recent descriptive window, not ability |
| 19 Extensions | Player Compare, Chemistry, Timeline, Records, Hockey Wrapped | Compare compatible scopes; chemistry means verified shared lineups, never inferred friendship; histories and records require coverage |

## Editorial and interaction specification

Use the existing Studio fonts/portrait fallback, organization colors and sporting media validators. Visual hierarchy: oversized athlete name, portrait-led identity, compact statistics, generous whitespace, subtle rink/grid motifs and badge shelves. Original HMS artwork can evoke collectible sports cards without copying a commercial card design or game UI. V1 uses HTML/CSS and existing assets; no image generation or template engine is required.

At 1280px use an identity header and aligned statistical panels; at 768px two columns where useful; at 360px one column with selectors and log cells readable without horizontal page scroll. Full preset includes all six V1 modules; compact prioritizes identity, key totals and a profile link, with the log/rank panels configurable. Module order and visibility are saved per instance. Identity/context/coverage required for interpreting statistics remain available even when their full panels are hidden.

CS/EN labels, number formatting, empty/error/partial states, accessible labels and export labels use shared localization conventions. Names are never transliterated. Keyboard focus, reduced motion, visible focus, contrast and semantic tables are acceptance requirements. No automatic carousel or polling is necessary.

## Site Builder contract

Register `player-profile` in `public/widgets/definitions.js`; extend existing renderer/picker maps and validators. Reuse existing ordered widget instances, layout regions/widths, `enabled`, draft save, revision conflict, protected preview and explicit publish. Existing absent-field inheritance and explicit-null clearing remain intact; clearing cannot widen a server-enforced lock.

Proposed widget settings: `playerSelection: {mode: fixed|context|search, playerId?}`, existing `scope`, `scopeLocks`, `preset: full|compact`, `modules: [{id, visible}]`, branding overrides allowed by the site, and language. Fixed selects an eligible named player; context reads a validated page player ID; search offers a scoped paginated picker, never raw UUID entry as the primary flow. No default selection leaks from a previous organization. Dynamic mode without a player shows a selection state, not the first player in a table.

Proposed standalone route `/players/<org>/<playerId>` and widget route `/widgets/player-profile/<org>?playerId=...` share the renderer/model. These are **not implemented routes**. Existing preview and iframe generation must encode identical constraints. Locked organization/competition sites cannot broaden through query strings, search, `null` overrides or warm caches. Locks describe the published view, while actual profile visibility policy is checked independently. Public standalone availability must not accidentally depend on publishing an unrelated portal; require explicit organization/player publication settings.

Later deep links from Leaders, verified roster rows, Game Reports and player Insights carry org/player/context identifiers. V1 retains existing card click behavior; replacing it is a separate opt-in change. Team Pages are not a V1 prerequisite.

## Scope decisions and unresolved evidence

V0 verifies repository implementation and tests, not live organization-wide data completeness, database row counts or the proprietary API's future schema. No privileged HMS/DB calls were made. Exact historical coverage, biography fields, current membership, goalie TOI, universal appearance status, public photo rights and complete official award history remain release gates where relevant. These dependencies must not delay V1's supported core, but must prevent unsupported metrics from being shown.

No production deployment, merge, media publication, database backfill or schema execution is authorized by this audit. A documentation PR is the only external write requested.
