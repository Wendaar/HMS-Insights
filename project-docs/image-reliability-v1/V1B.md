> Final review supersedes the original global 15-second success policy: legacy successful URLs retain their pre-V1 1h/1d TTL; only the separate policy=studio-v1 pilot uses 15s/15s. Production status: NO-GO until authenticated Preview acceptance. See [final review](FINAL-REVIEW.md).

# V1b — image proxy reliability

Implemented for review, not deployed. Depends on V1a; no client or Broadcast changes in this stage.

One normalized allowed source + request host shares one in-flight fetch per handler/instance. Joiners do not consume additional active slots. There are at most 16 upstream operations, including superseded refresh requests. A consumer disconnect never cancels another consumer's work; the independent 8 s upstream abort remains. Only bounded failure metadata is retained after completion (LRU maximum 128 records, lazy expiry). Successful image bytes are released after flight, not retained as a new cross-tenant positive cache. No credentials or private source support were added.

404/410 cooldown: 60 s; 403: 15 s; network/invalid raster/oversize/5xx: 15 s unless a valid upstream Retry-After specifies 1–300 s; 429 defaults 30 s. Busy is 503 + 1 s Retry-After and does not poison an asset. Cached error Retry-After counts down rather than resetting its deadline. New source URLs bypass old keys naturally. Existing explicit `refresh=1` bypasses an asset failure and starts fresh work rather than joining an older normal fetch; refresh callers share fresh in-flight work. 429 is never bypassed during Retry-After. A superseded old request cannot overwrite the refreshed cache state. There is no automatic upstream retry, global host breaker, timer or polling.

Success HTTP caching is shortened from 1 h browser / 1 day CDN to **15 s browser / 15 s CDN** for unversioned public bytes; explicit refresh and all failures remain no-store. This is intentionally not V2 immutable/versioned caching and reduces, rather than extends, staleness. Already cached old CDN/browser entries cannot be purged by a code change; explicit refresh uses its existing bypass URL. No purge was performed. Shorter TTL can increase successful invocations outside the Studio pilot; compare the captured baseline before any promotion. Per-instance single-flight does not promise global deduplication between Vercel workers or domains.

The host key is only a bounded partition, never organization identity or authorization. The pre-existing public bridge accepts only allowlisted public sporting/Flickr URLs and forwards no credentials. It stores no successful bytes across requests, no policy/private results and no fallback photo. Opaque diagnostic fingerprints include the host; logs do not include it or raw source URLs. Full organization/entity/publication-aware cache keys require the V2 contract and are not introduced here.

Metrics: `requested`, `upstream_fetch`, `coalesced`, `cooldown`, `upstream_success`, `success`, `failure`; summary `bytes` counts upstream success bytes once, while per-response `responseBytes` is separate. `cacheState()` exposes only aggregate active/pending/cooldown counts for tests; it is not an HTTP endpoint. Summaries distinguish source work from downstream attempts; lower 5xx alone is not evidence of lower traffic.

## Validation

`test/studio-image-reliability.test.js`: 20 identical concurrent requests, independent source/domain keys, expiry/recovery for all status classes, decreasing Retry-After, refresh bypass/429 protection, superseded-request race, 16-operation saturation/recovery, bounded LRU, streamed overflow cancellation, actual timeout cleanup and independent waiter cancellation. Existing V1a and security/refresh tests also run before the V1b commit.

Known limits: state is instance-local and disappears on cold start; short positive HTTP caches remain unversioned; manual refresh bypass is request-local, not distributed invalidation. Immediate external same-URL upload notification, photo metadata changes/removal and long-term cache policy remain V2.
