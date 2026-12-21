> Final review supersedes the original global 15-second success policy: legacy successful URLs retain their pre-V1 1h/1d TTL; only the separate policy=studio-v1 pilot uses 15s/15s. Production status: NO-GO until authenticated Preview acceptance. See [final review](FINAL-REVIEW.md).

# V1c — shared browser image loader, Social Studio pilot

Implemented for review, not deployed. `public/image-loader.js` is reusable; only the main Social Studio editor opts in through an optional `renderGraphic` argument. Existing `loadImage` callers in All-Stars, Game Day/Team Compare and other applications retain their previous path. No Broadcast client changes, new polling, endpoint, storage, paid service or Vercel project.

## Contract and limits

`createImageLoader().load(url,{scope,refresh})` returns a **new caller-owned ImageBitmap** for each consumer. Close every returned bitmap. Only immutable Blob bytes/failure metadata are shared, so one renderer's close cannot invalidate another renderer. `clear()` drops retained records, and superseded/cleared work cannot repopulate them. `snapshot()` exposes aggregate local counters and bounds; it does not transmit browser telemetry or create an API.

Keys include current origin + organization scope + normalized source URL. Scope is cache partitioning, not a new authorization grant. The pilot obtains org from already verified game data. Existing URL validators, data-image uploads, local sponsor assets, fixed S3/Flickr proxy, external CORS and credentials omit rules remain. Relative proxy URLs stay on the current host and never fall back to PHM. Tests exercise PHM/EUCHL/BNHLH/YHG scopes and both production origin strings; live production tenant data was not queried for browser acceptance.

Maximum 64 retained entries, 24 MiB Blob/key accounting budget, 16 active downloads. Image input limit 8 MiB including streamed enforcement, decoded pixel bound 40 million, transport timeout 10 s. Retained key length is included in accounting (important for data URL uploads). Cache expiry/eviction is lazy; no timers or scheduled retries. New upload contents/new source URLs have distinct keys and load immediately.

Successful public bytes are retained at most 15 s, never longer than an explicit shorter max-age after subtracting a visible upstream Age. no-store/no-cache/private success bytes are not retained after in-flight completion. Errors have bounded status-specific deadlines consistent with the proxy, including Retry-After; decode failures also expire rather than becoming permanent nulls. On-demand calls during a cooldown do not re-fetch. There is no automatic retry loop. Existing explicit refresh bypasses blob/error state and browser/upstream caches, except active 429 Retry-After. It does not join an older ordinary request. Late transport/decode failures cannot overwrite refreshed success.

## Studio integration and exports

The main editor has one loader reused across renders, partitioned by game.org. Existing Refresh Data passes `refreshImages:true` to the render and retains the selected output template when still available, so refreshing a selected player moment actually refreshes that photograph. It adds no Refresh Assets UI or cross-client invalidation (V4 is not implemented).

Required user background, partner and player override failures still block export with the existing translated error; ordinary HMS portraits/logos remain optional and produce warnings/fallback graphics. Uploads and their existing local scopes/preferences are unchanged. The renderer settles all image consumers before propagating a required error, then closes every successful bitmap even on failure. Previously a rejected Promise.all could leave successful siblings unclosed. No template/layout/design changes were made.

## Validation and evidence

- `test/browser-image-loader.test.js`: byte single-flight with independent bitmap ownership; origin/org partition; fresh data URLs; LRU/byte/TTL bounds; clear and superseded transport/decode races; cooldown/Retry-After/recovery; streamed overflow; no-store and credentials; 16-operation saturation; decode recovery; observer failures.
- `test/studio-image-export.test.js`: every existing design × format × font, optional missing portrait, required overrides/background/partner, cleanup after sibling failure, refresh propagation and existing error policy.
- Full Node test suite: **801 passed**, no skipped or failed tests (final run recorded in acceptance summary).
- Real Edge headless test on loopback with synthetic API/image responses: **10 actual downloaded PNG exports**, all five designs × two formats; checked PNG signature and 1080×1080/1080×1920 dimensions. Period and HATTRICK templates, player/partner/background file uploads, optional portrait outage, required asset failure and recovery, existing refresh and 100 repeated image loads also passed. No page errors; no production requests/writes. [Recorded results](browser-acceptance.json).

Reproduce the browser acceptance using an existing Playwright ESM module and installed Edge, without adding application dependencies:

```text
node scripts/check-image-reliability-browser.mjs <path-to-playwright/index.mjs>
```

The script serves only local fixture/static content, blocks other network requests and closes the browser/server. PNGs/screenshots go to ignored `artifacts/image-reliability-v1/browser/`; compact JSON evidence is checked in. Unit rendering uses a canvas stub for resource lifecycle; actual PNG export is verified separately by the real-browser script.

## Limits relevant to review

Short success TTL can increase successful invocations in other consumers of the shared proxy, compared with the former unsafe 1-day CDN TTL. V1c reduces repeated main-editor fetches, but this is not a measured production saving. Previously cached 1h/1d entries may remain until expiry; no purge or deployment was performed. A same-URL upload made externally during a negative cooldown is not automatically discoverable; existing explicit refresh bypasses it (except 429). Guaranteed automatic synchronization, verified asset versions, metadata/tombstones, revocation and distributed invalidation still require V2/Wootera. No stale-while-revalidate, ETag storage, immutable cache or new player/profile synchronization was implemented.
