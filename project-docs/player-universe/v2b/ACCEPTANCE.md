# V2b Hockey Analytics — isolated Preview acceptance

**Latest focused revision:** [owner feedback polish](polish/ACCEPTANCE.md) replaces rectangular zones and fictional DEMO positions; initial evidence below is retained as history.

Owner approved the original four-artifact package and H01–H06 implementation on 2026-12-02. Owner accepted V2b including the latest PR #93 feedback corrections on 2026-12-02 at commit `997c8278f316e96cf5585627d71e90a1002f7abc` (isolated Preview; no production authorization). Reviewable implementation: [PR #93](https://github.com/Wendaar/HMS-Insights/pull/93), runtime/evidence commit `908f6da9f15f0b74289ca7d5e0293064c19e5b2d`. This branch is stacked on [PR #92](https://github.com/Wendaar/HMS-Insights/pull/92), then #91/#90/#89/#88/#87; none is merged by this delivery. V2c is not authorized.

## References and visual comparison

The original [specification](CODEX-SPEC.md), [interactive prototype](VISUAL-PROTOTYPE.html), [desktop](DESKTOP.png) and [mobile](MOBILE.png) are preserved unchanged, with [SHA-256 hashes](reference-hashes.json). Prototype exercise covered every player/context/language option, venue selection/history, shared PP filtering and target selection at 1280/768/390/360 px, without captured errors or horizontal overflow. [Side-by-side visual comparison](visual-comparison.html). Implementation screenshots and sanitized measurements are stored separately under `implementation/` and `evidence/`.

| Reference | Actual implementation / rationale |
| --- | --- |
| Full-width World, paired rink/net, full-width Special Teams | Same four-module hierarchy inside the existing Player Profile shell; existing selectors, portrait fallback and V1/V2a sections retained. Each new module is independently ordered/disabled and opt-in. |
| System font approximation | Existing shared Barlow Condensed 700 display and Segoe UI body. No new font service or alternate result palette. |
| Rectangular illustrative rink bands and goal cells | Actual shared Game Report `rinkZones`/`netZones` and SVG drawings. Rink is rotated as a whole for horizontal presentation; category geometry is preserved, without category flips or invented points. These are categorical heat areas, never measured shot locations. |
| Illustrative attacking/viewing convention | Explicit HMS source-category convention and unverified perspective disclosure. No unsupported shooter/goalie left/right assertion. |
| Illustrative map coordinates and cities | Only clearly labelled synthetic DEMO uses a schematic drawing. Real profiles show map unavailable; cities remain null. No map provider, geocoding calls, player-location disclosure or external attribution requirement. |
| Illustrative three-row game subset | Actual scoped signed-cursor history, 20 default / 50 maximum, with real verified report links only. Regional dates follow PHM rather than UI language. |
| Visit list only | Same selectable bar rows plus productivity/team-result views, minimum 3/5/10/20 qualifying games. Team success includes draws in its denominator. |
| Illustrative numeric totals | Canonical synthetic facts and shared calculations, not prototype responses. Different venue G/A totals and zone intensities reflect reconciled fixtures. |

These are specification-required integration, source-integrity and accessibility adaptations. No additional product modules, awards, decorative controls or independent redesign are introduced. Owner review of the actual screenshots remains required.

## Implemented and blocked

- **H01:** synchronized numbered DEMO pins, visit bars, selection and coverage. **Real geographic mode remains blocked**: the existing pilot has no verified venue coordinates/cities. Geographic fit/zoom/pan/clustering cannot be accepted against real evidence yet and are not represented by fictional real-world pins.
- **H02:** venue observations, skater GP/G/A/PT, qualified P/GP, W/D/L and team win rate; separate productivity/result eligibility and paginated venue history. Goalies show only evidence-qualified appearances/saves/GA, never inferred goalie wins.
- **H03:** stable organization-scoped canonical venue IDs, distinct-game counts, source basis and correction/deletion invalidation. No Arena Explorer award is granted. Verified venue metadata integration remains a future source gate alongside H01.
- **H04/H05:** 15 origin / 9 target categories, visible counts/intensity, selection by pointer or keyboard, accessible count lists, independent classified/unknown denominators and shared ALL/EV/PP/SH/OTHER/UNKNOWN filter. No measured coordinates, jitter, shooting percentage or inferred orientation. Dense SVG regions have 44px count-list equivalents; HTML controls have 44px minimum height.
- **H06:** prominent PPG/SHG values and five mutually exclusive donut categories over the whole selected context, independent of map filter. Goalie labels use the scoring opponent’s situation. No PP/PK efficiency, opportunity estimates or official/event total mixing.

## Shared contracts and calculations

`player-performance-v2b.1` extends the existing persistent module projection with `player-hockey-v2b.1` values. Existing V1 overview contract remains `player-intelligence-v1.1`. Existing module dispatch returns schemaVersion 2; no parallel public application or new API function is created.

Module IDs are `hockey-world`, `scoring-dna`, `goal-target`, `special-teams`. Defaults of previously stored widgets stay unchanged. Fourteen total configurable profile modules, at most eleven batched data modules including rankings; response bound remains 60,000 bytes. Hockey renderer/assets load only when a hockey module is enabled. Map selection/filtering/ranking reuse prepared buckets and perform no source or statistics requests.

Background drain joins owned canonical games/snapshots to existing player contributions. Public reads use generation/model/policy-checked projections; never scan game events or retrieve HMS history. Limits remain 20,000 contributions / 4,000 prepared scopes, with additional 100 venues, 10,000 events per game and 200,000 eligible goal events per player. Out-of-bound preparation fails closed rather than silently truncating totals. Existing cached projection CAS and correction/delete/replay handling are reused.

Venue count = distinct observed canonical games attributed by venue UUID in the active organization/player/role/scope. Missing venue records are separate. Names alone never merge venues. Skater output requires known per-game contributions; P/GP uses games with both known G and A. Team W% = W / known(W+D+L). Favourite lists require the selected minimum qualifying denominator, stable venue-ID ties and no causal-impact claim. Goalie appearance proof is independent of lineup membership, and saves require verified shots evidence.

Scorer events require matching player and team IDs. Goalie events require explicit `allowedBy` identity, opposing scoring team and qualified appearance evidence. Exact eligible event IDs deduplicate per game; conflicting eligible versions fail closed. Origin, target and situation unknown values remain independent. Zone share = selected count / classified goals in that map/filter; denominator zero gives unavailable share. Intensity is relative to maximum zone count, with neutral known zeros. Special Teams totals reconcile to included goal events; canonical-goal/source-event gaps are disclosed separately, never fabricated as classified events.

Venue history extends the existing games endpoint with `venueId`. Cursor binding includes organization, player, full scope, role, venue, generation and publication revision. Foreign organizations, disabled widget modules, locked/fixed identity and revoked profiles are checked before serving cached values.

## Data preparation and isolation

The existing isolated `hms-insights-preview` project and `hms_preview` / `hms_preview_app` database were verified before writes. Active schema is `pu_v1_acceptance`; the older Preview `public` schema and production database are untouched. No privileged production credentials, new paid service, cron, production domain or OBS changes.

Migration **012_player_hockey.sql** adds only event/venue-only invalidation and queues existing projections for controlled preparation. It does not change 009 (Closing #82), 010 or 011. Disposable PostgreSQL tests exercise Closing 009 before/after Player Intelligence 010 and then 011/012, including immutable Closing records. Two additional disposable hosted Preview transaction rehearsals applied 009/010 in both orders followed by 011/012, asserted the new trigger and rolled back every rehearsal object; see [migration evidence](evidence/migration-rehearsal.json). The migration is applied only in isolated Preview; production migration/release requires separate approval and rollback planning.

Six new fictional scenarios use 157 canonical games: veteran (128), sparse evidence (3), verified zero goals (2), attributable goalie (12), unqualified goalie (4), and multi-team/role player (8), across two existing DEMO seasons. Veteran venue counts reconcile to 48+35+21+14+10 = 128. Its 79 goal events reconcile to 51 EV + 19 PP + 4 SH + 2 OTHER + 3 UNKNOWN; each map independently has 74 classified and 5 unknown events. Expected fixture values are tested independently of rendered strings.

Existing PHM/EUCHL configurations, facts and publication policies were fingerprinted and preserved. Existing V2A widgets were retained; five separate `v2b-*` DEMO instances were added for fixed/search/context/compact/disabled review. No real profile was newly published. Only synthetic screenshots are committed; real identities, manifest, codes and raw records remain outside public Git.

Real validation is a bounded inventory of the **39 existing pilot reports**, not a new historical backfill: no venue IDs/verified geography and no retained zone categories. Source event collections can still support explicitly unknown categories and disclosed coverage. Unsupported real goalie attribution stays unavailable. Preparation and prepared module reads use zero HMS requests.

## Validation and release gates

See `evidence/` for the actual hosted functional, visual, SQL-plan and performance results and `implementation/` for screenshots. Regression command: `node --test --test-reporter=dot` (700 tests passing). Targeted domain/SQL tests include independent reconciliation, missing vs zero, roles, duplicate/conflicting events, canonical score gaps, actual venue/event-only correction invalidation, repeat seed, deletion, organization isolation, signed venue cursors and warm revocation.

Hosted measurements distinguish wall latency from application duration. Cold observations and DB resume limitations must not be presented as a cold-start percentile or capacity guarantee. Synthetic concurrent warm-read measurements, payload/query counts and upstream counts are recorded with their sample size. No forced database suspension or production-scale load test is authorized/performed.

Production prerequisites: explicit owner acceptance of V2b and its still-open dependencies; reviewed migration 012 and controlled cache preparation; verified metadata/provider/privacy/attribution before real geography; reviewed source categories/perspective and goalie eligibility; current source freshness/coverage and controlled synchronization; organization and publication/media approval; production performance/capacity validation; rollback plan and separate explicit production approval. Stop here for product-owner acceptance; do not start V2c.1.

## Hosted review links and measured results

[Preview hub](https://hms-insights-preview-18ulx1k2q-wendaar.vercel.app/) · [Player Profile Management](https://hms-insights-preview-18ulx1k2q-wendaar.vercel.app/control/apps/player-profiles?org=v2a) · [Site Builder](https://hms-insights-preview-18ulx1k2q-wendaar.vercel.app/control/apps/public-portal?org=v2a) · [Protected real pilot](https://hms-insights-preview-18ulx1k2q-wendaar.vercel.app/_acceptance/real-pilot.html).

- [Experienced skater](https://hms-insights-preview-18ulx1k2q-wendaar.vercel.app/players/v2a/cccc0001-3333-4333-8333-333333333333?modules=hockey-world%2Cscoring-dna%2Cgoal-target%2Cspecial-teams&lang=en&role=skater)
- [Sparse data](https://hms-insights-preview-18ulx1k2q-wendaar.vercel.app/players/v2a/cccc0002-3333-4333-8333-333333333333?modules=hockey-world%2Cscoring-dna%2Cgoal-target%2Cspecial-teams&lang=en&role=skater)
- [Verified zero goals](https://hms-insights-preview-18ulx1k2q-wendaar.vercel.app/players/v2a/cccc0003-3333-4333-8333-333333333333?modules=hockey-world%2Cscoring-dna%2Cgoal-target%2Cspecial-teams&lang=en&role=skater)
- [Attributable goalie](https://hms-insights-preview-18ulx1k2q-wendaar.vercel.app/players/v2a/cccc0004-3333-4333-8333-333333333333?modules=hockey-world%2Cscoring-dna%2Cgoal-target%2Cspecial-teams&lang=en&role=goalie)
- [Unqualified goalie](https://hms-insights-preview-18ulx1k2q-wendaar.vercel.app/players/v2a/cccc0005-3333-4333-8333-333333333333?modules=hockey-world%2Cscoring-dna%2Cgoal-target%2Cspecial-teams&lang=en&role=goalie)
- [Multi-team / role switch](https://hms-insights-preview-18ulx1k2q-wendaar.vercel.app/players/v2a/cccc0006-3333-4333-8333-333333333333?modules=hockey-world%2Cscoring-dna%2Cgoal-target%2Cspecial-teams&lang=en&role=skater)

Use the existing Vercel owner/team sign-in. Organization Preview codes remain in the private task-local access file; they are not in Git or URLs. In Site Builder, load V2A with its existing Preview code and inspect the separate v2b-fixed/search/context/compact/disabled instances. Each of the four modules can be enabled/reordered independently. Save a draft, preview and publish only DEMO settings. The existing PHM/EUCHL site settings and previous DEMO widget objects are unchanged. Standalone/iframe links are generated by the widget editor and carry fixed player/display context.

Hosted acceptance passed **50 checks** with zero captured browser errors. At widths 1280/768/390/360, both page overflow and actual filter bounds/44px height were checked. [Desktop](implementation/desktop.png), [mobile](implementation/mobile.png), [analytics desktop](implementation/analytics-desktop.png), [analytics mobile](implementation/analytics-mobile.png) and [actual 360px iframe](implementation/iframe-360.png) are synthetic implementation captures.

| Warm module reads | Concurrency | Server p50 / p95 | Client p95 | Maximum bytes | SQL reads | HMS calls |
| --- | --- | --- | --- | --- | --- | --- |
| 150 | 6 | 200.5 / 384.7 ms | 463.3 ms | 9135 | 2 | 0 |

First process observation: cold=true, server 398 ms, client 1389.6 ms. This is one observation with no forced DB-resume experiment, not a cold percentile. Two data reads load the four-module profile (profile + batch), max two concurrent; filter/zone/arena selections add zero statistics reads. Venue history is an explicit paginated read. Actual [query plans](evidence/query-plans.json), [source fingerprints](evidence/source-fingerprints.json), [functional/performance evidence](evidence/hosted-validation.json) and [real inventory](evidence/real-inventory.json) are retained. Temporary automation bypasses were revoked and unauthenticated access returns 302 to Vercel Authentication.
