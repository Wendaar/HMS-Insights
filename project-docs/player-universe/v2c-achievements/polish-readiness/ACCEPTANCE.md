# V2c.1 polish and production readiness — review delivery

[PR #96](https://github.com/Wendaar/HMS-Insights/pull/96), based on #95. Implementation commit `16572f6061fc55161c853ca9e2a1f3384eb21e16`.

2026-12-03. Owner rejected the previous final-artwork quality and requested this focused revision. Functional architecture is retained; revised visual acceptance is pending. No next-phase work. This PR depends on #95, which depends on #94/#93 and the earlier stack. [Dependency snapshot](evidence/dependencies.json).

## Review links and access

- [Hall of Glory](https://hms-insights-preview-eh2uy56ws-wendaar.vercel.app/league/v2a?section=players&lang=cs&playerId=cccc0001-3333-4333-8333-333333333333&playerRole=skater#achievements)
- [Players page](https://hms-insights-preview-eh2uy56ws-wendaar.vercel.app/league/v2a?section=players&lang=cs)
- [Fixed widget](https://hms-insights-preview-eh2uy56ws-wendaar.vercel.app/widgets/player-profile/v2a?widgetInstanceId=v2c1-fixed&lang=cs#achievements)
- [Visitor search widget](https://hms-insights-preview-eh2uy56ws-wendaar.vercel.app/widgets/player-profile/v2a?widgetInstanceId=v2c1-search&lang=cs)
- [Site Builder](https://hms-insights-preview-eh2uy56ws-wendaar.vercel.app/control/apps/public-portal?org=v2a)

Use the existing Vercel owner/team sign-in. Organization Preview codes are unchanged and remain in the private acceptance access file, never in URLs/Git. Builder requires the existing V2A code; select organization before loading. No real player publication or Builder configuration change was made by this revision. QA's temporary protection bypass is revoked after tests.

## Changes and visual comparison

The [owner's light-hover failure](OWNER-HOVER-FEEDBACK.png) is corrected to a dark elevated surface, light foreground and teal/gold emphasis. Gateway/primary/tab/shelf/next-card and collection hover contrast was measured; keyboard Tab focus-visible has a solid outline. This is a focused CSS override within Player Universe, not a restyle of other apps.

Temporary clean shield badges replace Hall trophy/ribbon artwork. Separate registry/renderer supports family/metric/threshold/tier, four states and three sizes, designer SVG/PNG/WebP replacement and future reviewed organization overrides. Hall entrance resolves independently from the same registry. [Component contract](ARTWORK.md). The existing entrance illustration remains temporary; this task did not invent final trophy artwork. Original approved four artifacts remain byte-identical with [recorded hashes](evidence/reference-hashes.json).

Compare [desktop](implementation/desktop.png), [mobile](implementation/mobile.png), [hover](implementation/gateway-hover-desktop.png), [detail desktop](implementation/club-detail-desktop.png), [detail mobile](implementation/club-detail-mobile.png), [iframe](implementation/iframe.png). Six gateways, hierarchy, shared HMS fonts, progress, evidence, header shelf and celebration remain. The intentional visual deviation is the owner's requested temporary artwork abstraction; the approved layout is preserved. The [12-variant presentation fixture](implementation/badge-presentation-fixture.png) tests long numbers/centering only and is not sporting data or a new published feature. Full-page portal captures include existing navigation; sticky search can overlap content while scrolled, as in accepted V2c.0, so clean review captures reset scroll before capture.

## Validation and integrity

- Full regression `node --test`: **717 passed / 0 failed**. Includes two new asset/state/XSS/variant tests; existing statistical, correction/deletion/replay/organization/publication tests remain enabled.
- [Hosted functional](evidence/hosted-validation.json): **45 checks**, zero browser exceptions. Prepared payload, unknown official source, hidden/foreign players, bounded detail, six categories, no first-visit celebration, tiers, actual badge assets, share/back/Overview, dismissible DEMO celebration, fixed/search widgets, actual iframe and Builder settings. No hosted load ramp in this revision.
- [Visual validation](evidence/visual-validation.json): **9 checks**, hover foreground/background ratios>=4.5, keyboard focus-visible and all12 state/size variants centered with five-digit thresholds contained. Widths1280/768/390/360 have no page overflow; mobile shelf stays one row.
- [Delivery/isolation evidence](evidence/delivery.json): dedicated protected Preview project, existing `hms_preview`/`hms_preview_app`/`pu_v1_acceptance`, no Git auto-deployment/cron/privileged production credential. No migration this task. Production deployment, environment keys, domains, crons and published portal configuration hashes compare unchanged against this task's baseline. Original statistical catalogue/version remains unchanged.

Initial automated focus assertion used programmatic focus after a pointer click and did not activate browser focus-visible. The test was corrected to actual Tab/Shift+Tab; keyboard focus passes. This was a test-driver correction, not a suppressed contrast failure. Preliminary mixed-namespace inventory was replaced by explicit source-verified filtering before delivery; synthetic and unproven rows are excluded and counted separately.

## Readiness decision

**GO for protected Preview product review; NO-GO for production rollout.** See [integration/data/preparation/synchronization/rollout/rollback](PRODUCTION-PLAN.md), [capacity and cost](CAPACITY.md) and [fresh aggregate inventory](evidence/phm-inventory.json).

Exact remaining production gates: owner accepts revised visuals/navigation; authorize and review integration (resolve five #82 conflicts if Closing is included), rehearse schema against integrated code; obtain authorized production census and explicitly approved cohort/policies; settle reliable import/drain/ranking freshness workflow; approve and measure staged burst/backpressure/billing budgets; assign monitoring/rollback owner; separately approve production migration/deployment/publication. Unavailable optional Awards/portrait/venue/goalie evidence disables those modules rather than blocking verified core indefinitely.

There was no merge, production deployment/migration, real-player publication, full backfill, new paid infrastructure, continuous synchronization or aggressive hosted load. V2c.2/cards/Social Studio and Broadcast Spotlight remain deferred. Stop for owner acceptance.
