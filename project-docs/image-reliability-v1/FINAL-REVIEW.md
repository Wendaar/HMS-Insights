> Release update: owner manual Preview acceptance and production authorization supersede the historical NO-GO below. Remote Preview telemetry: 88 invocations, 0 5xx, 235/2048 MB peak/provisioned memory. See [release handoff](RELEASE.md); actual rollout results are recorded in PR #116.

# PR #116 — final V1 review

Review date: 2026-12-21. Original head reviewed: `ee468d7e6231711ea892be3a3f1d68847a1a0afb`. Follow-up review corrections are in the same PR, not merged or promoted to production. **Production recommendation: NO-GO pending authenticated Preview acceptance of the corrected head.** This is a deployment gate, not a claim that the local tests failed. V2–V4 remain out of scope.

## Findings and corrections

### R1 — high: global success TTL regression (fixed)

The original PR changed every successful proxy response from browser 3600 s / CDN 86400 s to 15/15 s. Most consumers are not on the new loader: All-Stars still uses its own Promise map, Team Compare/Game Day use the original loadImage, and list thumbnails use img directly. Therefore the cost risk was real, independent of failure suppression. At a theoretical continuously active single cache key, 86400/15 = 5760 expiry opportunities replace one daily expiry; this is **not** a prediction of invocation growth (real requests, browser caches, domains, regional edges and traffic cadence govern it).

Correction: preserve the pre-V1 success policy for existing URLs. The opt-in main Studio loader uses `policy=studio-v1`, creating a distinct browser/CDN URL identity with 15 s success TTL. This parameter is a fixed policy selector, not asset versioning or tenant authorization. An unknown policy never grants additional access; source validation still runs first. No new long-lived policy was introduced and existing legacy TTL was not extended. No routing/configuration changes, new service, storage or invalidation were added.

| Response path | Browser / shared HTTP policy | In-process/application state |
| --- | --- | --- |
| Existing consumers, no policy selector | Existing `public, max-age=3600, s-maxage=86400` retained | Server successful bytes retained only during flight |
| Pilot `policy=studio-v1` | `public, max-age=15, s-maxage=15` | Browser public Blob TTL <=15 s, respects smaller max-age and visible Age |
| Explicit `refresh=1`, either path | `no-store`; upstream cache:no-store/no-cache | Bypasses positive/negative state except active 429 Retry-After |
| Error, validation or busy | `no-store`; bounded Retry-After for retryable results | Missing 60 s, transient/forbidden 15 s, rate limit bounded 1–300 s; busy not cached |

Success policy is now independent from failure reliability. Neither globally disabling success caching nor forcing every client to use 15 s is recommended as an interim solution. Longer immutable caching, new version identifiers, ETag storage, SWR and distributed purge are not part of this fix.

Vercel may consume s-maxage rather than forward it to the browser. Inspect actual edge cache result/Age across repeated same-URL requests; merely seeing a header in a unit test is not a measured CDN HIT. [Vercel header semantics](https://vercel.com/docs/caching/cache-control-headers) were consulted during review.

### R2 — medium: source failures versus response failures (fixed)

Coalesced waiters can yield 20 failed responses for one failed S3 read. Added `upstream_failure` as a separate source-work counter. A test asserts one source failure versus 20 downstream failures. Logs still have the same redaction and <=8 failure samples + one lazy summary per minute budget; no additional polling/telemetry infrastructure.

### R3 — release blocker: READY is not functional Preview verification (unresolved)

The existing PR Preview `hms-insights-qwd28k4yf-wendaar.vercel.app` was addressed through the existing authenticated Vercel CLI. `/image-loader.js` returned 302 to `vercel.com/sso-api`, then 307, then HTTP 200 with title **Login – Vercel**. Thus a successful Vercel build/READY or final 200 is not evidence that the branch application or its image API was exercised. Protection was not disabled or bypassed using guessed secrets. No login page is presented as an application screenshot.

The updated branch must also pass authenticated Preview checks before production. Existing approved account/session or the platform's authorized Preview access is needed; no new secret should be pasted into source, chat or documentation. Until this evidence is available: **NO-GO**. A follow-up Git-generated Preview may be created by pushing review fixes, but no production deploy command or merge is performed.

## Freshness: what V1 actually guarantees

| Scenario | V1 result | Remaining limitation |
| --- | --- | --- |
| New photo URL | Different proxy/loader key loads on demand immediately | Consumer must first receive the new URL; stale player metadata is outside V1 |
| Changed bytes, same URL | Pilot can retain bytes up to its short lifetime; existing refresh explicitly fetches fresh bytes | Legacy existing 1h/day policy remains. No automatic external-upload notification; V2 contract needed |
| Missing image replaced at same URL | Normal reads retry after cooldown; explicit refresh bypasses missing/transient state immediately | An active 429 is respected. Without a refresh/event, recovery waits up to cooldown |
| Manual Refresh Data | Preserves selected available output template, refreshes game metadata and requests selected images with refresh/no-store | It is not a global purge, does not clear other browsers/domains, and retains existing metadata-service throttling |
| Old request races refresh | Fresh flight is separate; old completion cannot overwrite newer in-memory state; stale UI renders are guarded by existing request/render IDs | Old request can still return old bytes to its original caller; old HTTP response/cache entries are not globally withdrawn. V2 versioning required for a stronger guarantee |
| New local override upload | Changed data URL loads immediately; current user asset remains required | Upload is local/editor scope, not an HMS upload or ecosystem synchronization |
| Deletion/revocation | No new ability to fetch private storage; publication/access checks are not relaxed | Legacy public caching cannot promise instant recall; version/policy-aware revocation is V2 |

Dedicated new test verifies different-URL freshness, same-URL retained bytes, manual refresh and expiry. Existing tests cover missing-to-success, refresh races, rate-limit protection and independent consumers. No claim is made that V1 solves photo metadata synchronization or instant propagation of every same-URL external upload.

## Compatibility, security and memory

- Server allowlist, HTTPS, no source credentials/ports/query/hash/redirects, raster sniffing, streamed 8 MiB limit and 8 s timeout remain. Client remains CORS-bound for external overrides and omits credentials; proxy calls stay same-origin. Tests verify hostile URL rejection before fetch and do not forward HMS tokens.
- No tenant auth/publication logic changed. The proxy was already a public allowlisted-byte bridge, not an org-authorized media gateway. No successful server bytes persist between flights; negative metadata is bounded/host-partitioned. Browser keys include origin and org scope (PHM/EUCHL/BNHLH/YHG tests). These are partitions, not ownership proofs. Claiming full private cross-tenant authorization for this endpoint would be incorrect; V2 must not extend it to private assets without an authoritative policy.
- Ordinary Broadcast/OBS sporting images in `public/broadcast/match-layers.js` are direct source img URLs; they do not automatically start using the new loader. Persistent V2 iframe/signature behavior is untouched. Proxy consumers retain their legacy success TTL after R1. All-Stars' existing explicit portrait refresh/no-store and own map are not migrated. All-Stars' permanent-null/lifecycle limitations remain outside this pilot.
- Read-only production checks on **both** `app.phmcup.cz` and `public.heromanagementsystem.com` returned 200 for `/studio/graphics.js`, `/widgets/insights/phm`, `/broadcast/index.html`; their page/module policies were respectively `public, must-revalidate, max-age=0`, `no-store`, `no-cache`. This is a routing/static availability check of current production, **not** proof that corrected PR code ran there, a full live OBS test, or a full tenant publication audit. [Evidence](review-production-smoke.json).
- Local real-browser acceptance after corrections: 10 downloaded PNGs, all five styles and both formats, period/HATTRICK output, optional missing portrait, required asset failure/recovery, player/background/partner uploads and refresh, no page errors. 100 repeated reads caused one HTTP fetch. [Evidence](review-browser.json). Synthetic fixtures, no production writes.
- Server: <=16 upstream operations, <=128 retained failure records, no retained positive byte LRU. The 8 MiB bound is **per image**, not total RSS: chunks, copies and concatenation can coexist, so 16 near-limit images imply hundreds of MiB plus application/runtime overhead. No production peak-memory/load test was done.
- Browser: <=64 retained records, 24 MiB Blob/key accounting budget, <=16 downloads, <=40M pixels per decoded bitmap; each consumer owns and closes its bitmap. The 24 MiB budget excludes transient buffers and caller-owned decoded pixels (one 40M-pixel raster can be about 160 MB). Required-asset failure settles siblings and closes successes; oversized/aborted transport releases readers/slots. These are bounded-resource/lifecycle tests, not a whole-browser memory guarantee. No timers added. Existing actual memory headroom must be checked before release at representative maximum resolution.

## Baseline quality and cost interpretation

The preserved snapshot queries and returned timeRange both specify **2026-12-14T00:00:00Z to 2026-12-21T00:00:00Z**, seven complete UTC days. Capture precedes the PR Preview. Summaries reconcile to 625 invocations (508 HTTP 200 +117 HTTP 502), 674 edge requests, 49 HIT/625 MISS, 14,009,730 bytes actual Fast Data Transfer and 30,608,560 bytes function-origin transfer. These two transfer metrics must not be interchanged. No sampling expansion is inferred.

This is a low-volume available baseline, not proven representative of every application/tenant/event: only 12 invocations on the HERO public domain and 12 on the Vercel hostname; 601 on PHM. The known single-client December incident accounts for 103 of 117 weekly 502s (88%). The saved totals have no per-day buckets, export/OBS usage denominator, source request counter or browser cache visibility. HIT ratio alone cannot forecast savings. Do not equate 117 fewer 5xx to 117 fewer upstream reads or reduced billing.

R1 prevents an intentional TTL reduction on legacy URLs, so that regression mechanism is removed. Pilot policy creates new keys and initial cold misses; successful Studio reads can still cost more after idle gaps than under the old day-long cache. Single-flight mainly saves overlapping upstream requests, not already received function invocations. Browser Blob reuse suppresses additional pilot HTTP requests during its short lifetime. An edge hit still transfers edge→client bytes; memory/browser reuse can suppress that transfer. No measured production savings claim is justified before matched postrelease data.

## Postrelease comparison procedure (not executed)

1. Before an independently approved release, retain this snapshot and capture an adjacent full 7-day window if current traffic has changed. Record exact deployment SHA/time, origins and scheduled match/broadcast/export activity; exclude the transition window and cache warm-up from steady-state comparison. Never overwrite baseline files.
2. Repeat `scripts/image-reliability-baseline.mjs <existing-cli> <since> <until> <new-output>` for matched weekdays/events/UTC duration. Check actual returned timeRange, query, retention, truncation and unavailable markers. Separate domains, status, CDN cacheResult, function invocations, FDT and function-origin bytes. Do not average grouped p95s.
3. Use current Vercel metrics with daily/hourly buckets for incident versus nonincident periods and requestPath `/api/studio-image` (not aggregate game-summary). Query parameters are not a reliable historical app dimension, so annotate pilot activity rather than invent a tenant split. Preserve aggregate query JSON and the whole response. Compare both total counts and per-100-controlled-exports / per-hour-OBS counts from a recorded, fixed workflow.
4. Repeat a fixed controlled matrix before/after: 100 renders of the same fixtures, 20 simultaneous same-key loads, 15 minutes of the same OBS channel/layers, cold/warm states, optional 404/403/429/5xx/timeouts, then replacement with new URL and same-URL explicit refresh. Fault-inject only in local/authorized test fixtures, never break a production photo. Record optional-image availability and export success alongside HTTP codes.
5. In existing logs aggregate `upstream_fetch`, `upstream_success`, `upstream_failure`, `coalesced`, `cooldown`, success bytes and downstream failures independently. Lazy instance summaries are lossy across cold starts/idle endings: they provide observed counts/ratios, not an exact historical S3 bill. There is no pre-V1 exact source counter; exact baseline comparison is available only in the controlled fixture workflow unless existing storage access logs independently provide it. Add no paid drains or new polling. Respect redaction and fixed log budgets.
6. Require no new successful-traffic invocation/FDT regression per equivalent workflow, bounded source work during errors, no cross-scope data substitutions, successful exports, and explicit-refresh recovery. Compare absolute upstream errors/failures, not only new HTTP status classes. For an unexpected increase, hold promotion/rollout and diagnose pilot versus legacy behavior; do not solve it by adding unverified immutable TTL.

## Validation and release decision

Corrected review head: full Node suite **804 passed, 0 failed/skipped**; syntax/diff checks passed; real-browser 10-PNG acceptance repeated after the policy change. Added policy-separation and explicit freshness tests plus source-failure count assertions. Per-stage 801-test historical acceptance remains recorded in earlier stage docs; this review supersedes their global-15-second description.

**NO-GO for production now:** authenticated functional Preview/CDN verification of the corrected head is not available in this session. Before GO, verify that the Preview module contains the policy selector, real successful legacy/pilot image GETs have the intended *different* edge identities and TTLs, repeated requests show actual HIT/MISS/Age, refresh/error responses are no-store, and Studio export + OBS/embed smoke works through authorized Preview access. Confirm representative memory headroom. R1 is fixed locally and tested, but a build status or SSO login 200 cannot close this gate. No V2–V4 work, merge or production deployment was performed.

Latest follow-up: [Preview access, platform response budget correction and controlled memory acceptance](PREVIEW-ACCEPTANCE.md). Proxy buffered payload limit is now 4 MiB; independent local/client limits remain 8 MiB. Full suite: 805 passed. Runtime memory and actual authenticated Preview CDN/UI verification remain distinct; signed-in user Chrome is confirmed, but the agent connector fails with Windows 1920. Production recommendation remains NO-GO.
