> Release update: owner manual Preview acceptance and production authorization supersede the historical NO-GO below. Remote Preview telemetry: 88 invocations, 0 5xx, 235/2048 MB peak/provisioned memory. See [release handoff](RELEASE.md); actual rollout results are recorded in PR #116.

> Final review supersedes the original global 15-second success policy: legacy successful URLs retain their pre-V1 1h/1d TTL; only the separate policy=studio-v1 pilot uses 15s/15s. Production status: NO-GO until authenticated Preview acceptance. See [final review](FINAL-REVIEW.md).

# HMS Image Reliability — V1a–V1c review package

Approved scope implemented on `codex/image-reliability-v1`, based on `6a04f2b632aa64d5fc2fadc0f6894cf6f55a9da7`. **Not merged or deployed. V2–V4 are not implemented.** The original [V0 audit](../HMS-IMAGE-INFRASTRUCTURE-AUDIT-V0.md) remains an immutable record of the preimplementation findings; this package records approved implementation status.

| Stage | Review unit | Tests |
| --- | --- | --- |
| [V1a](V1A.md) | `1d2629d` — status/reason classification, bounded Retry-After, redacted budgeted diagnostics, actual baseline | 8 stage tests passed |
| [V1b](V1B.md) | `9d24157` — per-instance single-flight, bounded error LRU/cooldowns, fresh-request race protection, short HTTP success TTL | 16 cumulative stage tests passed |
| [V1c](V1C.md) | Final implementation commit — shared browser Blob loader, main Studio pilot, per-consumer bitmap ownership, optional/required asset policy and cleanup | 801 full-suite tests passed; 10 real PNG browser exports and acceptance scenarios passed |

No credentials/environment/database/schema/routing/CORS/CSP changes. No new packages, service, storage, project or polling. Main Social Studio is the client pilot; other clients are not migrated. Shared proxy behavior necessarily applies to its existing callers.

## Observed predeployment baseline

[Saved Vercel aggregate evidence](baseline-2026-12-14--21.json): production `/api/studio-image`, 14–20 December 2026 UTC, collected 21 December before deployment.

| Metric | Observed value |
| --- | --- |
| Function invocations | 625 (508 HTTP 200, 117 HTTP 502) |
| Function origin transfer | 30,608,560 bytes — **not** Fast Data Transfer |
| CDN requests | 674 |
| CDN Fast Data Transfer | 14,009,730 bytes |
| Reported cacheResult | 49 HIT, 625 MISS; 49/674 = 7.27% for these groups |
| Domains returned | app.phmcup.cz, public.heromanagementsystem.com, hms-insights-five.vercel.app |

Do not sum or average p95 across groups. 304 is a status, not proof of cache HIT (the snapshot has both). Existing image requests have no reliable org/app dimension; existing S3 fetch counts and image replacement latency are unavailable. No claim is made about overall HMS billing or the entire external ecosystem.

Local deterministic checks show **20 simultaneous identical proxy requests → one upstream fetch per instance**, and **100 main-loader image reads → one HTTP fetch**, with 99 in-memory hits. These are isolated acceptance measurements, not estimated production percentages.

## Measurement after an independently approved release

Run the same read-only `scripts/image-reliability-baseline.mjs` for a matched 7-day postrelease window; retain actual query and deployment timing. Compare image path, domains, request statuses, function invocations, actual Fast Data Transfer and function origin transfer separately. Normalize against similar export/broadcast volume and note the shorter positive TTL. Retain the predeployment snapshot; never overwrite it with postrelease data.

Proxy lazy minute summaries now count requested/upstream_fetch/coalesced/cooldown/upstream_success/success/failure and upstream bytes, at a maximum of 8 safe failure samples plus one summary per minute per handler/instance. Source errors and downstream failures must remain distinct. Instance restarts/quiet windows can lose aggregates; billing/Observability remains authoritative for totals. Browser loader snapshot/onEvent supports local diagnostics without sending a new telemetry stream. For future operational measurement, collect source/decode timing and replacement freshness only within a separately reviewed existing telemetry integration; no new endpoint or polling was added here.

Recheck deterministic outage cases (403/404/429/502/503/timeout/invalid raster), refresh after upload and tenant/host partitioning before any release. A lower 5xx count due to correct 404 classification is not alone a successful reliability/cost outcome.

## Review risks and V2 recommendation

1. Review the shared HTTP TTL change (1h/1d → 15s/15s) against actual traffic before promotion. It avoids extending stale unversioned photos but can increase successful calls in consumers not yet on the pilot loader.
2. Cooldown/single-flight state is local to a process/browser. No global fetch guarantee or cross-project invalidation. Do not retain source bytes privately or extend access based on a client-supplied org.
3. Explicit existing refresh bypasses missing/transient state; automatic discovery of an external same-URL change/removal still needs authoritative metadata/revision events. 429 is respected even for manual refresh. Existing old HTTP caches are not purged by this PR.
4. V2 should first confirm Wootera object-key replacement, validator behavior, image-specific revision/event and removal/publication contracts. Only then address profile/directory metadata consistency and introduce verified version keys/conditional requests. V3 migration to Broadcast/other apps and V4 Refresh Assets remain separately approved future work.

Rollback is code review/revert per stage; no infrastructure migration is required. Reverting V1b restores the former unversioned long TTL, so any future rollback must explicitly assess its freshness risk rather than blindly copy that policy. No release/rollback action was executed by this task.

Latest follow-up: [Preview access, platform response budget correction and controlled memory acceptance](PREVIEW-ACCEPTANCE.md). Proxy buffered payload limit is now 4 MiB; independent local/client limits remain 8 MiB. Full suite: 805 passed. Runtime memory and actual authenticated Preview CDN/UI verification remain distinct; signed-in user Chrome is confirmed, but the agent connector fails with Windows 1920. Production recommendation remains NO-GO.
