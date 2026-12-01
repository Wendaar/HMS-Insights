# Player Universe V1 — product acceptance Preview

Prepared 2026-12-01. This is a protected, isolated acceptance deployment, not a production release. No subsequent roadmap modules were added and the profile layout was not redesigned.

**[Open the Preview](https://hms-insights-preview-9f6069gbm-wendaar.vercel.app/)**. The landing page links all samples, management, Site Builder, fixed/search widgets, an actual iframe and a dynamic `pageContext.playerId` test harness.

## Access and review routes

Sign in to Vercel using an account with access to the **wendaar / hms-insights-preview** project. Vercel Authentication remains enabled. Management additionally requires the corresponding **Preview-only organization code**. Codes are supplied to the owner in a local `ACCESS.txt` outside Git; they are not in this document, browser storage, public URLs or screenshots. Changing organization requires entering its own code.

| Surface | Preview URL |
| --- | --- |
| Profile Management | [Open](https://hms-insights-preview-9f6069gbm-wendaar.vercel.app/control/apps/player-profiles?org=phm) |
| Site Builder | [Open](https://hms-insights-preview-9f6069gbm-wendaar.vercel.app/control/apps/public-portal?org=phm) |
| Published Preview site | [PHM](https://hms-insights-preview-9f6069gbm-wendaar.vercel.app/league/phm) · [EUCHL](https://hms-insights-preview-9f6069gbm-wendaar.vercel.app/league/euchl) |
| Fixed widget / iframe source | [Open](https://hms-insights-preview-9f6069gbm-wendaar.vercel.app/widgets/player-profile/phm?widgetInstanceId=acceptance-fixed&playerId=aaaa0050-1111-4111-8111-111111111111) |
| Visitor search widget | [Open](https://hms-insights-preview-9f6069gbm-wendaar.vercel.app/widgets/player-profile/phm?widgetInstanceId=acceptance-search) |

| Representative profile | Direct URL / data basis |
| --- | --- |
| Experienced skater | [DEMO Adam Veterán](https://hms-insights-preview-9f6069gbm-wendaar.vercel.app/players/phm/aaaa0050-1111-4111-8111-111111111111), 160 synthetic games / four seasons |
| Multiple teams | [DEMO Tomáš Přestup](https://hms-insights-preview-9f6069gbm-wendaar.vercel.app/players/phm/aaaa0051-1111-4111-8111-111111111111), 80 synthetic games / two teams |
| Goalie | [DEMO Matěj Brankář](https://hms-insights-preview-9f6069gbm-wendaar.vercel.app/players/phm/aaaa0052-1111-4111-8111-111111111111), 60 recorded lineup fixtures; verified GP/TOI and pooled rates remain unavailable |
| Rookie | [DEMO Jan Nováček](https://hms-insights-preview-9f6069gbm-wendaar.vercel.app/players/phm/aaaa0053-1111-4111-8111-111111111111), one synthetic game |
| No portrait / sparse events | [DEMO Pavel Bez Fotografie](https://hms-insights-preview-9f6069gbm-wendaar.vercel.app/players/phm/aaaa0054-1111-4111-8111-111111111111), 20 lineup fixtures; unsupported scoring totals remain null |
| Separate EUCHL context | [DEMO Alex Univerzita](https://hms-insights-preview-9f6069gbm-wendaar.vercel.app/players/euchl/aaaa0050-1111-4111-8111-111111111111), same player UUID as PHM sample, different organization identity and history |
| EUCHL goalie | [DEMO David Student](https://hms-insights-preview-9f6069gbm-wendaar.vercel.app/players/euchl/aaaa0056-1111-4111-8111-111111111111), eight sparse synthetic games |
| Public PHM skater | [Mansur Ischoev](https://hms-insights-preview-9f6069gbm-wendaar.vercel.app/players/phm/c9f99bc0-2cda-439f-bc0d-59382b9e32e0?lang=en&range=season&seasonId=e6134160-47cf-11f1-a223-bfdfbdd3a64b), two public reports only, official seasonal ranking separately sourced |
| Public PHM goalie | [Petr Salaquarda](https://hms-insights-preview-9f6069gbm-wendaar.vercel.app/players/phm/25c82648-6b07-466c-beb3-37893e33a808?lang=en&range=season&seasonId=e6134160-47cf-11f1-a223-bfdfbdd3a64b), public recorded-event sample, official rankings separately sourced |

All `DEMO` people, teams, games and totals are synthetic. PHM's organization identifier is verified; the EUCHL organization UUID is explicitly synthetic. Neither sample establishes a complete sporting career. No real player portrait was copied or authorized; every profile uses its fallback. Public team branding is retained for the two PHM sporting samples. Real EUCHL history and approved portrait presentation remain acceptance limitations.

## Suggested acceptance walkthrough

1. Open the experienced skater, compare career and individual seasons, change competition/team and language, and load the next game-log page. Compare the rookie, sparse profile and goalie. Coverage must remain visibly partial.
2. In Profile Management choose PHM, enter its Preview code and search `DEMO`. Protected preview works before publication. Search `Neveřejný` for the initially private test player. Explicitly approve, publish, open its link, hide it, and confirm the direct link and widget requests stop working. Leave this fixture hidden afterward. Portrait permission is separate and no portrait is present.
3. Search `Mansur` or `Petr`. Open official-ranking settings and refresh a supported season/group/phase. Career totals use the imported reports; official ranks use the full official scope population. Synthetic profiles intentionally have no official ranking.
4. In Site Builder choose PHM or EUCHL, enter its corresponding Preview code and load. Three Player Profile instances exercise fixed player, visitor search and dynamic context. Edit named selections, scope locks, display preset, module visibility/order, then **save**, inspect protected **preview**, and **publish** to this isolated Preview site. Site publication and player publication are independent.
5. Test standalone widget links above. The landing page passes actual player context through the existing renderer and embeds the published fixed widget in an iframe. Site Builder's iframe output uses this Preview origin. Context mode needs a host page supplying `pageContext.playerId`; it does not invent a player on pages without one.

## Isolation and migrations

- PR #88 remains stacked on unmerged PR #87. Current main `6cc6494ebd0a2bc354096c76993cd88ed21c8a77` is an ancestor; no unrelated merge or branch change was made.
- Official Closing PR #82 (`b61c6c3ad199b5c7e0ab924ae3cbf96e1f561c18`) reserves migration **009**. Player Intelligence is renamed **010** before production application. Both migration orders and reapplication of 010 pass PostgreSQL/PGlite tests; Official Closing's immutable-history guard remains intact. No other remote migration 010 was found during the audit.
- Reused Vercel project `prj_ZevOpX8rnsypB6yAkcNThRNxh2Zi`, **hms-insights-preview**, with no Git deployment link and no cron definitions. Only one API function is exposed by the acceptance snapshot; unrelated APIs, importers, jobs and publication adapters return 404.
- Reused existing Neon resource **hms-insights-preview-db**, database **hms_preview**, role **hms_preview_app**, schema **pu_v1_acceptance**. The role has no superuser/create-role/create-database/bypass-RLS privileges or access to the default production-style database. Existing Preview `public` schema is preserved.
- The resource is currently on **Launch**, despite older Free-plan notes. No new resource, paid service or plan change was created.
- Before any write, actual Vercel project/environment, database identity/privileges and credential isolation were checked. No privileged HMS, AI, Blob, provisioning or production credentials are installed. Admin codes are Preview-only and organization-specific.
- Neon HTTP ignores connection-string startup `search_path` options. Therefore the acceptance SQL adapter executes **SET LOCAL search_path + work in the same transaction**, with no `public` fallback. The build and every cold function initialization verify the actual schema/database/role. All acceptance handlers and stores receive that adapter explicitly.
- Migrations 001–008 and 010 were applied exclusively in the new schema with an applied-file/hash ledger. The PHM membership cache is acceptance-only, derived from the published public portal; synthetic membership is never marked as a complete official population.
- The normal repository `api/game-summary.js` and production `vercel.json` are unchanged. `scripts/acceptance/runtime.js` is an explicit snapshot overlay, never a production entry point. Snapshot cron configuration is empty. No production domain, OBS channel, scheduled job, publication configuration, migration, deployment or merge was changed.

## Source evidence

Public sporting samples were re-read without HMS credentials from [report 1](https://public.heromanagementsystem.com/api/game-summary?gameId=f6321894-98ca-11f1-8bdf-ef2495d048f3) and [report 2](https://public.heromanagementsystem.com/api/game-summary?gameId=f6312e3a-98ca-11f1-8bdf-ef2495d048f3). Only allowlisted sporting fields were stored; player image URLs were omitted. The published PHM portal verified season/competition ownership. Its complete public directory verified 61 teams and six groups. Official season/group/phase tables prepared populations of 1,651/314/314 skater rows and 172/28/28 goalie rows. Actual ranked-person populations and values are returned by the shared rule implementation; row counts are not presented as distinct-person counts.

Public requests use the existing aggregate and bounded log/ranking services. Career requests do not retrieve HMS history. Prepared official rankings can refresh one bounded public table after expiry or generation change; membership proof remains organization-bound. Cached membership is a dated acceptance snapshot and must be reverified if the source membership changes.

## Validation and release limits

The full regression suite passes **678/678** tests, including acceptance environment rejection, migration-order compatibility and Preview-only fixture selection. Hosted validation, query plans, performance and screenshots are recorded in `project-docs/player-universe-preview/`. The hosted correction/replay rehearsal reconciled all 52 cached identities with canonical contributions and restored the changed synthetic fixture.

Warm hosted profile and game-log measurements use 200 requests each and ten concurrent readers. They require one/two indexed reads and zero HMS requests. Logical SQL reads are counted separately from the adapter's transaction-local schema-setting statement. Server timing excludes platform startup and network; end-to-end cold observations are reported separately. Measurements are specific to this Preview dataset and deployment region, not production capacity guarantees.

| Hosted measurement | Server p95 | Client p95 | JSON bytes / reads / upstream |
| --- | --- | --- | --- |
| Career profile, 200 warm reads | 98.5 ms | 213.5 ms | 6,123 / 1 / 0 |
| First log page, 200 warm reads | 193.3 ms | 319.6 ms | 5,658 / 2 / 0 |
| Prepared official seasonal ranks, 200 warm reads | 191.7 ms | 337.4 ms | 1,374 / 2 / 0 |

The final deployment's observed first process request took **1.118 s end-to-end** (handler 129 ms); an earlier independent hosted observation was 1.150 s. These are observations, not a twenty-boot percentile. Ten concurrent reads all succeeded. Mobile LCP was **652 ms** at 390px with 4 Mbps down / 1 Mbps up / 80ms RTT, shared assets warm and no CPU throttling; this is not a cache-cold device-lab result. Initial career rendering made exactly two data requests. Representative PostgreSQL plans use the state primary key, game-log index and per-player ranking index; execution times are in the recorded plans. Warm batches were collected across the acceptance deployments; the subsequent calendar-date fix changes background aggregation, not their serving query paths. Source fingerprints record deployed and reviewed source provenance.

Hosted browser acceptance passed 33 checks with no browser exceptions, including fixed/context/search widgets, actual iframe, builder save/protected-preview/publish, official ranking management, profile publication and immediate revocation from direct API, widget and visitor search. Production metadata/domains/schedules/public configurations matched the pre-write baseline. Temporary automation bypasses were revoked and an unauthenticated Preview request again returned the Vercel authentication redirect.

[Desktop screenshot](../project-docs/player-universe-preview/desktop.png) · [Mobile screenshot](../project-docs/player-universe-preview/mobile.png) · [Public PHM rankings](../project-docs/player-universe-preview/public-phm-mobile.png) · [Site Builder](../project-docs/player-universe-preview/site-builder.png) · [Management](../project-docs/player-universe-preview/management.png) · [Machine-readable validation](../project-docs/player-universe-preview/hosted-validation.json).

Before production: obtain separate rollout approval; merge dependencies in the agreed order; rehearse 010 with 009 on the production-compatible staging schema; verify actual source coverage and organization/minors publication rules; authorize portraits and their revocation policy; define import/drain operations and monitoring; complete the architecture's twenty isolated hosted cold-boot/DB-resume samples and larger-history/population load gates. This acceptance run does not claim that exhaustive hosted cold sampling, real EUCHL history, portrait rights, actual goalie TOI/starts or complete historical coverage are established. Rollback disables the new profile/widget consumers and preserves canonical records and additive tables.

Stop here for product-owner review. No next-phase implementation or production rollout is authorized.
