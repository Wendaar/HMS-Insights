# Real Data Feedback #01 · acceptance

Reviewable [PR #99](https://github.com/Wendaar/HMS-Insights/pull/99), based on merged #97/#98. [Temporary access cleanup](evidence/access-cleanup.json) revoked five task automation bypasses and verified HTTP302 Vercel protection; regular owner/team sign-in remains available.

[Implementation/security/data notes](IMPLEMENTATION.md) · [visual comparison and deviations](VISUAL-COMPARISON.md) · [approved specification](CODEX-SPEC.md) · [reference hashes](evidence/reference-hashes.json).

## Delivery

Existing protected [hosted Preview](https://hms-insights-preview-obojo15kw-wendaar.vercel.app/control/apps/player-profiles?org=phm) · [synthetic veteran](https://hms-insights-preview-obojo15kw-wendaar.vercel.app/players/v2a/cccc0001-3333-4333-8333-333333333333?lang=cs) · [verified goalie](https://hms-insights-preview-obojo15kw-wendaar.vercel.app/players/v2a/cccc0004-3333-4333-8333-333333333333?lang=en&role=goalie) · [sparse/no portrait](https://hms-insights-preview-obojo15kw-wendaar.vercel.app/players/v2a/cccc0002-3333-4333-8333-333333333333?lang=en). Real PHM links and the **Preview-only** credential are delivered privately outside Git. Existing Vercel owner/team protection remains in front of server-enforced owner mode. Production credential is not installed in Preview.

[Desktop](implementation/desktop-demo.jpg) · [Mobile](implementation/mobile-demo.jpg) · [desktop section](implementation/desktop-detail.jpg) · [mobile section](implementation/mobile-detail.jpg) · [goalie](implementation/mobile-goalie.jpg) · [sparse](implementation/mobile-sparse.jpg). Private real-player desktop/mobile captures were supplied separately; no real-player portraits/screenshots are committed.

## Validation

**733/733 full regression tests pass.** Targeted coverage includes signed session expiry/tamper/rotation, organization UUID binding, CSRF, safe return URLs, protected operator actions, unchanged public portrait grants, cumulative prefixes beyond 60 periods, null gaps, integer bars, verified physical sites/Red-Yellow grouping, adaptive disjoint opponents, model upgrades without fake source corrections and changed-data-only cache writes. Existing Game Report, Game Center, widgets/Leaders/Team Compare, portal, Broadcast, Studio and Insights regression tests remain green.

**14 final hosted assertions / 18 requests pass**, including eight concurrent prepared reads, anonymous/foreign denial, cookie sign-in/logout, no cookie-based preparation, actual portrait, real grouped venue coordinates, goal-category evidence and cumulative/overview reconciliation. [Measurements](evidence/hosted.json) record server timings, client timings, SQL counts and payload sizes separately. Profile sample: 491.5 ms client, 5156 bytes, 2 SQL reads; modules: 365.9 ms client, 39938 bytes, 2 reads. Maximum measured query count per request: 2; no visitor historical import, projection write or upstream request. Auth login/logout/denials use zero application SQL.

[Actual query plans](evidence/query-plans.json): prepared modules use the composite primary-key index (0.037 ms observed DB execution); bounded model-upgrade selection uses state/module indexes (0.187 ms). Provider HTTP transaction latency is measured separately and is much larger than SQL execution. Runtime cold-start schema validation is a separate read outside per-request instrumentation. An earlier build recorded a cold anonymous denial at 1.11 s client/2.7 ms handler, not a cold profile distribution. This refinement does not repeat the prior 500-visitor experiment or claim a new p95/capacity certification from eight readers.

Browser checks exercise the prototype and implementation: count/cumulative/rolling chart types, team-scope switching (17 -> 9 -> 17 starts), whole-tile report links, regional dates, selected surface history, goal filters, actual loaded portrait/map tiles, dark tabs, white result typography, management search/direct links, cross-profile session reuse, goalie/sparse states, 1280/390 layouts and no mobile page overflow. Final mobile map shows five exact markers and only one visible selected label.

## Isolation, preparation and limitations

[Isolation](evidence/isolation.json) verifies the existing dedicated project and restricted `hms_preview_app`/`hms_preview` database, with the established acceptance schema and no production privileges. No new environment, DB, paid service, migration, production deployment/merge or published-configuration change. Production remains on `405fef2f91b5a6012c0eb620a4f6e9a8a237ccf7`.

[Preparation](evidence/preparation.json): 19 existing representative identities, 48 transactions/logical queries, 2,203,519 bytes processed, 18.1 s measured; zero HMS imports. Additional existing-report metadata enrichment affected only 17 already imported Preview games, never their statistical values. Its first task-local run reached metadata/drain but failed in the **test-only award adapter** before saving its final counter file; the adapter was corrected and the targeted achievement retry completed 56 queries in 8.8 s with no further source requests. These are separate runs, not a fabricated complete single-run counter. No production resource/billing impact is claimed; preparation was entirely isolated. No new paid resources or recurring jobs.

The Preview real sample remains older than production (17 vs18 owner starts). Unsupported real official awards/registration biographies and unverified goalie rates stay unavailable. Portrait access is private-only and public grants are unchanged. Basemap availability is third-party best effort. Original HMS penalty duration rationale is not verified; canonical1.75 decimal minutes is retained. Review the documented distinction between finer milestones and attained Career Club tiers.

Production promotion requires separate owner approval of this concrete PR, then the existing bounded five-player module/Achievement Engine preparation and owner-only verification. **Public release is not enabled.** No Hall artwork, Cards, Social Studio integration or Spotlight work is included.
