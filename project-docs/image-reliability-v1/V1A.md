# V1a — diagnostics and error classification

Implemented for review, not deployed. Base: `6a04f2b632aa64d5fc2fadc0f6894cf6f55a9da7`. V1a–V1c approved by the owner on 2026-12-21; V2–V4 remain proposals in the [V0 audit](../HMS-IMAGE-INFRASTRUCTURE-AUDIT-V0.md).

`studio-image-handler` now separates input validation from fetch/stream errors. Invalid source → 400; upstream 404/410 → 404/missing; 403 → 403/forbidden (not deleted); 429 → 429/rate_limited; upstream failures/redirects/invalid raster/oversize → 502 with distinct internal reasons; network TypeError → 502/network; timeout → 504; capacity → 503/busy. Existing `error` text remains, with additive `code` and bounded `retryAfter`. Error responses stay no-store and never become a photograph/fallback 200. No upstream retries.

Retry-After accepts integer delta seconds and HTTP dates, rounds upwards, bounds 1–300 s, and uses conservative defaults for malformed/missing values. Missing asset default 60 s; forbidden/transient 15 s; rate limit 30 s; busy 1 s. The actual cooldown is V1b, not V1a. Successful HTTP cache policy is unchanged in this stage.

Diagnostics use fixed outcome/reason labels, opaque asset fingerprints, bytes and duration; no URL, player/tenant names, headers, body or exception text. Per handler: at most 8 failure samples and one lazy summary per 60 s; invalid-input floods are counted but not individually logged. No timer/polling. `handler.diagnostics()` and injected `onEvent` support measurement/testing without a new public endpoint. A throwing logger/observer cannot fail an export. Summaries are emitted on the next request/event after the window, so a stopped instance can lose its final window; these are sampled operational signals, not billing totals.

Security and routing unchanged: allowlisted HTTPS only, no source credentials/query/hash/ports, redirect manual, 8 MiB streamed limit, 8 s fetch/read abort, raster signatures, no HMS credentials forwarded. No Broadcast or other client changes.

## Available predeployment baseline

[Raw aggregate snapshot](baseline-2026-12-14--21.json), captured 2026-12-21 before any deployment, covers 2026-12-14T00:00Z to 2026-12-21T00:00Z, production `/api/studio-image`, all reported domains. 625 function invocations: 508 success, 117 HTTP 502. CDN aggregate groups and Fast Data Transfer are captured separately from function origin transfer. Existing observability does not identify tenant/app or S3 fetches; source calls, decode timing and freshness cannot be reconstructed. Neither a rewritten route nor a 304 is automatically a function/cache hit. The response includes query/time range and groups; no IP/referrer/player URL dimensions were requested.

Re-run the read-only collector for the same-length postrelease window:

```text
node scripts/image-reliability-baseline.mjs <path-to-vercel-cli> <since-ISO> <until-ISO> <output.json>
```

It uses an already authenticated CLI, does not change configuration and does not request tokens. Unavailable metrics are marked unavailable, never zero. Compare like-for-like export volume and broadcasting days; do not claim a reduction just because 502s became 404s.

## Validation

`node --test test/studio-images.test.js test/studio-image-diagnostics.test.js`: 8 passed. Covers existing SSRF/raster/refresh cases, status classes, delta/date/capped/malformed Retry-After, network TypeError vs invalid input, timeout, log-flood bounds and throwing/redacted diagnostics. Full regression runs follow V1c.

Risk: clients seeing previously generic 502 now see semantically specific HTTP failures. Existing clients already treat non-2xx as unavailable; no authorization or source-data contract was widened. No change makes photo metadata more current; Wootera event/version verification is deferred to V2.
