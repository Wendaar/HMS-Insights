# V1 production release authorization and operational handoff

The owner explicitly approved merge of PR #116 and production deployment after reporting manual Preview acceptance of PHM and EUCHL Social Studio, graphic exports, legacy browser/CDN HIT, the Studio 15-second policy, a changed HMS player photo after Refresh Data, Broadcast and Insights. All-Stars loaded correctly but no lineup was published. These are owner-reported manual results; no unpublished lineup is claimed tested.

This authorization supersedes the earlier NO-GO caused by unavailable agent browser access. Application code validated: bfb94bace74db08a72d7f4d6e636ee6e06135338. The final addition to the release branch is documentation/evidence only.

## Available technical gate results

- Previous full Node regression: 805 passed, zero failed/skipped. Ten actual local PNG exports passed. No application changes were made after that validation.
- Vercel Preview deployment dpl_3jkF9SbgqcS69NyJr8akKj742P2g, last-24h image-path telemetry queried before merge: 88 invocations, zero 5xx, peak memory 235 MB, provisioned memory 2048 MB. This is measured remote activity, not the worst-case concurrent-payload benchmark. [Saved aggregate evidence](release-preview-metrics.json).
- Isolated near-limit benchmark remains available in PREVIEW-ACCEPTANCE.md: 16 distinct source URL keys, approximately 249 MiB local RSS with the shared function imports, and independent healthy work while one unavailable key has 20 callers.
- PR was cleanly mergeable and Vercel check successful. Existing application tests are not rerun merely for the documentation update.

## Approved behavior and remaining risks

Legacy successful proxy URLs retain browser 1h / CDN 1d policy. Only policy=studio-v1 uses 15s/15s. Errors and refresh are no-store; source single-flight/cooldowns are per instance. The buffered proxy limit is 4 MiB; direct/local browser inputs retain independent 8 MiB limits. A >4 MiB proxied source is rejected rather than resized. Full large-asset inventory is not claimed complete.

Manual refresh has been verified by the owner after a real HMS photo replacement. This does not imply automatic same-URL external-upload detection, global purge, immediate media revocation or cross-project invalidation. V2–V4 are unimplemented and remain outside release scope. All-Stars publication output still needs evidence after an authorized lineup is published.

## Production deployment and rollback controls

Merge PR #116 to main with expected-head protection, then use the existing Git/Vercel production integration. Confirm the deployment source SHA matches the resulting main merge commit and both app.phmcup.cz and public.heromanagementsystem.com resolve to it. Do not change secrets, environment, project security, domains, crons or infrastructure.

The production checkpoint before this release was dpl_ES3guV3553kgCPJY9fuRYbbSE2Jy (source 6a04f2b632aa64d5fc2fadc0f6894cf6f55a9da7). A task-local sanitized checkpoint also records the security-settings fingerprint. On severe regression, stop further probes and use the existing Vercel rollback command to this exact previous READY deployment, then verify both domains. Do not blindly revert the database or mutate HMS; this release has no schema migration.

Actual deployed identity, times, smoke results, error/log/memory checks and any rollback are recorded in the PR #116 release report and task-local release evidence. No deployment outcome is inferred from this authorization document alone.

## Postrelease verification and measurement

Probe both production origins for PHM/EUCHL Studio, image-loader module identity, legacy/pilot successful image GET cache behavior, refresh, controlled unavailable image plus healthy requests, Broadcast/Insights/embed/All-Stars pages. Reuse a few known public assets only; do not generate a broad error/load flood. Browser exports can be tested from deployed static modules with synthetic/local data in an isolated browser, keeping actual production asset transport checks separate.

Query postrelease image invocations/5xx, function peak/provisioned memory, actual CDN FDT/cacheResult, function-origin transfer and runtime error logs. Preserve unknown/unavailable metrics as unknown, never zero. Filter production and the image request path, because game-summary aggregates multiple apps. Inspect project-wide severe errors separately. Compare the saved security fingerprint before/after.

The preserved weekly baseline is 2026-12-14T00:00Z to 2026-12-21T00:00Z: 625 function invocations, 117 502s, 674 CDN requests, 14,009,730 FDT bytes, 30,608,560 function-origin-transfer bytes. 103 of the 117 errors belong to one known incident. An immediate smoke window is not a matched weekly comparison and proves no percentage cost reduction. Save the early snapshot, then repeat the same collector over a matched seven-day window with similar broadcasting/export activity; no new recurring polling or paid service is introduced.

Full upstream-read totals did not exist in the old baseline. New sampled/lazy log counters distinguish requested, upstream_fetch/upstream_success/upstream_failure, coalesced, cooldown and downstream failure. Cold starts/idle summaries can lose data; use them as observed diagnostics, not exact S3 billing. Keep warnings for deliberate missing-image probes separate from real regressions.
