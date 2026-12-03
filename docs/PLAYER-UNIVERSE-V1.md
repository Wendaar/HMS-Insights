# Player Universe — dependency roadmap and implementation-ready V1

Status: proposed backlog, **no implementation or release in V0**. [Product](PLAYER-UNIVERSE.md) · [Data audit](PLAYER-UNIVERSE-DATA-AUDIT.md) · [Architecture](PLAYER-UNIVERSE-ARCHITECTURE.md).

Current phase assignments and implementation/acceptance status are maintained in the [master roadmap](../project-docs/player-universe/MASTER-ROADMAP.md). The table below is the original V0 planning record; it is preserved for traceability.

## Incremental delivery

| Phase / independent increment | Dependencies | Exit evidence |
| --- | --- | --- |
| V1a Intelligence foundation | Owned source inventory, publication policy, existing imports/DB | Versioned DTO, distinct game aggregation, durable invalidation, coverage and bounded logs, correction/deletion replay |
| V1b Profile + Site Builder (V1 release) | V1a, registry/pickers/renderers/publication | Attractive Identity, Context, Career, seasonal/team/group Rankings, Game Log; full/compact standalone/widget parity |
| V2a Recent performance | V1 facts + trusted recent windows | Form/development, Fair Play, adaptive milestones, Opponent DNA; independent module endpoints/fixtures and sample gates |
| V2b Sporting visualizations | V1 events + explicit category/situation coverage | Goal-zone DNA, PPG/SHG, venue list; no invented coordinates/player PP% |
| V2c Content and cards | V1 DTO/policy + Studio graphics, approved media | Insights/badges and original downloadable cards with provenance; published All Stars labelled editorial |
| V2d Spotlight | V1 DTO/policy + Broadcast director contract | Explicit player selection, prepare/show separation, existing channels/overlays preserved |
| V3a Membership analytics | Verified effective membership, eligibility, complete schedules/lineups | Attendance/with-without gates and neutral language; no misleading absence score |
| V3b Bio / Gallery / official trophies / geographic map | Verified bio permissions, public media grants/revocation, award persistence, venue coordinates | Allowlisted modules; public/private separation; independently disable each absent dependency |
| V3c HERO indicators | Representative real-data validation; role/cohort coverage; correction-reversible XP design | Reviewed calibration report, versioned rules, bias/small-sample sensitivity, explainability, no rating before gate passes |
| V4 Extensions | Compatible scope comparisons, coverage and relevant prior modules | Player Compare, co-lineup Chemistry, Timeline, Records, annual Wrapped; each separately tested and opt-in |

No later module is a V1 dependency. Release V1 with unavailable bio/rates explicitly absent, not a mock-filled screen. Use read-only sample validation to qualify statistics; preview fixtures alone establish behavior, not real-data validity. Do not publish a numerical HERO Rating formula in advance of validation. Existing All Stars nomination weights and team rating are evidence to assess, not an accepted replacement.

## Implementation task: V1 Player Profile over shared Intelligence

**Outcome:** An authorized organization can publish and embed a real profile with the six V1 modules; visitors can change allowed named contexts and read bounded recorded history without a career HMS fetch on each request. Preserve `/api/player-card`, Game Center modals, existing Leaders and all existing publication/OBS routes.

**Read first:** AGENTS.md, this four-document specification, `src/app/widgets.js`, `public/widgets/{definitions,statistics,renderers,picker}.js`, `src/app/public-portal.js`, `src/hms/normalize.js`, `src/infrastructure/{postgres-repository,analysis-rows}.js`, `src/app/{player-card,broadcast-league,backfill-finished-games}.js`, current portal/catalog/directory tests and media/privacy validators.

**In scope:** Additive profile state/cache/dirty/coverage persistence; organization-scoped player identity/index; versioned shared service and public projection; safe bounded aggregation/import continuation; policy enforcement; distinct role models; owned career and seasonal context resolver; summary/rank/log/search APIs; renderer; registry/schema/picker integration; protected preview/publish/iframe; CS/EN; monitoring counters and performance verification. A recorded-history career is valid when explicitly partial. V1 rankings may be unavailable in career mode until a complete population exists; supported official seasonal/group/team rankings must work.

**Out of scope:** Production rollout/merge without separate instruction, changes to HMS, ratings/XP, membership attendance, new biography promises, public gallery/archive access, official award ledger, AI recognition, collectible template system, Broadcast live publication or replacement of game-specific Player Card.

### Work packages and review boundaries

1. Evidence/policy fixtures: run authorized bounded census described in data audit; record aggregate coverage by source, not raw private payloads. Define organization publication and minors defaults and provide representative allowlisted fixtures. Fixture authors must label synthetic versus captured/deidentified data. Do not silently unblock missing evidence with demo content.
2. Intelligence persistence/service: additive migration and preview namespaces; owned player identities from game/official evidence; policy and generation checks; per-role metric wrappers; aggregation fingerprint, old/new invalidation and durable drain. Add verified deletion reconciliation path with explicit source semantics. Keep legacy import behavior compatible; no public GET schema mutations.
3. Contract/API: shared validators and DTO fixtures, owned context resolution including career (not seasonal widget default), search/max50 and cursor log; no per-request upstream history; bounded official ranking refresh. Confirm local/Vercel dispatch parity before adding aliases. Return 404 for hidden subjects on every surface.
4. Profile UI: identity fallbacks, readable role statistics, partial career breakdown, official scope ranks with ties/qualification and paginated log/report links. Full/compact presets, module reorder/visibility, branding, CS/EN and asynchronous race handling. Disabled optional modules do not load.
5. Builder integration: registry type, fixed/context/search modes, named player/context controls, stored scope locks and module order; existing inherited/null semantics, revisions/draft/protected preview/publish. Iframe and standalone constraints identical. Existing saved configs round-trip unchanged.
6. Validation/documentation: run targeted and full suite, migration rehearsal against disposable DB, browser scenarios at 360/768/1280px in CS/EN, request/latency budgets and snapshot correctness comparison. Update feature docs to distinguish now implemented behavior from remaining roadmap. Prepare reviewable PR; deployment remains a separate release decision.

Each package must include the relevant acceptance checks below, not implementation-mirroring tests. Proposed module APIs can be introduced one module at a time; unsupported IDs return unavailable/invalid requests rather than placeholder results.

## V1 acceptance criteria

| Area | Required observable result |
| --- | --- |
| Six modules | Real authorized profile renders Identity, named Context Selector, recorded Career Overview/breakdowns, qualified Rankings and paginated Game Log, inside Site Builder and standalone. Compact/full display useful fallbacks without fake bio |
| Organization boundaries | PHM/EUCHL owned samples where available; unknown/unconfigured org and foreign player/season/group/phase/team rejected before upstream/cache. Same player UUID in two organizations stays separate. Warm cache and forged cursor cannot cross org |
| Scope locking | Fixed, dynamic and search modes; inherited and explicit-null values; organization/competition lock survives URL edits, refresh, module requests and iframe export. Career never silently becomes first season. Parent change clears incompatible children |
| Career integrity | Known distinct games match independent canonical SQL reconciliation. One transfer, two teams, overlapping scopes and duplicate import count correctly. Official totals and imported totals shown with separate basis, never added. Partial history visibly partial; unknown expected count stays null |
| Role integrity | Skater/goalie/mixed role covered. Eventless roster goalie not counted as verified minutes/appearance. Zero shots => undefined SV%; incomplete attribution suppresses derived rate. No GAA pooled without actual TOI; official exact-stint value remains labelled |
| Rankings | Known population, metric/rule version and qualification displayed. P/G tie rules, source-order Stars, GAA ascending and SV% descending preserved; partial populations do not fabricate rank. No age-cohort rank without data |
| Corrections / deletion | Replayed import idempotent; remove scorer, transfer team, change date/phase, replace with empty collections, cancel/delete verified game. Old/new scopes, search, log, summary and peer ranks update. Reversed derived badges cannot survive. Upstream error never treated as deletion |
| Concurrency / restart | Concurrent same-game writes serialized; aggregation CAS rejects obsolete generation. Crash between commit and drain leaves resumable dirty work. Backfill interrupted/restarted within date/org bounds has no duplicate contribution or lost successful import |
| History / log | First20, max50, stable next page; cursor is bound to scope/player/role/revision; correction produces restart signal rather than silent duplicates. Reports/media only when verified. Empty valid context differs from unavailable |
| Public projection | Allowlist tests reject DOB/contact/registration/raw facts/credentials/reviewer/recognition fields. Hidden/minor-policy subjects absent from search, direct API, module/log and embeds. Policy revocation takes effect on warm cache/stale paths |
| Photos | Only permitted portrait/fallback in V1. Private archive endpoints still authenticated. Confirmed archive identity alone cannot expose a gallery or private originals; public gallery remains unavailable |
| UX / accessibility | CS/EN, long Czech names/diacritics, missing portrait/logo, no data, partial/stale/error/retry, keyboard/focus and mobile360px. Old async response cannot replace new org/player/context. No mandatory animation or extra polling |
| Builder / regressions | Save/preview/publish and revision-conflict tests; independent multiple instances, module order/visibility and layout. Preview cannot overwrite production. Existing widget/card routes, legacy aliases, game-specific card payload/status/cache behavior and original click behavior unchanged |
| Performance | Budgets from architecture measured; warm profile/log zero HMS; bounded cold catalog tracked separately. No entire history returned, no all-season upstream fanout, max2 concurrent client data reads; backlog/freshness metrics truthful |

### Meaningful regression commands

Existing targeted suites: `node --test test/mvp.test.js test/player-rankings.test.js test/widgets.test.js test/widgets-v11.test.js test/all-stars.test.js test/photo-picker.test.js test/team-performance.test.js`. Game-specific Player Card is also exercised through widget/Game Center tests (there is no standalone `test/player-card.test.js` at the audited baseline). Run additional new contract/invalidation/ownership tests plus `npm test` for implementation. Browser checks must use in-memory/preview fixtures or authorized read-only samples; never operate live Broadcast channels to test a profile.

V0's own documentation validation and actual test result are recorded in the PR. This list is a V1 execution requirement, not a claim that the proposed profile tests or UI already exist.

## Release gates and unresolved decisions

V1 release requires approved publication/minors policy, actual scoped evidence census, correctness/correction/restart tests, additive migration rehearsal and measured budgets. New upstream biography/TOI/membership/award fields remain optional dependencies, never release claims. If complete career/goalie data cannot be verified, ship clearly labelled partial observations and qualified official seasonal rankings; do not substitute inferred full-career totals.

HERO validation later must include both organizations where available, role/position and competition distributions, transfers, sparse/zero-event goalies, small samples, month-to-month stability and correction sensitivity. Compare existing official Stars and provisional All Stars nominations against proposed signal behavior with expert review. Until approved, show “unavailable / in development,” not a numeric rating. XP and descriptive Current Form require separate rules and labels.
