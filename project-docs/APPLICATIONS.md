# Application index — where Codex should look

Current Player Universe data audit: [Real Data Feedback04](player-universe/real-data-feedback-04/ACCEPTANCE.md), [Wootera award/goalie request](player-universe/real-data-feedback-04/WOOTERA-REQUEST.md). [Ten-game isolated pilot](player-universe/real-data-feedback-04/PILOT.md) passed replay/rollback; [production runbook](player-universe/real-data-feedback-04/PRODUCTION-RUNBOOK.md) prepared. Owner production-release approval received; [existing migration mechanism audit](player-universe/real-data-feedback-04/MIGRATION-MECHANISM-AUDIT.md) confirms Vercel build/owner API access without DATABASE_URL export. Production DDL/correction remain pending exact preflight/rollback gates; source gaps are accepted BETA limitations.

Current Player Universe maintenance: [Real Data Feedback03](player-universe/real-data-feedback-03/ACCEPTANCE.md): verified Game Stars, permitted portrait synchronization, scoped team logos and semantic Game Log.

Player Universe latest refinement: [Real Data Feedback02](player-universe/real-data-feedback-02/ACCEPTANCE.md), [Wootera proposal](player-universe/real-data-feedback-02/WOOTERA-INTEGRATION.md).

Player Universe operational scope: [PHM competition/season catalog and progressive historical preparation](player-universe/production-private/PHM-SCOPE-EXPANSION.md).

Last reviewed: 2026-11-10. This is a **navigation index**, not a guarantee that every tool is fully deployed. Check the actual code, links and configuration before claiming readiness.

| Area / tool | Read first | Notes |
| --- | --- | --- |
| Control Center / application map | [CONTROL-CENTER](../docs/CONTROL-CENTER.md) | Shared app registry under `public/control/registry.js`; PHM and HERO domains share implementation. |
| Media / Social Studio | [MEDIA-STUDIO](../docs/MEDIA-STUDIO.md), [STUDIO-ORGANIZATIONS](../docs/STUDIO-ORGANIZATIONS.md) | Games, insights, editing/export flows; maintain organisation/language scoping. |
| Game Center / game reports | [GAME-CENTER](../docs/GAME-CENTER.md) | Read existing GameSummary and event pipeline before changing report logic. |
| Insights / Příklepy / archive | [INSIGHT-TYPES](../docs/INSIGHT-TYPES.md), [PRIKLEPY-ROADMAP](../docs/PRIKLEPY-ROADMAP.md) | Distinguish current rules from roadmap ideas. |
| Sponsors | [SPONSOR-LAYER](../docs/SPONSOR-LAYER.md) | Shared HMS sponsor data; distinguish original assets, crops and placements. |
| Broadcast / OBS | [BROADCAST](../docs/BROADCAST.md), [MEDIA-MAPPING](../docs/MEDIA-MAPPING.md) | Avoid breaking browser-source URLs or published media mappings. |
| Live Show Control | [SHOW-CONTROL](../docs/SHOW-CONTROL.md), [SHOW-CONTROL-LIBRARY](../docs/SHOW-CONTROL-LIBRARY.md) | Audio, TTS and match events; existing public aliases must continue working. |
| Game Day / match reminders | [GAME-DAY](../docs/GAME-DAY.md) | Differentiate social preview output from team-specific reminder delivery. |
| Registrations | [REGISTRATIONS](../docs/REGISTRATIONS.md) | Access controls matter: registration/payment data can include personal information. |
| Operations / staff and finance views | [OPERATIONS](../docs/OPERATIONS.md) | Explicit permissions, per-organisation rules and payment side separation. |
| All Stars | [ALL-STARS](../docs/ALL-STARS.md) | Check API beta versus historical sheet-based generator. |
| Team comparison | [TEAM-COMPARISON](../docs/TEAM-COMPARISON.md) | Organisation-scoped comparison tooling. |
| Playoff players | [PLAYOFF-PLAYERS](../docs/PLAYOFF-PLAYERS.md) | Existing configuration/public output. |
| Shared sports UI conventions | [Results, typography, dates and badges](../docs/HMS-SPORT-UI.md) | Rules and reusable assets for new components. Applied to Player Profile; existing unrelated applications remain unchanged. |
| Player Universe / Player Intelligence | [PHM internal rollout](player-universe/production-private/PHM-INTERNAL-ROLLOUT.md), [Real Data Feedback #01](player-universe/real-data-feedback-01/ACCEPTANCE.md), [Production owner-only release checkpoint](player-universe/production-private/CHECKPOINT.md), [V2c.1 visual polish and production readiness](player-universe/v2c-achievements/polish-readiness/ACCEPTANCE.md), [V2c.1 Hall of Glory / Achievement Engine](player-universe/v2c-achievements/ACCEPTANCE.md), [V2c.0 Players page/navigation](player-universe/v2c0/ACCEPTANCE.md), [V2b Preview polish](player-universe/v2b/polish/ACCEPTANCE.md), [V2b Hockey Analytics](player-universe/v2b/ACCEPTANCE.md), [Master roadmap](player-universe/MASTER-ROADMAP.md), [design/development workflow](player-universe/DESIGN-PRINCIPLES.md), [Profile visual feedback](player-universe/profile-feedback/ACCEPTANCE.md), [Protected real-data pilot](player-universe/real-pilot/ACCEPTANCE.md), [V2a implementation and formulas](../docs/PLAYER-UNIVERSE-V2A.md), [V2a references and hosted acceptance](player-universe/v2a/ACCEPTANCE.md), [V1 implementation and validation](../docs/PLAYER-UNIVERSE-IMPLEMENTATION.md), [product](../docs/PLAYER-UNIVERSE.md), [data audit](../docs/PLAYER-UNIVERSE-DATA-AUDIT.md), [architecture](../docs/PLAYER-UNIVERSE-ARCHITECTURE.md), [V1 baseline](../docs/PLAYER-UNIVERSE-V1.md) | Production #97: PHM owner-only real-data profiles via existing management; public Player Universe disabled. Standalone fix #98 is merged/deployed. Real Data Feedback #01 is a separate review branch/isolated Preview: semantic metrics, prepared charts, verified venues and time-limited owner sessions; production promotion still requires approval. Organization-scoped recorded career profiles, publication controls and Site Builder widget. V2b adds four opt-in Hockey Analytics modules (H01–H06), with explicit venue-metadata and goalie-evidence gates. V2a adds six opt-in shared performance modules; hosted acceptance evidence is linked from the feature guide. Production deployment is separate. Existing game-specific Player Card contracts remain unchanged. |
| Photo tools / archive | [PHOTO-PICKER](../docs/PHOTO-PICKER.md), [HMS-FLICKR-API](../docs/HMS-FLICKR-API.md), `photo-archive/` | Verify photo archive implementation state from files; do not assume production readiness. |
| Virtual Camera | [VIRTUAL-CAMERA](../docs/VIRTUAL-CAMERA.md) | Camera signalling/control is independent of a specific HMS game. |
| Public portal / embeds | [PUBLIC-PORTAL](../docs/PUBLIC-PORTAL.md), [GAMES-EMBED](../docs/GAMES-EMBED.md) | Check iframe, routing and CORS/security behaviour before modifying. |
| Organisational configuration | [STUDIO-ORGANIZATIONS](../docs/STUDIO-ORGANIZATIONS.md) | Never infer organisation identifiers from names or substitute PHM credentials. |

## Cross-cutting references
- `README.md` — repository purpose and common commands.
- `VERCEL_SETUP.md`, `vercel.json` — deployment and routes.
- `public/organization-catalog.js`, `src/app/organizations.js` — organisation catalog/registry described in the feature documentation.
- `src/`, `api/`, `public/`, `test/` — verify behaviour here before editing.

## Scope convention for each new task
Use a fresh Codex task for a distinct feature or bug. Provide: **Outcome**, **Context** (links to 1–3 relevant docs), **In scope**, **Out of scope**, **Acceptance criteria**. Do not paste entire previous chat logs. At completion, update only documentation affected by the implemented change.

## Documentation hygiene
This directory (`project-docs/`) is for developer reference. The existing `docs/` directory may also serve static demo content; avoid moving or replacing assets there without checking build scripts.

Image infrastructure maintenance: [V1a–V1c review package](image-reliability-v1/README.md) — diagnostics, image proxy cooldown/single-flight and Social Studio loader pilot, with captured production baseline. V2–V4 remain unimplemented.
