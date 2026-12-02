# Player Universe V2a — implementation and acceptance

V2a implements six opt-in modules in the existing Player Profile: Current Form (`form`), Adaptive Milestones / Road to Glory (`milestones`), Personal Records (`records`), Player Development (`development`), Fair Play (`fair-play`) and Opponent DNA (`opponents`). It preserves the V1 shell, public policy, named scopes, historical overview, rankings, game log and existing widget type.

The governing owner-supplied [specification](../project-docs/player-universe/v2a/V2A-CODEX-SPEC.md), [interactive prototype](../project-docs/player-universe/v2a/V2A-VISUAL-PROTOTYPE.html), [desktop reference](../project-docs/player-universe/v2a/V2A-DESKTOP.png) and [mobile reference](../project-docs/player-universe/v2a/V2A-MOBILE.png) are preserved unchanged. The prototype was opened in Edge and its player, recent-window and period controls exercised before implementation. Its illustrative calculations are not runtime code or a data source.

Branch `codex/player-universe-v2a` starts at V1/Preview commit `1e4b96d75e3d3fd6ed6283f686d29a43a7d59131`, on unmerged PR #88, itself stacked on unmerged #87. Main `6cc6494ebd0a2bc354096c76993cd88ed21c8a77` was verified before branching. No dependency was merged. Production remains outside this delivery.

## Shared calculations and provenance

`src/domain/player-performance.js` is the shared server-side computation, version `player-performance-v2a.1`. It consumes canonical Player Intelligence contributions, never an entire upstream career response. Production and isolated synthetic fixtures use this same computation. Public output is allowlisted; raw facts, biography/contact fields and internal evidence payloads are not returned.

- Chronology is `started_at`, then stable game UUID. Canonical `(org, player, game, role)` contributions are unique; duplicate contributions are rejected. All selected scope dimensions and roles are applied before computation. Unknown values remain null; an actual known zero remains zero.
- Milestones use versioned metric-specific ladders in the shared domain module. `next` is strictly greater than the recorded value; `attained` is distinct. Beyond the largest threshold, extend by the ladder's last positive step. Four varied items are shown initially, at most six when expanded. Values are recorded lower bounds with known/excluded counts, never complete-career or official-award claims. Recalculation can revoke an attained threshold.
- Form uses the last 5/10/20 recorded observations in the selected scope, oldest first. Skater G/A/P and P/GP, verified Stars, individual streaks and team outcomes remain distinct. A comparison requires two adjacent equal-size windows, at least five observations each, with fully known comparable metrics. Deltas are absolute; a zero baseline has no relative percentage. No numerical form score is produced.
- Development groups by stable season ID or calendar month. Seasons and monthly series have at most 60 bins; absent months are explicit null bins with zero recorded observations. Unknown metrics in observed games differ from months with no recorded games; neither establishes complete schedule coverage. Latest recorded season is labelled potentially incomplete; lifecycle/ongoing status is unverified, not inferred from being latest. Rolling windows use five consecutive recorded observations, require all relevant inputs known, and report count metrics as a per-game mean. Unknown inputs create gaps, not interpolated lines. Rates pool verified numerators/denominators.
- Penalty-known games alone form the Fair Play denominator. Clean percentage = `100 * clean / penalty-known`; PIM rate = known PIM / penalty-known. A zero denominator yields null. Missing penalties break verified streak continuity and are disclosed. Targets use the shared clean-game ladder. There is no discipline score, peer rank, character judgement or official Fair Play award.
- Opponents use stable opponent UUIDs, never names as merge keys. Individual P/GP or eligible goalie SV% uses qualifying games, with known/excluded counts. Minimum is three; API accepts integer 3–20 and the UI offers 3/5/10/20. Ties are labelled and ordered deterministically by opponent UUID. The top three favourites and up to three remaining toughest opponents do not overlap. Frequency is separate. Team W% = wins / known `(wins + draws + losses)`; draws are not wins. At most 100 opponents are cached; list pages return 6/12/20 entries and disclose truncation.
- Records retain values, dates/seasons, source references and bounded tied occurrences. Game ties show three initial sources; further maximum G/A/P/saves occurrences use scoped cursor paging. Best recorded season totals do not combine duplicate games or assert a complete season. Unknown metric periods are ineligible. Game save-percentage records require at least ten verified attributed shots. Streak calculations are shared with Form/Fair Play and preserve source bounds. Corrections can replace or revoke a record.

### Goalies and source limitations

A roster observation alone never establishes a verified start, win, shutout, time on ice or save percentage. Canonical evidence must explicitly qualify appearances, attributed shots, TOI, wins, shutouts and Stars. Save % pools `saves / (saves + GA)` with a positive pooled denominator; a verified zero-shot game contributes zero counts, while its individual percentage remains null. Missing shot proof suppresses the rate. Recorded saves/GA may still be shown with their existing event basis.

The computed time-normalized GA rate is explicitly **goals against per 60 verified minutes**, `GA * 3600 / verified TOI seconds`. It is not assumed to be a competition's official match-length GAA and is not averaged from rounded game rates. No TOI is inferred from lineup, team results or a normal game duration. Official HMS Rankings retain their existing separate source/rules.

Current real HMS imports do not produce the new verified per-player evidence envelope. Therefore unsupported real appearance/TOI/Stars/shutout/rate metrics remain unavailable. Eligible goalie fixtures provide **explicitly synthetic** evidence, not proof about actual people. Goalie penalty fields remain unavailable where canonical sources do not provide them; no zero-PIM goalie history is invented. A future real-data adapter needs an independent source/provenance review before enabling those fields.

## Persistence, freshness and API

Migration **011_player_performance.sql** is additive after Player Intelligence 010; Official Closing keeps 009. It adds `player_intelligence_modules`, keyed by organization/player/normalized scope, plus an opponent-log index. The existing game-refresh function gains allowlisted opponent/report/provenance fields. Repeated canonical refreshes remain idempotent. Runtime readers execute no migration or DDL.

The authenticated bounded drain builds role/context projections in the background. Limits are 20,000 canonical contributions/player, 1,000 V1 leaf contexts and 4,000 derived performance scope combinations. Module preparation writes batches of at most 32 contexts / 4 MB. Series, recent windows, opponent rows and record references are bounded. No raw career history is downloaded to the browser. Background CPU preparation for 20,000 synthetic games is measured separately from hosted database reads.

Cache writes check the current source generation and cannot overwrite a newer generation. V1 `cached_generation` is committed only after preparation; requests reject dirty or missing projections. Partial batch preparation is never presented as a fresh profile. Corrections, score overrides, roster/team/scope changes, repeated imports and verified deletion reuse existing contribution invalidation, retry isolation, ownership locks and tombstones. Superseded scope rows cannot be served at a new generation. Publication is rechecked on every request, independently of the cached statistics.

The existing `/api/players` dispatch adds:

| Action | Contract / bounds |
| --- | --- |
| `modules` | `ids` is an explicit comma-separated subset of six IDs, optionally `rankings`; response schema 2 with model/generation/policy/scope/coverage and selected modules only. Maximum 60 KB. `window=5/10/20`, `period=seasons/monthly/rolling`, role-valid `metric`, `minimumGames`, `opponentOffset` and `opponentLimit` are validated. |
| `encounters` | Existing signed keyset game paging narrowed by opponent UUID or a supported cached maximum-record ID. Default 20, max 50; UI asks for 10. Cursors bind org/player/scope/role/generation/policy plus opponent/record. Clients cannot supply a trusted record value. |

Fixed selection, scope locks, enabled module list, visibility and protected-preview authorization come from server-owned saved settings. Forging a disabled module, player or locked context is rejected. Hidden profiles remain unavailable through modules, history, widgets and search. Unsupported report sources have null URLs; synthetic games do not display fabricated Game Report links.

The browser batches selected modules, sharing one resolution/cache read and coalescing Rankings with the batch. Initial full-career rendering uses three data requests: profile, game log and module batch, at most two concurrent after the profile. Disabled modules request nothing. Controls request only their changed module, cancel superseded reads and reject obsolete responses. There is no polling or historical HMS fanout. Existing V1 configurations retain their original four-module default, order and publication; compact does not enable all six implicitly.

## Widget and management review

All six IDs are opt-ins in the existing Player Profile editor, with independent ordering/visibility. Existing full/compact display, scope pickers, named player selection, CS/EN, saved revisions, protected draft preview, publish, standalone and iframe reuse the same renderer. Standalone and profile links preserve the server's published module list and context; URL parameters cannot enable disabled modules.

Profile Management offers an optional checkbox to include the six modules in its protected preview. It defaults off, preserving V1 management behavior. It never grants public visibility. Portrait approval and profile publication remain separate.

The dedicated synthetic **V2A** organization provides new published full, search, dynamic, goalie and compact examples in the **existing** Preview project/database. Accepted PHM/EUCHL portal drafts/published settings are hashed before/after and preserved. PHM also has distinct new synthetic V2a player identities; no synthetic facts are mixed into existing real-player histories. The new organization has a Preview-only management code and no HMS API token.

## Visual comparison and acceptance

See [comparison checklist and evidence](../project-docs/player-universe/v2a/ACCEPTANCE.md). Runtime keeps V1 identity/controls/fonts and adds paired dark cards: Form/Milestones, Records/Development, Fair Play/Opponents. Narrow containers use one column. Progress tiles, three primary Form counters, outcome tiles, SVG axes/dots/gaps, the clean-game ring, opponent accordions and record tiles remain the approved visual structures.

Expected minor adaptations: HMS teal replaces the prototype's navy; V1 condensed heading fonts are retained; SVG icons replace emoji/glyphs; touch targets are at least 44px; chart labels use a container-sized viewBox for mobile legibility. Statistical qualifiers, source links, accessible chart equivalents, secondary eligible metrics, record paging and minimum-sample controls extend the illustrative prototype. The Fair Play progress label promises a recorded streak target, not an official badge. V1 Rankings remain between the first and second card pair as specified. These are functional/accessibility adaptations, not a component redesign.

## Delivery limits and stop point

This delivery is an isolated Preview and reviewable stacked PR only. No production schema, deployment, domain, OBS configuration, scheduled job, merge or new paid service is authorized. The same Preview project, existing database and one API function are reused; the snapshot disables unrelated APIs and cron definitions and validates actual database/project/schema/credentials at build and cold start. Temporary automation access is revoked after acceptance tests; Vercel Authentication stays enabled.

Before a future production rollout: obtain separate authorization, agree #87/#88/V2a review order, rehearse 009/010/011 on production-compatible staging, verify actual coverage/publication/minors/media policies and a real eligible goalie/Stars provenance adapter, operate the bounded drain with monitoring, and complete larger hosted cold-boot/DB-resume and capacity gates. Synthetic fixtures establish behavior and visual acceptance, not real athlete history or actual verified season lifecycle. No subsequent roadmap module is implemented here.
