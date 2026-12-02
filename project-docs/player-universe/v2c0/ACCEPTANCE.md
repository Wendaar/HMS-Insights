# V2c.0 — Players Page & Navigation

Reviewable implementation: [PR #94](https://github.com/Wendaar/HMS-Insights/pull/94), based on unmerged [PR #93](https://github.com/Wendaar/HMS-Insights/pull/93).

Focused owner-authorized navigation increment on the accepted V2b branch, PR #93 / commit `997c8278f316e96cf5585627d71e90a1002f7abc`. The owner explicitly accepted V2b including its latest corrections in this task. V2c.0 acceptance is pending. No Trophy Room, HMS Awards integration, collectible cards, Social Studio or Broadcast Spotlight is implemented here. Those later phases still require their dedicated functional/visual packages.

The visual brief is the owner's inline layout: `PLAYERS / HRÁČI`, persistent search, season/competition/team filters, results or selected identity, the existing Career Overview/enabled modules/Game Log; single-column mobile with search accessible while scrolling. This uses the accepted Profile, HMS fonts/result/media rules, existing player picker and Site Builder. The Player Profile itself is retained. Original V2b reference artifacts are unchanged.

## Visitor selection and native page

`mountPlayerBrowser` is shared by visitor-selection widgets and the native portal Players section. Its toolbar remains above the selected shared profile, including during loading/error/retry and after multiple selections. It stays sticky while the profile scrolls. Narrow screens collapse the named filters to keep search accessible; results collapse after a selection and reopen on another search. Fixed and dynamic-context widgets retain their modes and do not receive a visitor picker.

The picker preserves configured organization/competition/scope locks. Each new player gets a fresh renderer/controller, role appropriate to the matching directory result and only the directory/configured context. Unlocked personal season/team/group/phase choices and extra context/log pages from the previous profile are discarded. Abort controllers and request/selection generations reject stale responses. A shared two-slot queue limits simultaneous player requests across lookup/profile/modules and discards aborted waiting work; no polling or duplicate analytics engine.

Players is a **native `section=players` page in `/league/:org`**, not another application or an iframe in the portal. Profile selection and filters are shareable through player-specific query parameters. Existing portal history handles Back/Forward, direct entry and language changes. The selected profile still uses `mountPlayerProfile`, with all current V1/V2a/V2b modules and their actual coverage/eligibility behavior.

## Configuration and publication

Players is an additional section checkbox in the existing navigation order controls. Existing published portals are not silently enabled. An optional `playersPage` object reuses `normalizeWidget` profile scope/modules/preset normalization, with a forced visitor selection mode. The dedicated editor reuses the existing named scope picker and profile-module order/checkbox controls. Save draft, preview, publish and disable use the existing portal revision/publication workflow and namespace.

Every Players API read resolves the current published (or authenticated draft-preview) portal configuration first. Disabling the page closes direct directory/profile/context/module/log access through that page even on warm caches. Module/scope authority is server-side; URL parameters cannot broaden configured locks. Public profile publication/media rules remain independent. Standalone Profile widgets continue to support external embedding; their saved selection mode is loaded from published configuration rather than inferred from the presence of a URL player ID.

## Bounded directory and privacy

The existing Player Intelligence search is extended with safe, additive basic display fields: matching recorded team/logo/role/number/position, and portrait only when current publication policy permits it. Names/portraits/logos use existing sporting-media sanitization. Team filtering displays the matching recorded team, not an unrelated latest-team identity. Missing portraits and biographical fields remain usable. No private identity, contact data or new real portrait is prepared or published.

Empty-query directory mode is authorized only for a configured visitor picker/native Players page. Ordinary free search retains its two-character minimum. Pages use default 20 results, maximum 50, bounded offset 0–1000 with a truncation flag/instruction to narrow filters. Search candidates are current published identities in the explicit organization, matched against owned canonical contribution scope. `directory-contexts` provides named competition/season/team choices from existing published projections, 100 default/maximum per page, offset capped at 3000 with explicit truncation. Native-page season choices respect the portal's published season list. Filter choices never derive from hidden players.

Even authenticated visitor/page previews list and display only published players. Protected management and the existing real pilot can still inspect authorized private profiles through their original separate flows. There is no second player database, schema migration, historical import, geocoder, background synchronization job or profile-selection HMS history retrieval. Existing generation/cache/cursor/revocation rules remain in force.

## Preview preparation and limitations

Only the synthetic V2A Preview portal explicitly enables Players. PHM/EUCHL and other existing portal settings remain untouched. Existing user-configured V2A widgets at intake are preserved; separate `v2c0-search`, `v2c0-fixed` and `v2c0-context` instances provide review fixtures. Prior V2b helper widget IDs were absent from the owner's current configuration and were not restored or substituted for the owner's settings. Canonical games/statistics, real profiles, publication policies and photographs are unchanged.

The scoped search fixture uses the competition already present in the published portal catalog. Some earlier synthetic Hockey Analytics records reuse season UUIDs with another illustrative competition; native Player Intelligence can still filter their actual owned contributions, but this pass does not rewrite those historical fixtures or turn them into a new official season catalog. Public test data is synthetic and historical completeness remains unverified.

705 regression tests pass, including actual PostgreSQL checks for opt-in settings, scope/module authority, public-only metadata/portrait policy, pagination, org isolation, page disablement and two-slot cancellation. Hosted browser coverage, desktop/mobile/iframe screenshots, race/history checks, publication workflow, performance/read evidence and source fingerprints are delivered below. Protected real-player details and access codes remain outside Git. Existing isolation is reverified before Preview writes; no production deployment/migration/merge or paid service is introduced.

Stop for V2c.0 product-owner acceptance. V2c.1 must investigate/integrate HMS Awards only after its approved package; V2c.2 and V2d remain planned.

## Hosted review links and measured checks

[Players / Hráči](https://hms-insights-preview-q0bwd95va-wendaar.vercel.app/league/v2a?section=players&lang=cs) · [Direct player page](https://hms-insights-preview-q0bwd95va-wendaar.vercel.app/league/v2a?section=players&playerId=cccc0001-3333-4333-8333-333333333333&playerRole=skater&lang=cs) · [Visitor selection widget](https://hms-insights-preview-q0bwd95va-wendaar.vercel.app/widgets/player-profile/v2a?widgetInstanceId=v2c0-search&lang=cs) · [Fixed widget](https://hms-insights-preview-q0bwd95va-wendaar.vercel.app/widgets/player-profile/v2a?widgetInstanceId=v2c0-fixed&lang=cs) · [Dynamic-context harness](https://hms-insights-preview-q0bwd95va-wendaar.vercel.app/) · [Site Builder](https://hms-insights-preview-q0bwd95va-wendaar.vercel.app/control/apps/public-portal?org=v2a).

Use the existing Vercel owner/team sign-in. V2A/PHM organization codes remain in the private task-local access file, never in Git/URLs. In Site Builder, use the navigation checkbox/order for Players, and the dedicated Players panel for scope/modules. Save → preview → publish controls are unchanged. Only the synthetic V2A page/test fixtures were enabled.

[Directory desktop](implementation/directory-desktop.png) · [Selected player desktop](implementation/players-desktop.png) · [Mobile](implementation/players-mobile.png) · [Actual iframe](implementation/widget-iframe.png). Captures are synthetic, use actual cached Player Intelligence data and show the retained profile design.

Hosted suite passed **40 checks** with zero captured browser errors. It covers switching two players without losing search, URL entry, Back/Forward, sticky search at 1280/768/390/360, scoped widget locks, reset personal context, fixed/context modes, actual narrow iframe, delayed-old-response rejection, page editor/save/preview/publish/module authority, disable/re-enable and navigation placement. Browser tests observed max 2 simultaneous player reads. 60 prepared directory reads at concurrency 6: client p95 445.4 ms, max 437 bytes, max 2 SQL queries and zero HMS calls. This is a bounded Preview sample, not a production capacity or cold-start claim.

[Functional/performance evidence](evidence/hosted-validation.json), [serving-source fingerprints](evidence/source-fingerprints.json) and [isolation preflight](evidence/isolation-preflight.json) are retained. Production, player facts/publication policies, PHM/EUCHL settings and existing user-configured V2A widget objects match baseline. Temporary automation bypasses were revoked and unauthenticated access returns Vercel Authentication.
