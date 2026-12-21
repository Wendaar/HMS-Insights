> Release update: owner manual Preview acceptance and production authorization supersede the historical NO-GO below. Remote Preview telemetry: 88 invocations, 0 5xx, 235/2048 MB peak/provisioned memory. See [release handoff](RELEASE.md); actual rollout results are recorded in PR #116.

# Preview acceptance follow-up — PR #116

Date: 2026-12-21. Status: **NO-GO for production; authenticated live application/CDN acceptance remains blocked by agent browser access, not by a missing user Vercel login.** The user supplied a screenshot confirming a signed-in regular Chrome Vercel project session. No further account login or protection change is requested by this report.

## Access evidence and limits

- Confirmed deployment `dpl_BNB36phCYv9nJznUBeU5BGhNCMcs`, source SHA `fd73d32f98e036a0082108ce4b7fa0cb925621a1`, branch `codex/image-reliability-v1`, project `prj_BlCu86WpDG3wOoF6BC3GGpMJccHw`, readyState READY. REST target is null for this Preview (CLI renders it as preview); the explicit SHA/ref were checked rather than treating null as production.
- Existing authenticated Vercel API access works for metadata. No existing automation-bypass key is available in the project response; no key was generated and no protection/security/environment setting was modified.
- The agent browser connector fails to start with Windows `CreateProcessWithLogonW failed: 1920`, including after its runtime reset. Consequently it cannot attach to the user's already signed-in Chrome. Separate test profiles were tried with manual sign-in only; their application probe still returned `Login – Vercel`. Those profiles are not the user's regular Chrome and no cookies/passwords from that browser were extracted or copied.
- Therefore actual successful image GET cache headers, real edge HIT/MISS/Age, Studio UI/PNG export on the corrected remote Preview and remote memory at test load remain **unverified**. The protected login 200 is not counted as an application success. There was no remote load test and no production write.

## Concrete V1 correction: buffered response budget

Review of representative large payloads exposed a platform compatibility risk: this handler buffers the complete image and calls `res.send`, while its previous bound allowed 8 MiB. Vercel documents a 4.5 MB response limit except for streaming responses. We do not have evidence that this existing buffered code qualifies for that streaming exception on the target deployment.

The conservative proxy guard is now **4 MiB** (4,194,304 bytes), enforced both on Content-Length and during streamed *input* consumption, leaving margin below the documented response limit. Oversized responses cancel upstream work and return the existing classified `too_large` / no-store failure, instead of attempting an over-budget buffered success. Error cooldown, cache identities, SSRF policy and concurrency stay unchanged. Local uploads and direct external client loads retain their independent 8 MiB client limit. No resize/transcode/storage/streaming architecture or V2 feature was introduced.

This changes the admitted proxy payload range: proxied images above 4 MiB are now rejected even in a local environment that previously accepted them. It is not claimed that every former >4.5 MB Preview response was empirically reproduced as failing; live access is blocked. Before GO, confirm intended behavior with representative actual source assets, including a deliberate oversized test fixture in authorized Preview. Required assets still block export with the existing error; optional media still falls back. If supporting 4–8 MiB *proxied* assets is essential, that requires an explicit tested streaming response change rather than silently relying on an exception.

Sources verified during this follow-up: [Vercel response limit](https://vercel.com/docs/functions/limitations#response-body-size), [memory configuration](https://vercel.com/docs/functions/configuring-functions/memory). Project metadata reports function memory type `standard`; current documentation maps Standard to 2 GB / 1 vCPU. The 8192 MB found in build-machine metadata is **build** memory, not function runtime memory. No setting was changed.

## Controlled memory test actually executed

Reproduce without credentials, network or production data:

```text
node scripts/check-image-memory.mjs <output.json>
```

The harness starts fresh Node workers at concurrency 4, 8 and 16, imports the actual shared `api/game-summary.js` bundle, then exercises the actual image handler with different source URL keys. Each source streams a valid, poorly compressible PNG fixture in independent copied 256 KiB chunks. It deliberately retains every response buffer until a batch completes. One fixture is reused as the simulated remote source content; this tests separate non-coalesced URL identities and independent output buffers, not a diversity of image subjects or formats. The method is conservative about retained response buffers and includes fixture allocation/compression in RSS high-water marks.

Final payload after the guard correction: **4,098,118 bytes**, PNG **1280×800**, just below 4 MiB. Three rounds at each concurrency. Peak memory is sampled during stream production and response delivery, with process high-water RSS also collected. Explicit GC is used only in the isolated worker to observe retained-state cleanup; it is not added to application code or production runtime.

| Concurrent distinct URLs | Worker peak RSS | After cleanup/GC RSS | Remaining active/pending |
| --- | --- | --- | --- |
| 4 | 157.1 MiB | 98.3 MiB | 0 / 0 |
| 8 | 183.6 MiB | 98.1 MiB | 0 / 0 |
| 16 | 249.3 MiB | 98.4 MiB | 0 / 0 |

[Raw final measurements](memory-safe-payload.json). Heap and retained array-buffer observations do not grow monotonically across the three rounds. The final one-record negative cache is expected for the deliberately unavailable URL; no successful payload is retained by the server cache. No OOM occurred.

At the maximum tested concurrency, the **local modeled** peak is roughly 12.2% of documented Standard 2048 MiB, a difference of about 1799 MiB. This is not a measured live Vercel headroom guarantee: Linux/runtime wrappers, actual concurrent non-image routes in game-summary, production traffic, allocator behavior and browser decoded bitmaps are not represented by that percentage. Cached input fixtures are test-only overhead; a complete production RSS assessment still needs authorized deployment observations.

Before the platform-budget correction, an exploratory test with 7,683,408-byte PNGs / 1920×1000 and the shared imports peaked at 348.1 MiB for 16 concurrent distinct URLs. That run demonstrates why memory alone is insufficient to validate delivery of a payload through a platform response limit. It does not establish that such payloads are currently supported in Preview.

## Failure isolation actually verified

In each final worker, 20 simultaneous callers share one deliberately stalled/unavailable URL while four different healthy URLs are loaded. All four healthy requests finish successfully **before** the unavailable request is released. The failed source is then released as 404: one upstream failure, 20 failed callers; active/pending return to zero and another healthy request succeeds. This verifies absence of head-of-line blocking from a single failed-key flight in the tested concurrency range. It does not promise service when 16 *different* sources all occupy the maximum active slots.

Boundary tests cover exactly 4 MiB success, declared >4 MiB cancellation, streamed >4 MiB cancellation, no-store error response, slot cleanup and successful unrelated work afterwards. These tests are in the normal Node suite.

## Regression and decision

- Full Node test suite: **805 passed**, zero failed/skipped.
- Actual local browser acceptance repeated after the guard correction: **10 downloaded PNG exports**, all five designs × two formats, expected dimensions/signatures; uploads, optional outage, required failure/recovery and refresh passed. No page errors. [Evidence](acceptance-browser.json).
- No change was required to legacy success TTL, pilot `policy=studio-v1`, refresh policy, tenant/publication logic, CORS/CSP, OBS clients or application polling. No V2–V4 work was done.

**NO-GO remains**, specifically because the agent cannot use the user's regular authenticated Chrome while its browser connector fails, and therefore has no live corrected Preview/CDN/remote-memory acceptance. Repeating the user's login is not the remedy. Resume through a functioning authorized browser connection, verify the newest PR head's actual edge policy/HIT behavior and exports, and record remote peak-memory evidence before changing this gate. No merge or production deployment was performed.
