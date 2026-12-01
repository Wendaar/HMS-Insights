# Player Universe V1 — implementation and validation

Implemented in the V1 feature branch, **not deployed to production**. Dependency: [PR #87](https://github.com/Wendaar/HMS-Insights/pull/87), still unmerged when V1 work started. The V1 PR is stacked on its documentation branch. The accepted [product](PLAYER-UNIVERSE.md), [data audit](PLAYER-UNIVERSE-DATA-AUDIT.md), [architecture](PLAYER-UNIVERSE-ARCHITECTURE.md) and [acceptance baseline](PLAYER-UNIVERSE-V1.md) remain the specification; this document records actual behavior and deliberate limits.

Hosted acceptance follow-up: see [Preview access, samples, testing and rollout prerequisites](PLAYER-UNIVERSE-PREVIEW.md). Migration 010 reserves 009 for Official Closing PR #82; both application orders are tested. Acceptance also fixes database calendar-date parsing during aggregation by selecting SQL dates as text, so local-midnight driver parsing cannot shift observed dates across time zones. The follow-up full suite passes 678 tests; the original V1 results below remain historical local measurements.

## V1a foundation

The existing canonical `games`, player/goalie/team statistics and importer remain the source of truth. Migration [010](../db/migrations/010_player_intelligence.sql) adds derived per-game contributions, organization/player generations, persistent aggregate projections, owned official ranking snapshots with indexed per-player records and environment-scoped publication records. PostgreSQL deferred triggers read the final transactional game/child snapshot, including writes through the existing importer. Direct child corrections, roster corrections, date/team/scope changes and cascading game deletion invalidate old and new player contributions transactionally.

An immutable game-owner ledger rejects tenant reassignment through delete/reinsert. Operator-verified deletion creates a tombstone; a later stale import cannot resurrect it. No missing API page or HTTP error is interpreted as a deletion. Automatic HMS deletion/cancellation delivery is not claimed: no verified upstream deletion schema was available. The authenticated explicit `remove-game` action is the supported V1 path for a confirmed removal from canonical storage. It removes the canonical game and cascading child rows, not just its profile statistics; use only after organization verification.

`aggregatePlayerFacts` builds a bounded cube from affected players' contributions, not from HMS requests. Context buckets are mutually exclusive competition/season/group/phase/team/role partitions. Profile totals filter and sum those partitions without adding official totals. Generational compare-and-swap prevents an obsolete worker publishing a stale aggregate. Failed rebuilds retain a one-minute retry delay and sanitized per-player failure result, so one oversized history does not starve other profiles. A changed contribution resets that retry delay. Pending work is the persistent `generation != cached_generation` predicate, so a failed/crashed post-commit drain is resumable. No volatile-only queue or external worker service is introduced.

Existing `processFinishedGame` attempts a bounded post-commit drain (max 50 players). A drain failure does not roll back a successful canonical import; dirty data is unavailable until retried rather than served with removed/corrected contributions. The manager's preparation workflow and protected `drain` endpoint resume work. Source refresh/backlog latency depends on the existing import process and drain execution; no unconfigured continuous job or guaranteed production 60-second convergence is claimed.

## V1b public profile and widgets

- Standalone: `/players/<org>/<playerId>`; CS/EN with `?lang=cs|en`.
- Management: `/control/apps/player-profiles?org=<slug>`, also linked from Control Center and the widget editor.
- Widget: `player-profile` in the existing Universal Widgets picker; standalone `/widgets/player-profile/<org>` and generated iframe include the saved `widgetInstanceId` and selected player.
- Default scope: recorded organization career. Named competition/season/group/phase/team and role selectors; the seasonal preset can inherit page/site context. Fixed, dynamic page-player context and visitor-search modes are supported. No implicit first-player selection.
- Identity, role-specific totals, historical breakdown, official scope rankings and cursor-paginated game log share one renderer. Full/compact presentation, visible module order, team color/logo, large permitted portrait and initials fallback. Missing bio fields are omitted. No rating, achievements, heatmaps, gallery, attendance or collectible controls are shown.
- Builder draft/save/protected preview/publish, independent instance layout/order, revision conflicts and environment isolation use the existing portal store. Publishing a portal **does not publish its players**. A private profile stays unavailable in public output even when its widget is published.

Profile publication is a separate authorized operation: new identities are private; the manager requires explicit confirmation of the sporting-profile/minors publication review. Public use of the HMS portrait has a separate opt-in. Hiding or changing that permission updates the publication revision; every profile/log/search/context/ranking request rechecks policy, including warm cache paths. Private archive photos and recognition data are never consulted by V1.

Configured non-null widget scopes are server-enforced locks loaded from the saved published instance (or authenticated draft), not trusted URL flags. Fixed-player selection cannot be replaced by query parameters. Named visitor choices can only narrow the permitted scope. Standalone profile availability is independent of unrelated portal publication; removing the widget binding navigates to a different, separately public profile view and does not grant visibility to private players.

## API contract as implemented

`/api/players` dispatches through the existing `api/game-summary.js?view=players` function. No new serverless deployment is added. `/api/widgets?action=player-profile` delegates to the same provider. Existing `/api/player-card`, Game Center modals, Leaders and OBS contracts remain intact.

| GET action | Behavior |
| --- | --- |
| `profile` | `schemaVersion:1`, `modelVersion:player-intelligence-v1`; allowlisted identity, scope/role, overview, coverage, freshness, initial contexts/breakdown and module manifest |
| `search` | Minimum two characters, org/scope-filtered names; 20 by default/max 50, bounded offset <=1000, `nextOffset`. Public results exclude private/deleted players; protected preview may list unpublished names |
| `contexts` | Owned observed contexts, pages of 50; no registration completeness claim |
| `breakdown` | Filtered historical cube buckets, pages of 10 |
| `games` | First 20/max 50; signed cursor binds org/player/scope/role/generation/publication revision; corrections/revocation invalidate old cursors; stable date/time/game ordering |
| `rankings` | Official seasonal/group/phase and within-team comparisons, source/as-of/population/qualification. Career ranks unavailable |

Profile's initial response includes at most 25 contexts and 10 breakdown rows. Load-more controls request further pages; it never includes raw game history/events or photo archive listings. Each metric carries known/partial/unavailable state and basis. Missing is `null`, genuine recorded zero is `0`. Coverage includes observed/usable/excluded counts, `expected:null`, `unknown:true`, `complete:false`: a finished-game import is not proof of complete career coverage. "Usable" refers to available per-game offensive/goalie count fields, not complete goalie shot attribution.

Protected POST actions: `bootstrap` (five existing canonical games/page, cursor continuation), `drain` (five dirty players), `publish`/`hide` (publication CAS), `refresh-rankings` (owned context), `remove-game` (explicit verified-deletion confirmation, then bounded aggregation). Existing organization portal/tools secret fallback rules are reused; secret stays in Authorization headers/in-memory editor state. Mutations validate origin, body bounds and organization. No new secret is required. Twelve concurrent requests per organization /24 per process are allowed; excess gets 429/Retry-After. These are process-local load bounds, not a distributed quota.

Malformed scope/method =>400/405, unknown/private subject =>404, changed cursor/publication revision =>409, dirty/unavailable storage =>503. V1 public responses use `no-store`; no shared CDN policy cache. Unimplemented future actions are rejected instead of returning placeholder data.

## Statistics and official ranking refresh

Recorded skater G/A/P and PIM require relevant collection provenance. Older default-zero rows without provenance become unavailable counts. P is G+A. Goalie lineup observations, attributed saves/GA and verified starts are distinct; true appearances/TOI/shots-faced completeness are not available from this source, so career SV%, GAA and verified appearances stay null. Zero shots never produces 0%/100%. Exact official goalie stint rates can be ranked without pooling across transfers. Save-percentage ranks additionally require positive known `Svs+GA` and agreement with the official rounded ratio; zero/unknown shots or inconsistent rates suppress that metric. Existing legacy widgets keep their original contract.

Official ranking snapshots reuse `readOfficialStatistics`, `officialPlayers`, `pointRanks` and `rankLeaders`. Points aggregate a person's nonoverlapping team stints inside that one official scope; Stars and goalie rates retain player/team records and existing tie semantics. Within-team populations are precomputed from the same table, not fetched per player. Unknown/partial team membership or malformed/offensive-incomplete populations cannot publish a misleading ranking.

Initialize an official scope using **Nastavení oficiálního pořadí / Official ranking settings** in management: choose its named season/group/phase and refresh. The owned context proof and permitted team IDs persist server-side. Subsequent lazy ranking reads coalesce an expired/invalidated snapshot refresh through one existing official table transport, at most four concurrent scope refreshes. They do not crawl seasons, game histories or private APIs. If membership changed beyond the verified directory, re-prepare the scope in management rather than silently dropping peers. A warm ranking snapshot, profile or log performs zero upstream reads. A cold/expired ranking refresh has upstream latency (5 s transport timeout), separately from warm endpoint budgets. The table source may itself lag corrections; its observation time is not a claim of source publication time.

Ranking snapshots require an organization-generation match; both import invalidation and a race during refresh prevent serving obsolete snapshots. Stored context proof is not returned publicly. Existing source transport's 60 s coalescing/cache remains unchanged for legacy consumers.

## Local preparation and operational limits

1. Install the lockfile with `pnpm install --frozen-lockfile`.
2. Rehearse existing migrations and 010 on a **disposable preview database**, never an inherited production URL. Public readers do not execute migrations. The provided local preview uses PGlite and ignores inherited HMS/DB credentials entirely; unknown APIs/dynamic routes are blocked.
3. Use `/control/apps/player-profiles`, enter that organization's existing access code, and choose **Prepare imported history**. This only projects existing imported sporting records: five games/page, at most 20 pages per click, resumable continuation. A longer backlog may need another drain/preparation click. It does not import history from HMS.
4. Search the player by name, inspect protected preview, review publication/minors and portrait permissions, then publish. Add/configure the widget in Site Builder, save, preview and explicitly publish the portal draft. Existing sites/configurations do not change automatically.
5. To populate missing underlying games, use the existing bounded authorized historical import separately. No public page runs that import. To deploy later, verify Neon query plans/cold latency, source inventory, policy and the approved environment; production merge/deployment remains a separate decision.

Bounds: 20,000 facts/player per rebuild, 1,000 context buckets/player, 5 bootstrap games/page, 50 post-import dirty players/drain. Exceeding a history bound fails explicitly; it never truncates a career and reports it complete. Legacy Supabase/custom injected persistence does not gain PostgreSQL triggers unless separately migrated; V1 targets the existing PostgreSQL path.

Publication namespaces `players` versus `players-preview` are separate even if an operator misconfigures a shared DB; facts/canonical storage are not a preview-write safety boundary. Do not run canonical bootstrap/import/deletion against production from preview. PGlite preview is the verified isolated test environment; no hosted preview DB or production schema was changed by this task.

Rollback: disable the new profile widget/routes/manager and post-import drain in a separately reviewed release, retain additive derived records for diagnosis, preserve canonical games and legacy contracts. Do not restore an older whole database or remove verified deletion tombstones without source review. No automatic upstream tombstone restore exists.

## Validation and evidence

V1a's targeted PostgreSQL tests and full regression suite passed before V1b began. The final full suite passed **674/674** tests. The final targeted tests cover actual SQL migration/triggers, importer replay, concurrent same-game replacement, correction/deletion, tenant ownership, stale-worker CAS, rollback, private/public policy, preview namespace isolation, signed cursor paging, official transfers/ties/rates, incomplete history, payload bounds and in-flight limits. The SQL test dependency PGlite is development-only; no production database library was replaced.

```text
node --test test/player-intelligence.test.js test/player-profile.test.js
node --test
node scripts/player-universe-browser.mjs <absolute-path-to-playwright/index.mjs>
node scripts/player-universe-performance.mjs
node scripts/preview-player-universe.mjs --serve
```

Browser QA uses Edge, in-memory publication configuration and disposable PostgreSQL state. It covers fixed widget, named selectors, transfer/log pagination, goalie/sparse/portrait fallback, foreign/private organization, CS/EN,360/390 px mobile and desktop, builder save/protected-preview/publish, explicit player approval and revocation. No live Broadcast channel or production application was controlled.

Read-only evidence on 2026-12-01: two existing public PHM reports returned 23 skaters and 2 goalies each; portraits existed for 23 and 21 skaters respectively. Both published PHM/EUCHL portal catalogs returned one season. These samples do **not** establish complete career, all-season or EUCHL player coverage. Public report projection was used only in the isolated preview, clearly as a two-game history. Private DB counts, a complete source inventory and upstream biography/membership/TOI fields remain unverified; profiles therefore never claim full career completeness.

Local performance (200 profile reads and 200 log reads per scenario, concurrency 10): profile p95 approximately 3–5 ms and log p95 approximately 10–11 ms for 1/100/1,000-game histories. Each profile used one SQL read, each log two, with zero upstream reads. A 1,000-game affected-player rebuild took approximately 20 ms. Twenty separate Node processes restored a persistent cache and served a profile; full process p95 approximately 1.05 s. These are PGlite/Windows results, not Neon/Vercel production measurements. A seeded 1,000-context DTO remained under 40 KB; profile JS+CSS gzip is approximately 10 KB excluding shared assets/fonts.

Mobile browser LCP sample: approximately 0.6 s with warm browser assets, 4 Mbps down/1 Mbps up/80 ms RTT and no CPU throttling. This is a local QA sample, not a cold-device performance guarantee. The 20,000-row official population test prepared its shared indexed snapshot in 2.42 s; 200 warm ranking reads at concurrency 10 had p95 9 ms, two SQL reads each, and zero upstream reads (one initial table read).

First career view makes two data requests (summary and log), no automatic polling. Real hosted p95/cold DB/LCP, EXPLAIN plans at organization scale, upstream freshness and complete source census remain pre-production rollout checks.

Desktop and mobile screenshots below use the same local two-public-game PHM projection, not a production profile publication:

![Desktop Player Profile](../project-docs/player-universe-v1/desktop.png)

![Mobile Player Profile](../project-docs/player-universe-v1/mobile.png)

PGlite uses a single connection: real multi-connection Neon contention and hosting cold starts remain preview-host checks.

No merge, production deployment, privileged HMS write, production migration or later roadmap feature is included.
