# HMS Player Universe — master roadmap

Current owner scope: [Real Data Feedback05 systemic correction](real-data-feedback-05/ACCEPTANCE.md), [approved system request](real-data-feedback-05/SYSTEM-REQUEST.md) and [whole-system rollout](real-data-feedback-05/SYSTEM-ROLLOUT.md). Hadrbolec/Urban are regression examples only. Scope is every affected profile across organisations and seasons; inventory found 3,118 profiles / 3,165 existing games in PHM, EUCHL and BNHLH. Shared reporting policy, version-aware preparation, source-per-game repair, lineup recovery and atomic profile/module replacement are implemented and isolated-tested. 249 actual-source sampled profiles across three tenants reconcile; no new production promotion or data writes. Production execution activation remains separately gated. Earlier two-person/234-contribution proposal is superseded; PR119 historical strict-participation wording below is superseded for reporting by the owner's lineup/team fallback convention.

Controlled continuation of PR #119: [10-game isolated pilot](real-data-feedback-04/PILOT.md) and [production runbook](real-data-feedback-04/PRODUCTION-RUNBOOK.md). Replay/semantic rollback/reapplication pass; owner-confirmed default-keeper rule implemented. Goalie B discrepancy decomposed: 70 SV/8 GA safely attributable, 51 SV/6 GA still ambiguous across two same-team flagged keepers. Real EUCHL bench example checked; actual split-game play remains unverified. No production writes/deployment; broad BETA remains NO-GO pending production preflight, approved bounded correction and source/hosted gates. This continuation supersedes the initial missing-real-case pilot requirement without claiming a real substitution.

Current correctness review (2026-12-22): [Real Data Feedback04](real-data-feedback-04/ACCEPTANCE.md), branch `codex/player-universe-real-data-04` from main `1de3d0d0eb9162d813d40bff93d4936a3351f38f`. F04/F06/F07/F10/F11, P01–P04/P06, H01–H05 and T01–T05 inherit its evidence: verified goalie participation/shot/PIM preparation, consistent milestone/Trophy Room eligibility, explicit lineup versus play, per-keeper goal maps and historical ICERINK physical identity. Existing UI/reference packages and all roadmap requirements remain. Four actual profiles audited; 22 paired metadata/reports plus bounded goalie logs; no real same-team multi-goalie case found. Official award transport remains unverified, with a concrete Wootera request. Local implementation/synthetic validation, owner acceptance pending; production data unchanged and BETA NO-GO pending bounded correction and real/hosted gates. No production deployment/migration/reimport, new phase or automatic blanket recalculation.

Current increment: [Real Data Feedback03](real-data-feedback-03/ACCEPTANCE.md) on merged production PR110. Focused F05/F08/F09/P01/T03 maintenance; all original roadmap requirements remain. No new phase. Historical import stays stopped at the accepted24–25 checkpoint. Cards/Spotlight remain deferred.

Current increment (2026-12-04): [Real Data Feedback02 implementation/evidence](real-data-feedback-02/ACCEPTANCE.md), [approved specification](real-data-feedback-02/CODEX-SPEC.md), [proposed Wootera contract](real-data-feedback-02/WOOTERA-INTEGRATION.md). Refines existing F05/F08/F09, N01/N02 and T03/T05; no Cards/Spotlight phase. Current production baseline through PR109 already contains integrated97, direct links98, Feedback01/PHM preparation99, explicit public PHM103 and catalog/import fixes104–109. PHM profiles are public by the later owner authorization; other organizations/operator actions remain protected. The older dated Preview ledger below records historical gates, not current deployment status. Feedback02 is reviewable implementation, not yet owner acceptance or production promotion. Historical checkpoint: PHM Cup24–25 canonical765 games;25–26 818;2,053 prepared profiles, zero pending. Older history remains partial and stopped before this increment.

Current operational extension: [PHM full competition/season scope](production-private/PHM-SCOPE-EXPANSION.md), reusing Team Compare's verified catalog, default PHM Cup2026–2027 and bounded durable historical preparation. This does not start a later roadmap phase or imply complete historical coverage.

Updated 2026-12-02. Current shared product ledger, read with [design/delivery principles](DESIGN-PRINCIPLES.md). Sources: [original owner request](original/V0-REQUEST.md), [V0 product inventory](../../docs/PLAYER-UNIVERSE.md), [data audit](../../docs/PLAYER-UNIVERSE-DATA-AUDIT.md), [architecture](../../docs/PLAYER-UNIVERSE-ARCHITECTURE.md), [earlier phase plan](../../docs/PLAYER-UNIVERSE-V1.md), subsequent implementations and [current workflow request](workflow/REQUEST.md). Historical documents remain intact; their older phase/status labels are not current delivery claims.

## Current decision and record semantics

The owner accepted **V2b including the latest PR #93 feedback corrections** on 2026-12-02 (commit `997c8278f316e96cf5585627d71e90a1002f7abc`, isolated Preview only). **V2c.0 Players Page & Navigation is authorized** by its inline layout/reference brief; acceptance of this new increment is pending. The owner has now supplied and approved the V2c.1 Hall of Glory functional/visual package and authorized T01–T05 in isolated Preview; implementation acceptance remains pending. V2c.2/V2d remain gated by their dedicated packages. Production release and unresolved real-source gates are separate.

Each feature row is a maintained record: **phase heading + evidence record supply planned phase, related PR, functional specification, visual reference, synthetic validation, real validation, owner acceptance and production readiness**. The row supplies description/intended behavior, implementation status and upstream dependencies; explicit row limits override inherited evidence. This inheritance applies to every row, not just the phase summary. Existing reusable HMS code is not proof of a delivered Player Universe module.

States are independent:

- **Planned**: scheduling/product intent, not implemented.
- **Implemented**: working code on the identified PR/branch; may be partial.
- **Validated**: identify synthetic or actual data, environment, scope and evidence. Tests do not establish completeness or product acceptance.
- **Accepted**: explicit owner decision, recording whether visual or functional and which revision/scope. Conversation continuation is not acceptance.
- **Blocked**: named missing input/data/permission; retain the feature and allow independent supported increments.
- **Deployed**: name the environment. Preview is not production or a merge.
- **Production ready**: applicable rollout gates and separate release approval satisfied. Consult the current production baseline above; original phase gates below are historical.

## PR/environment ledger

GitHub metadata checked 2026-12-02: #87–#91 and #82 are open, unmerged and mergeable. Recheck before integration.

| PR | Branch / base dependency | Delivery and acceptance |
| --- | --- | --- |
| [#87](https://github.com/Wendaar/HMS-Insights/pull/87) | `codex/player-universe-v0-audit` → main | Architecture/audit; owner accepted implementation baseline. |
| [#88](https://github.com/Wendaar/HMS-Insights/pull/88) | `codex/player-universe-v1` → #87 | Intelligence/Profile/Builder; V1 isolated Preview explicitly accepted. |
| [#89](https://github.com/Wendaar/HMS-Insights/pull/89) | `codex/player-universe-v2a` → #88 | Six performance modules; visual direction accepted; synthetic/hosted validation. |
| [#90](https://github.com/Wendaar/HMS-Insights/pull/90) | `codex/player-universe-real-pilot` → #89 | Limited protected PHM pilot; owner acceptance pending. |
| [#91](https://github.com/Wendaar/HMS-Insights/pull/91) | `codex/player-profile-visual-feedback` → #90 | Requested visual corrections and shared UI conventions; tested, owner acceptance pending. |
| [#92](https://github.com/Wendaar/HMS-Insights/pull/92) | `codex/player-universe-master-roadmap` → #91 | This ledger/workflow only; no runtime, migration or deployment. |
| [#93](https://github.com/Wendaar/HMS-Insights/pull/93) | `codex/player-universe-v2b` → #92 | V2b and feedback accepted in isolated Preview on 2026-12-02; real geography/source and production gates retained. |
| [#82](https://github.com/Wendaar/HMS-Insights/pull/82) | `feat/official-closing-v1` → main | Separate Official Closing work; future awards contract dependency, not an integrated profile awards ledger. |

Historical #91 delivery commit: `261a2555b18c25474fc144a10b45c9178f7d7738`. Current navigation delivery and Preview links: [V2c.0](v2c0/ACCEPTANCE.md). [Protected pilot directory](https://hms-insights-preview-gfaoy1idj-wendaar.vercel.app/_acceptance/real-pilot.html), [DEMO hub](https://hms-insights-preview-gfaoy1idj-wendaar.vercel.app/), [management](https://hms-insights-preview-gfaoy1idj-wendaar.vercel.app/control/apps/player-profiles?org=phm), [Site Builder](https://hms-insights-preview-gfaoy1idj-wendaar.vercel.app/control/apps/public-portal?org=phm). Existing Vercel Authentication and privately delivered organization Preview codes apply. Never put codes in Git or URLs.

## V0 — Product Architecture

Evidence record: functional [product](../../docs/PLAYER-UNIVERSE.md), [architecture](../../docs/PLAYER-UNIVERSE-ARCHITECTURE.md), [audit](../../docs/PLAYER-UNIVERSE-DATA-AUDIT.md), [V1 criteria](../../docs/PLAYER-UNIVERSE-V1.md); PR #87. Visual: product direction, no V0 implementation mock. Validation: repository audit, not a live historical census. Owner: baseline explicitly accepted in the V1 instruction. Production: design foundation, not a runtime release.

| ID | Description / intended behavior | Implementation status | Upstream dependencies / limits |
| --- | --- | --- | --- |
| A01 | Four cooperating products: Intelligence facts; Profile UI/widget; original collectible Card; selected Broadcast Spotlight. | Architecture documented; only Intelligence/Profile implemented so far. | Share versioned scoped projections; preserve current game-specific Player Card. |
| A02 | Org ownership, separate role models, lineage, coverage, null/zero, bounded incremental/correction-safe caches. | Audit/contracts established; runtime tracked in V1. | No inferred biography, goalie TOI, coordinates, membership or media rights; no implicit cross-org career. |

## V1 — Player Intelligence and Player Profile

Evidence record: [functional criteria](../../docs/PLAYER-UNIVERSE-V1.md), [actual implementation](../../docs/PLAYER-UNIVERSE-IMPLEMENTATION.md), architecture/audit; PR #88, extended by #89–#91. Visual: accepted V1 shell, [desktop](../player-universe-v1/desktop.png)/[mobile](../player-universe-v1/mobile.png), later approved V2a/feedback packages. Synthetic: role/context/policy/cache tests; latest full suite 696 tests includes legacy regressions. Real: limited PHM pilot, not complete careers or actual multi-season coverage. Owner: V1 synthetic Preview explicitly accepted (not complete real careers or production), recorded in [V2a specification](v2a/V2A-CODEX-SPEC.md); later extensions await review. Production: gates R01–R08 open; no production release.

| ID | Description / intended behavior | Implementation status | Upstream dependencies / limits |
| --- | --- | --- | --- |
| F01 | Shared Player Intelligence data/analytics and versioned role-specific contracts for Profile, later Studio/Broadcast. | Provider/projections implemented; later consumer adapters remain planned. | Existing PostgreSQL/import/ranking infrastructure; no separate player database. |
| F02 | Owned org/player identity and named career/competition/season/group/phase/team hierarchy and role switches. | Isolation, contexts and locks implemented. | Same UUID in another org has separate history/policy; server verifies hierarchy. |
| F03 | Large portrait/initials, name, contextual jersey/position, team/org logos/colors and headline stats. | Supported optional fields implemented; real portraits unapproved/untested in pilot. | Portrait grant; observed stints/numbers are not verified current registration. Rich bio B01–B04. |
| F04 | Career/season totals and historical competition/group/phase/team partitions, multi-team/multi-season contexts. | Recorded-history summaries implemented; synthetic multi-season validated, real pilot one season. | Expected/available/usable coverage; no complete-career assertion or official+imported double counting. |
| F05 | Team/division/group/competition Player Rankings, source/population/ties/qualifications. | Exact-scope official rankings implemented, separate goalie rules. | Comparable full populations; career and age-cohort ranks unavailable without evidence (B11). |
| F06 | Historical Breakdown with PIM, verified per-game Stars and right-aligned numeric columns. | Implemented; nullable Stars added in #91/model v1.1. | Known per-game evidence, not copied official seasonal totals; goalie PIM now supported by the verified Feedback04 contract; production remains unavailable until the bounded correction. |
| F07 | Game Log, first20/max50, cursor paging, context reset/cancellation, verified report/media links. | Implemented; #91 whole-form-tile report links and regional dates. | Verified reports/grants; cursors bind org/player/scope/role/generation/policy. |
| F08 | Universal Widgets/Site Builder: fixed, dynamic context, visitor search, named pickers, module order/visibility, full/compact and branding. | Registry/editor/renderer, saved locks/config compatibility implemented. | Server-owned scope/publication; dynamic mode without subject never picks a private/default player. |
| F09 | Standalone, responsive desktop/mobile, iframe, protected draft preview, save/revision/publish/revoke. | Shared renderer/workflow implemented. | Portal publication does not publish private players; CS/EN, accessibility/reduced motion required. |
| F10 | Persistent caching, bounded/resumable preparation, canonical dedup, replay, corrections/deletion and generation CAS. | Controlled paths/tests implemented; production cadence not activated. | Authoritative ownership/deletion semantics, durable retry/lag evidence and R02–R03. |
| F11 | Source/coverage/freshness, null vs zero, separate skater/goalie models and public field/media allowlists. | Supported projections/safeguards implemented. | Unknown history, actual goalie appearance/TOI and media rights remain gated. Starty is explained as lineup observations. |
| F12 | Future profile deep links from Leaders, verified roster rows, Game Reports and player Insights. | Planned V1 follow-up; **not delivered by preserving existing game-card clicks**. | Dedicated opt-in navigation/UX and context/policy contract; no silent legacy-card replacement. |

## V2a — Gamification and Performance

Evidence record: [functional spec](v2a/V2A-CODEX-SPEC.md), [implementation/formulas](../../docs/PLAYER-UNIVERSE-V2A.md), [V2a acceptance](v2a/ACCEPTANCE.md), [feedback acceptance](profile-feedback/ACCEPTANCE.md); PR #89/#91. Visual: original [interactive prototype](v2a/V2A-VISUAL-PROTOTYPE.html), [desktop](v2a/V2A-DESKTOP.png), [mobile](v2a/V2A-MOBILE.png), preserved hashes. Later owner feedback changes implementation, not originals. Synthetic: 688-test V2a baseline/58 hosted checks, extended to 696 tests/30 feedback checks. Real: bounded #90 support below. Owner: visual direction accepted in [pilot request](real-pilot/REQUEST.md); real/feedback sign-off pending. Production: not released.

| ID | Description / intended behavior | Implementation status | Upstream dependencies / limits |
| --- | --- | --- | --- |
| P01 | Adaptive Milestones / Road to Glory: role/context ladders, attained vs next, remaining and progress. | Implemented; #91 all supported GP/W/G/A/PT/Stars expanded with metric/tier badges. | Recorded totals/correction replay; no official or full-career award claim. |
| P02 | Current Form: Last5/10/20 personal output, team outcome, valid comparisons and individual streaks. | Implemented; #91 points+G/A tiles, report click, shared W/D/L and regional dates. | Known comparable windows; actual goalie evidence for rates/wins/SO. No ability rating. |
| P03 | Player Development: seasonal/monthly/rolling chart, gaps, pooled rate denominators and accessible equivalent. | Bounded series implemented. Synthetic multi-season; real one-season/monthly sample only. | Unknown periods are not zeros; ongoing/complete season status not inferred. |
| P04 | Fair Play: PIM, known penalty-free count/share, clean streak/target and neutral framing. | Recorded statistics/progress implemented. | Penalty attribution/continuity; no conduct judgement, fabricated peer rank or official honor. Actual badge lifecycle T04. |
| P05 | Opponent DNA: personal productivity vs team results, frequency, sample threshold, ties and paginated encounters. | Implemented with stable opponent IDs/exclusions. | Default minimum three qualifying games; many pilot opponents do not qualify. |
| P06 | Personal Records: recorded game/season/streak maxima, eligible goalie records, sources/ties and revision changes. | Implemented in V2a, advanced from original extensions list; metric/streak icons #91. | Best recorded performances are not all-time/population records without complete coverage. |

## Real Data Pilot and feedback

Evidence record: [pilot request](real-pilot/REQUEST.md), [sanitized pilot acceptance/reconciliation](real-pilot/ACCEPTANCE.md), [feedback acceptance](profile-feedback/ACCEPTANCE.md), [shared UI convention](../../docs/HMS-SPORT-UI.md); PR #90/#91. Visual: approved V1/V2a plus owner feedback, [synthetic feedback desktop](profile-feedback/desktop.png)/[mobile](profile-feedback/mobile.png). Actual player screenshots/UUID-level evidence stay private. Synthetic: fixtures retained, all 696 regressions pass. Real: limited PHM only. Owner: review pending, not production publication authorization. Production: not ready/released.

| ID | Description / intended behavior | Implementation status | Upstream dependencies / limits |
| --- | --- | --- | --- |
| D01 | About 6–10 actual PHM cases, verified owner identity, scorer, multiple teams, goalie, sparse and penalty/clean observations. | Eight protected subjects, 39 usable reports; one inconsistent report quarantined. | One verified public season; real multi-season/extensive careers and actual rookie status unverified. |
| D02 | Provenance, expected/available/usable/missing census, independent canonical and official-scope reconciliation. | 18 official team comparisons: 4 matching count/stat sets, 14 subsets, no unexplained differences. | Matching counts do not prove completeness; actual goalie participation/TOI/shot attribution and historical inventory missing. |
| D03 | Bounded resumable batches, same synthetic/real calculations, protected directory/management/Builder and private evidence. | Implemented; real subjects unpublished, DEMO labelled/retained. | Existing isolated Preview/private manifest; no production credentials, private records in Git or new service. |
| D04 | Current feedback: common W/D/L, typography/date rules, G+A click tiles, metric/tier badges, milestone order, record icons, Starty, PIM/Stars/alignment. | **Completed #91**, 696 tests/30 hosted checks; actual fonts/colors, real click, region/mobile checked. | Owner acceptance pending. Single partial-history notice retained intentionally. No other applications retrofitted. |
| D05 | Hosted performance/query plans/concurrent reads/cold observations/browser payload evidence. | Pilot: 800 warm reads + ten-reader burst, 1–2 SQL/zero HMS. Feedback: targeted smoke checks only. | Twenty independent hosted cold/DB-resume samples, physical-device/capacity/freshness gates still open (R05). |

## V2b — Hockey Analytics (approved package, implementation in isolated Preview)

Evidence record: [approved functional specification](v2b/CODEX-SPEC.md), [interactive reference](v2b/VISUAL-PROTOTYPE.html), [desktop](v2b/DESKTOP.png), [mobile](v2b/MOBILE.png), [original hashes](v2b/reference-hashes.json), [implementation acceptance](v2b/ACCEPTANCE.md). Latest [focused visual polish and approved DEMO Location evidence](v2b/polish/ACCEPTANCE.md). Related implementation: [PR #93](https://github.com/Wendaar/HMS-Insights/pull/93). Owner accepted V2b including the latest #93 feedback on 2026-12-02; production and real-source gates remain separate. Stacked on PR #92 → #91 → #90 → #89 → #88 → #87. H01 geographic mode remains blocked by missing verified venue coordinates/cities; no real schematic geography. No production readiness claim.

| ID | Description / intended behavior | Implementation status | Upstream dependencies / limits |
| --- | --- | --- | --- |
| H01 | My Hockey World: interactive geographic stadium map, arena markers labelled by games played and venue rankings. | Verified-coordinate DEMO preview and mapped/unmapped list; real geographic mode blocked. | Verified venue IDs/coordinates, identity dedup/coverage and permitted map assets; no invented geocoding/residence or new paid provider. |
| H02 | Venue GP/G/A/PT and team results, favourites by productivity/results, clickable venue details and game history. | Accepted in V2b isolated Preview. | Owned game–venue attribution, role metrics, defined samples/denominators; individual output separate from team results. |
| H03 | Arena Explorer foundation: stable venue history/count contract reusable by achievements. | Implemented canonical venue foundation; awards remain T04. | Verified visit/appearance basis and correction/deletion replay; marker alone grants no award. |
| H04 | Scoring DNA: hockey rink, historical origins, zone intensity/counts/percentages and EV/PPG/SHG filters. | Implemented with shared Game Report geometry; accepted in V2b Preview. | Actual HMS categories/orientation/coverage; normalize verified measured coordinates to a consistent attacking direction, keeping categorical zones distinct. No fake coordinates or shooting percentage from goals. |
| H05 | Goal Target Map: front-facing net, colored zone intensity, counts/shares, selectable zones and appropriate goalie view. | Implemented independent goal-net module; accepted in V2b Preview. | Actual HMS net zones; goalie attribution where permitted; conceded-goal distribution alone is not SV%. |
| H06 | Special Teams: PPG, SHG, EV and unknown scoring situations; visual breakdown, further verified metrics only. | Implemented event-based breakdown; accepted in V2b Preview. | Verified official/event basis and nonoverlapping counts; no invented PP assists, player opportunities/on-ice rates. |

## V2c.0 — Players Page & Navigation

Evidence: [functional/navigation contract and acceptance](v2c0/ACCEPTANCE.md), owner-supplied inline desktop layout and existing accepted Profile/Picker/HMS sports UI references. Based on latest accepted #93 branch. Implemented navigation increment; owner acceptance pending. No new analytics/database/migration, and no Trophy Room or collectible implementation.

| ID | Description / intended behavior | Implementation status | Upstream dependencies / limits |
| --- | --- | --- | --- |
| N01 | Persistent visitor player selection above a shared profile in desktop/mobile/iframe widgets; preserve scope and cancel stale work. | Implemented; isolated Preview acceptance pending. | Published identities, existing widget authority, bounded search/context metadata, no fixed/context regression. |
| N02 | Native Players / Hráči Site Builder page with named filters, directory/media policy, shared profile, permalink/history and configurable navigation/scope/modules. | Implemented opt-in page; existing portals stay disabled. | Existing portal save/preview/publish and organization scope; public players only. No second database or duplicated analytics. |

## V2c.1 — Hall of Glory & Achievement Engine

Approved [specification](v2c-achievements/CODEX-SPEC.md), [interactive prototype](v2c-achievements/VISUAL-PROTOTYPE.html), [desktop](v2c-achievements/DESKTOP.png), [mobile](v2c-achievements/MOBILE.png), [original hashes](v2c-achievements/reference-hashes.json) and [implementation/acceptance evidence](v2c-achievements/ACCEPTANCE.md). Dedicated Hall/tab/category views supersede an inline long Trophy Room block. Stacked on #94 → accepted #93; both are unmerged, and acceptance of V2c.0 is not inferred. T01–T05 are reviewable in [PR #95](https://github.com/Wendaar/HMS-Insights/pull/95), with 715 regression tests and 107 hosted checks. They have a shared prepared engine and explicit source gates; owner acceptance and production release remain pending.

Evidence record: outline [new request](workflow/REQUEST.md), original Trophy Room inventory/audit; dedicated spec/visual package pending. Related PR: none. Synthetic/real validation: none for integrated Trophy Room. Owner: direction only. Production: not ready. Existing counters/rules are reusable dependencies, not an awards ledger. This phase must investigate HMS Awards and integrate its verified organization/player/game award contracts when the dedicated functional and visual package is approved. No Awards integration is part of V2c.0.

| ID | Description / intended behavior | Implementation status | Upstream dependencies / limits |
| --- | --- | --- | --- |
| T01 | Player Insights/Příklepy history, Game Stars, hattricks and notable performances. | Prepared canonical game/season Insights and verified Game Stars; grouped indexed occurrences and evidence details. | Approved Insights adapter/rule versions, game/player/team award references and coverage. Insight ≠ official trophy. |
| T02 | Career/season achievements, official awards/medals and published All Stars selections. | Prepared clubs, published editorial adapter and verified individual-award adapter boundary/DEMO fixture. Real HMS/Closing assignment transport remains unavailable. | Approved Official Closing #82 contract when available; distinguish published editorial selection, provisional nomination and official award. |
| T03 | Milestone badges integrated into Trophy Room; locked/unlocked achievements. | Dedicated Hall, versioned collectible tiers including 60 GP, full ladder, reversible prepared grants and optional local unlock acknowledgement. | Versioned criteria/evidence/coverage, revocation after corrections; no static mock trophies. |
| T04 | Fair Play and Arena Explorer badges. | Qualified Fair Play/other streaks and gated physical-site Arena Explorer engine; venue UUID/map alone grants nothing. | Approved criteria, penalty/appearance/venue proof and source policy; H03 supplies venue foundation. |
| T05 | Featured achievement badges in profile header. | Opt-in shelf of up to four attained/source-aware shared badges in existing header; click to detail. | Approved header design, supported achievement contract and featured-selection rules; no unreviewed redesign. |

## V2c.2 — Collectible Player Cards and Social Studio

Evidence record: outline [new request](workflow/REQUEST.md) and original Card product; dedicated spec, collection designs/prototype/references pending. PR: none. Synthetic/real validation: none for collectible output. Owner: collection directions only, not finished designs. Production: not ready; preserve existing game-specific Player Card/API/modal.

| ID | Description / intended behavior | Implementation status | Upstream dependencies / limits |
| --- | --- | --- | --- |
| C01 | Original collections: HERO Classics, HERO Elite, Rookie Edition, Legacy Collection, All-Star Edition, Champion Edition, Milestone Edition. | All seven directions planned, none delivered. | Owner/ChatGPT collection design package; original HMS identity, never copied commercial card designs. |
| C02 | Create My Player Card from Profile; choose collection, player team/stat context and permitted photograph. | Planned shared-profile action/editor. | Versioned scoped DTO, explicit media permission/useful fallback; no public access to protected archive. |
| C03 | Front and optional back, role stats, team colors/logos/org branding, achievement/milestone graphics. | Planned reusable layouts. | Approved front/back designs; T contracts when featured; no fabricated attributes/awards. |
| C04 | High-quality PNG export, optional QR to profile, frozen source revision/as-of. | Planned rendering/export workflow. | Output quality, media licensing/grants and valid profile publication. QR never contains secrets or bypasses a hidden profile. |
| C05 | Reusable collectible templates and selected-context delivery in Social Media Studio. | Planned integration; existing Studio infrastructure is not completion. | Shared DTO/template version, credits/revocation policy and explicit publication/export actions. |

## V2d — Broadcast Player Spotlight

Evidence record: original Spotlight and [new outline](workflow/REQUEST.md); dedicated spec/templates/visuals pending. PR: none. Synthetic/real validation: none for Spotlight. Owner: direction only. Production: not ready; existing Broadcast/OBS channels unchanged.

| ID | Description / intended behavior | Implementation status | Upstream dependencies / limits |
| --- | --- | --- | --- |
| S01 | Explicit player selection, presentation graphics, career/season stats, Form, Records, milestones and supported achievements. | Planned scoped provider/renderer. | Shared Intelligence/policy contract, T evidence as needed; missing metrics omitted. |
| S02 | Selected collectible-style presentation templates. | Planned original Broadcast adaptations. | Approved Broadcast design; reuse C layouts where compatible. |
| S03 | Broadcast Studio PREVIEW/PROGRAM compatibility and prepare/show separation. | Planned controlled integration. | Existing director/channel contract; selection/preparation never publishes live implicitly. No needless polling/unauthorized PROGRAM writes. |

## Production Readiness — cross-phase release track

Evidence record: [architecture budgets/protocol](../../docs/PLAYER-UNIVERSE-ARCHITECTURE.md), [V1 release criteria](../../docs/PLAYER-UNIVERSE-V1.md), pilot/feedback acceptance. PRs #87–#91; #82 only migration/award dependency. Visual: preserve accepted packages, rollout is not redesign. Synthetic: correctness/load tests exist; real: bounded pilot evidence. Owner: no production release authorization. No production deployment/migration/merge performed. Each gate stays independently open until evidence covers production.

| ID | Required behavior | Implementation status | Upstream dependencies / limits |
| --- | --- | --- | --- |
| R01 | Controlled historical preparation and verified coverage per org/season/role. | Preview batches implemented; production inventory/rehearsal pending. | Secure owned expected/imported/usable inventory, dry runs/cursors/retries; no unbounded backfill or production credentials in Preview. |
| R02 | Incremental finished/update synchronization, durable freshness/retries. | Controlled import/drain exists; production cadence/monitoring pending. | Approved webhook/operational ownership and measured lag/backlog; no new polling/paid job by default. |
| R03 | Corrections/replay/authoritative deletion across summaries/logs/ranks/badges/exports. | Controlled paths/synthetic rehearsal exist; upstream delete semantics/operating proof incomplete. | Verified tombstone or authoritative bounded comparison, never errors/partial pages; downloaded exports cannot be recalled. |
| R04 | Publication/minors policy, portrait/gallery/export permissions and revocation. | Technical default-private/CAS/allowlists implemented; actual production policy/grants pending. | Org approval and per-surface media rights; recognition alone is not publication permission. |
| R05 | Query plans, persistent caches, payload/latency/capacity/cold/DB-resume/browser and drain freshness budgets. | Partial Preview evidence, not complete production-scale qualification. | Complete hosted samples, actual source costs and operating metrics; never historical HMS fanout on profile reads. |
| R06 | Real multi-org readiness without data/cache/policy fallback/leakage. | Isolation tested synthetically; broad actual PHM/EUCHL coverage not established. | Representative verified data/permissions per org and role, especially goalies. |
| R07 | Safe migration, dependency integration and rollback. | 010/011 Preview tested; Closing009 compatibility checked; production rehearsal/rollback review pending. | PR order/rebase, backup/staging rehearsal, schema/serving-version rollback and feature disabling. No production migration authorized. |
| R08 | Explicit production release approval with scope, environment, evidence and rollback owner. | Not granted; no phase production released. | Separate policy/technical sign-off and deployment authorization; Preview acceptance/mergeability is not approval. |

Inherited targets, not claims all pass: profile p95 ≤300ms/40KB/≤4 SQL; log/search ≤400ms/30KB/≤2 indexed reads; module ≤500ms/60KB; process/cache-hit target ≤1.5s, platform overhead separate; mobile LCP ≤2s under specified conditions, ≤150KB initial compressed JS/CSS excluding existing shared assets, max3 data requests/max2 concurrent; import→fresh-generation p95 target ≤60s with backlog reported. Preserve 200 warm reads/scenario, 20 isolated cold boots and ten-reader qualification conditions, distinguishing local/hosted/synthetic/real evidence. #91 smoke checks do not replace these.

## V3 — Advanced Player Intelligence

Evidence record: original identity/Impact/Commitment/indicator modules, [audit](../../docs/PLAYER-UNIVERSE-DATA-AUDIT.md) and [new request](workflow/REQUEST.md). Dedicated specs/designs/calibration pending. PR: none. Synthetic/real validation: none for these new features, except reusable observed-team/lineup inputs. Owner: direction only. Production: not ready. Missing upstream data is a blocker, never permanent removal.

| ID | Description / intended behavior | Implementation status | Upstream dependencies / limits |
| --- | --- | --- | --- |
| B01 | Expanded biography: age/age bands, height, weight, handedness. | Planned; biography access/schema blocked. | Documented fields/units/effective dates, allowed projection/minors policy; no unrestricted DOB. |
| B02 | Country and hometown. | Planned; source/permission pending. | No inferred nationality/location or private address exposure; approved bio only. |
| B03 | Subtle hometown map background. | Planned visual module. | Approved location granularity/map assets/coordinates/design/privacy; not V2b stadium map. |
| B04 | Verified current/former teams, roles/jerseys and dated identity stints. | Planned richer identity; current implementation says last recorded team. | Effective membership/current registration; snapshots do not prove current affiliation. |
| B05 | Photo Archive gallery and carousel, paging/credits/revocation. | Planned public-grant projection; protected archive/picker is not a public gallery. | Per-player/photo/org/surface grants, minors/license policy; no protected listings/recognition records exported. |
| B06 | Team Impact: results/goal differential with and without participation. | Planned; denominator blocked. | Membership/eligibility intervals, complete relevant schedules/lineups, comparable samples; descriptive, not causal. |
| B07 | Commitment: eligible-game attendance/share and participation/appearance streaks. | Planned; denominator blocked. | Verified membership/eligibility and complete lineups; no absence/character judgement from missing imports. |
| B08 | HERO Rating, distinct from descriptive Form and XP. | Planned/calibration gated; no published player rating formula/score. | Representative real-data validation, role/cohort calibration/explainability; existing team/Stars/nomination weights are not validated player ability. |
| B09 | HERO XP, distinct non-monetary progression. | Planned. | Approved versioned rules/event identities and correction/reversal behavior; no unreviewed attendance/health/missing-data punishment. |
| B10 | Role-specific player attributes and radar visualizations. | Planned analytic/visual contract. | Verified definitions/units/provenance, role calibration and owner-designed radar; no mock attribute ratings. |
| B11 | Age-cohort rankings and comparisons. | Planned; age/population/eligibility blocked. | Permitted verified age bands, comparable cohorts and minimum samples; no DOB leakage. |

## V4 — Advanced Hockey Experience

Evidence record: original extensions and [new request](workflow/REQUEST.md); dedicated specs/designs pending. PR: none. Synthetic/real validation: none for these new modules. Owner: direction only. Production: not ready. P06 already covers original Personal Records; V4 does not duplicate its delivered core.

| ID | Description / intended behavior | Implementation status | Upstream dependencies / limits |
| --- | --- | --- | --- |
| X01 | Player Compare in compatible selected roles/org/statistical contexts. | Planned. | Comparable coverage/units/populations and publication; no implicit worldwide/cross-org identity merge. |
| X02 | Hockey Chemistry and teammate statistics. | Planned. | Verified shared games/lineups and samples; co-lineup is not simultaneous ice time or friendship. |
| X03 | Most frequent assisting/scoring partners. | Planned, separately retained from generic Chemistry. | Event-attributed scorer/assist identities, stable team/context and completeness; no fabricated relationships. |
| X04 | Career Timeline. | Planned. | Dated sporting events/stints, provenance/coverage and correction handling; exclude private registration content. |
| X05 | Hockey Wrapped / personalized season recap. | Planned. | Owned season/year, reproducible frozen revision, approved recap design and coverage labels. |
| X06 | Shareable player achievements and season summaries. | Planned. | Achievement provenance, portrait/export permissions and explicit sharing; never embed access codes or bypass hidden profiles. |

## Original requirement reconciliation

All 19 original modules remain traceable. New phase names refine scheduling without dropping features.

| Original module | Retained records / change |
| --- | --- |
| 1 Identity | F03 + B01–B05; featured badges T05. Core now, richer bio/grants later. |
| 2 Context Selector | F02/F08/F09; every original named scope dimension retained. |
| 3 Career Overview | F04/F06/F11 and R01 coverage. |
| 4 Rankings | F05; age-cohort ranks/comparisons B11. |
| 5 Form & Development | P02/P03 delivered V2a. |
| 6 Team Impact | B06, membership denominator retained as blocker. |
| 7 Commitment | B07, neutral attendance/appearance requirements. |
| 8 Adaptive Milestones | P01; lifecycle T03 and featured header T05 later. |
| 9 Fair Play | P04; actual award lifecycle T04 later. |
| 10 Special Teams | H06 now V2b; no unsupported extra metrics. |
| 11 Stadium Map | H01–H03 now V2b instead of older V3b schedule; hometown background stays B03. |
| 12 Scoring DNA | H04 origins plus separate H05 target map; categorical vs measured geometry explicit. |
| 13 Opponent DNA | P05 delivered V2a. |
| 14 Achievements/Trophy Room | T01–T05 now V2c.1; official awards moved from older V3b but contract gate retained. |
| 15 Game Log | F07, including related verified reports/media. |
| 16 Photo Gallery | B05; recognition does not waive media permission. |
| 17 Collectible Player Cards | C01–C05 now V2c.2; all seven new collection directions retained. |
| 18 HERO Rating / XP / Form | B08/B09 and P02 remain distinct; attributes/radar B10. |
| 19 Compare/Chemistry/Timeline/Records/Wrapped | X01–X06; Personal Records advanced to P06, not lost. |

Original cross-cutting requirements remain A02/F01–F12/R01–R08: separate skater/goalie models, ownership/policy isolation, full hierarchy, incremental caches/lazy bounded payloads, correction-safe data, paginated logs/gallery, zero/unknown, server-only integration, no polling, shared Portal/Studio/Broadcast contracts, CS/EN/responsive/accessibility, fixed/context/search, full/compact, named picks, locks and save/preview/publish/iframe. Existing Game Center/Leaders/game-card/OBS/public contracts remain protected.

## GitHub handoff and maintenance

GitHub is the durable shared handoff for the ledger, preserved approved references, reviewed code, PR dependencies and sanitized acceptance evidence. An open branch is a reviewable proposal, not merged production truth. Incoming owner/ChatGPT packages name source branch/commit and phase/feature IDs. Codex checks current code/test evidence, records contradictions explicitly and never deletes an older requirement to hide a gap.

Every phase/change updates affected feature rows and evidence records in the same PR: behavior/scope, status, PR/commit, functional spec, visual package/hash, synthetic checks, actual-data support/limits, explicit owner acceptance (or pending), named blockers, production readiness and deployment environment. Record acceptance only after the owner states its scope. Keep superseded/rejected references traceable; do not overwrite originals. See [DESIGN-PRINCIPLES](DESIGN-PRINCIPLES.md).

Immediate handoff:

1. Owner reviews #90 real pilot and #91 feedback; record acceptance/remaining corrections without starting another feature phase.
2. V2b is accepted. Review V2c.0 navigation and the authorized V2c.1 Hall implementation; acceptance remains pending. V2c.2 cards/Social Studio and V2d Spotlight await dedicated approved packages.
3. Codex inspects them, maps reusable HMS zone/venue/situation evidence and unresolved fields, then implements only the approved bounded increment. Missing source parts stay blocked/nullable, not mock-filled.
4. No production release/migration/merge, live Broadcast action or paid infrastructure without separate authorization.

V2c.0 implementation is reviewable in [PR #94](https://github.com/Wendaar/HMS-Insights/pull/94), stacked on #93. V2c.0 retains all 69 original feature IDs and adds N01/N02 (71 total). Validation: 705 regression tests and 40 hosted checks; screenshots, isolation checks and limitations are recorded in [V2c.0 acceptance](v2c0/ACCEPTANCE.md). Original V2b reference artifacts remain unchanged. Production release and owner acceptance of V2c.0/V2c.1 are pending. V2c.1 retains all 71 IDs, including T01–T05 and navigation N01/N02.


## V2c.1 polish / readiness revision · 2026-12-03

Owner accepts the functional architecture but rejects the previous final artwork quality. [PR #96](https://github.com/Wendaar/HMS-Insights/pull/96), stacked on #95. Focused dark hover/focus fixes and replaceable temporary badge/Hall artwork are delivered for renewed visual acceptance; T01–T05 contracts and all71 feature IDs remain unchanged. [Revision delivery, screenshots and tests](v2c-achievements/polish-readiness/ACCEPTANCE.md), [integration/data/preparation/rollout plan](v2c-achievements/polish-readiness/PRODUCTION-PLAN.md), [capacity/cost gates](v2c-achievements/polish-readiness/CAPACITY.md). Real verified isolated PHM sample is408 persons/39 reports, not a league census; mixed fixtures are explicitly excluded. Production NO-GO until the named integration, schema, source/policy, workflow, capacity and authorization gates pass. V2c.0/revised Hall owner acceptance remains pending. No real publication, production action or next-phase work is authorized by this entry.


## Production strategy revision · 2026-12-03

[Integrated RC PR #97](https://github.com/Wendaar/HMS-Insights/pull/97) targets main and includes #87–#96 without merging them. The owner replaces the separate PHM Private Alpha proposal with a single integrated release candidate for the existing production ecosystem, server-enforced owner-only access and public Player Universe disabled. [Consolidated GO/NO-GO checkpoint](production-private/CHECKPOINT.md) and [validation](production-private/VALIDATION.md) supersede earlier rollout sequencing, not original feature requirements or preserved visual packages. All71 feature IDs remain. No new Alpha app/project/database workflow or paid service; existing embedded widgets and published configurations are protected. After explicit owner authorization on2026-12-03, #97 was merged and deployed to the existing production project in PHM owner-only mode;010–013 committed, five real profiles prepared, public PU remains disabled. See checkpoint execution evidence and the remaining standalone sign-in completion fix PR#98 (subsequently approved, merged and deployed). Cards/final achievement artwork/Spotlight remain deferred to real-data review.


## Real Data Feedback #01 · 2026-12-03

[Approved originals, implementation and acceptance](real-data-feedback-01/ACCEPTANCE.md) refine the real-data presentation on top of merged #97/#98. Opt-in semantic colors/icons, dark navigation, prepared cumulative/count/rate charts, adaptive opponents, verified physical venue registry/map, canonical zone bubbles and an eight-hour owner session preserve all existing 71 roadmap feature IDs. The existing centralized achievement artwork remains unchanged. This branch is delivered in the existing isolated protected Preview; no production promotion/migration/merge or next phase is included. V2c.2 Cards/Social Studio, final Hall/achievement art and V2d Spotlight remain deferred.


## PHM internal use · owner authorization 2026-12-03

The owner authorizes production Real Data Feedback #01 and expansion from five profiles to all eligible PHM canonical players, current season first. [Operational rollout](production-private/PHM-INTERNAL-ROLLOUT.md) retains owner-only access, bounded resumable preparation and the existing import/daily synchronization hooks. No new environment/service or public portal publication. The owner additionally approves a one-time cap of20,000 SQL operations,15 active minutes,250MB processed and$0.25, with stop-on-pressure. Final achievement artwork and badge collection, premium Hall background/polish, Collectible Player Cards, Social Studio card integration, Broadcast Player Spotlight and advanced Player Intelligence remain deferred. All original roadmap requirements remain.
