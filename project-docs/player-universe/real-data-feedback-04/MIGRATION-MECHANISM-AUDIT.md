# Existing production mechanisms — correction of the access diagnosis

2026-12-22, PR #119. **A locally exported DATABASE_URL is not required for production migrations or data preparation.** The previous access diagnosis overlooked the production build gate introduced for migration 014. No new DB account, secret, public SQL endpoint, infrastructure or credential handover is proposed. Release approval remains in effect; this investigation itself performed no production DDL or data correction.

## Migration history: evidence, not assumed consecutive execution

| Files | Established mechanism and evidence | Limits of the evidence |
| --- | --- | --- |
| 001–003 | [VERCEL_SETUP](../../../VERCEL_SETUP.md) instructs execution in the database SQL editor. | Documentation is not an immutable per-file execution receipt. |
| 004, both 005 files, 006–007 | Existing production schema was observed before the Player Universe rollout. The canonical persistence/import path also has narrow schema ensures for numeric PIM, event snapshots, extended insight constraints and pregame rankings in [postgres-repository.js](../../../src/infrastructure/postgres-repository.js). | Do not replay all legacy files. Both `005_extended_insights.sql` and `005_game_event_snapshot.sql` exist; a numeric range alone is ambiguous. |
| 008 | Reminder migration was explicitly excluded from the recorded Player Universe production release. | Its presence in Git is not proof of installation. No fresh full schema census was performed in this audit. |
| 009 | Official Closing remained separate/excluded; no 009 file is on the reviewed branch. | Never describe the production schema as all files 001–014 applied consecutively. |
| 010–013 | Owner browser SSO → existing Vercel/Neon SQL editor. [Execution checkpoint](../production-private/CHECKPOINT.md) records the pre-release manual snapshot and actual execution; [hash receipts](../production-private/evidence/migration-receipt.json) record commits on 2026-12-03. | SQL editor/SSO performed DDL; local rehearsal scripts did not execute it remotely. No password export was necessary. No production migration-ledger table was present in that census. |
| 014 | Explicit production build marker `[hms-short-links-release]` calls [migrateShortLinks](../../../scripts/migrate-short-links.mjs) from [build-media-client.js](../../../scripts/build-media-client.js). It uses the sensitive DATABASE_URL **inside Vercel**, executes a transaction with lock/statement timeouts and verifies uniqueness constraints; an error fails the build before promotion. [Contract](../../../docs/HMS-SHORT-LINKS.md). Introduced by `7fd948e`, tested by `c191f19`, released on main in `f319787` on 2026-12-08. | This is a fixed 014 runner, not a generic migration service or an exportable SQL connection. Ordinary builds and Preview do not activate that marker branch. A failed build blocks application promotion; it does not automatically undo a DB transaction that has already committed. |

There is no `.github` workflow directory in this checkout. `vercel.json` specifies `node scripts/build-media-client.js`; therefore the relevant migration workflow is the existing Vercel build, not a missing GitHub Actions runner. The existing Vercel CLI integration-resource commands inspect/connect/manage resources; their installed help exposes no general SQL execution command.

## Existing protected data operations

The production owner credential is already held in local DPAPI custody and used by the existing task-local `production-release.mjs`/`playerCall` operator tooling. It is not DATABASE_URL and is not printed or passed through chat.

The [players handler](../../../src/web/players-handler.js) already accepts owner-bearer POSTs for explicit `bootstrap`, `drain` and `prepare-achievements` IDs. In owner operation mode, `drain` and `prepare-achievements` receive only the supplied IDs. Sending a pair retains the approved two-identity work unit even though the endpoint allows up to five. Cookie-only requests and ordinary visitors cannot run these mutations.

The existing [population operation](../../../src/app/player-population.js) provides resource/generation inventory, pressure checks, SQL/byte/time metrics, one-game `evidence` correction and ranking preparation. The [source correction](../../../src/app/player-source-sync.js) uses tenant/game/season ownership, snapshot CAS and affected-ID receipts. Historical Feedback03 execution used that protected evidence operation; it did not obtain DATABASE_URL locally.

Two boundaries matter for this release:

- `population.players` selects pending players by season; it does **not** accept an explicit frozen-ID filter. Do not copy the older Feedback03 season-drain loop into this seven-game repair. Use explicit-ID actions or add the narrow filter to the existing bounded operation; do not broaden the population.
- The deployed evidence path also calls `saveMetadata` for portrait synchronization. The isolated pilot supplied a statistical-only no-op facade. An identical production rehearsal requires that facade in the server-side release runner or a small explicit statistical-only option in the existing operation. Do not silently include unrelated portrait writes.

## Fresh live verification — performed, no writes

The existing owner bearer successfully returned `authorized:true` through production `/api/players?action=access`. The same existing operator then ran `POST /api/players?org=phm&action=population` with `{operation:'inventory'}`. Despite POST transport, this specific branch performs three SELECTs and no mutation.

At **2026-12-22T22:19:28Z**, verified database `neondb`, role `neondb_owner`, one active session, zero blocked sessions. Inventory returned 2,689 eligible/prepared identities, zero pending/unavailable; three SQL calls, 1,307 encoded metric bytes, zero HMS requests, about 6.01 seconds client time. This is a cold/small operational observation, not a capacity benchmark, scoped career census or proof that migration 015 is installed. [Sanitized receipt](evidence/existing-mechanism.json).

## Application to 015 and the approved correction

**Reuse the 014 production-build pattern for 015**, with a dedicated explicit release marker/runner and the existing Vercel server environment. Do not reuse the short-links marker or execute all migration files. No user-provided DATABASE_URL or new access path is needed.

The current PR contains the SQL for 015 and the isolated rehearsal, but **does not yet contain a production build caller for 015**. Merely merging PR #119 will not run it. The small runner must preserve the existing one-transaction DDL boundary, 2-second lock/10-second statement budgets, pinned artifact checksum, old-function preimage and no eager queue/data changes. Unlike 014, 015 already has BEGIN/COMMIT; do not nest or blindly submit those inside the 014 transaction wrapper. Verify the function definition and unchanged data generations after DDL, and retain an external execution receipt.

Then reuse existing owner-authorized preparation, constrained to the seven already frozen unambiguous PHM games and exact affected IDs. Start with original canary case 1. Cases 4/6/10 remain excluded from inferred allocation. Retain the approved budgets, statistical-only behavior, postimage CAS, explicit pair preparation, replay checks and rollback. There is no reason to introduce another application, endpoint or historical import.

The **remaining operational gap is precise preflight/rollback evidence**, not possession of DATABASE_URL. Existing public/operator inventory cannot read arbitrary `pg_get_functiondef`, obtain exact consistent game/identity/job preimages, restore snapshots, or establish the provider's current CU ceiling/recovery availability. The historical SQL/backup console can do these via existing SSO, but both browser/computer-use tools currently fail at process startup. A server-side preflight executed through the established production-build mechanism can cover SQL checks; it must also retain recoverable private preimages before any write. The migration-014 runner alone supplies none of that backup/control logic. Neither a green inventory nor a failed-build deployment guard replaces post-commit data rollback.

The 2026-12-03 provider observation was 0.25–8 CU; it is historical, not a current limit check, and cannot be substituted for the newer runbook's cost assumptions. No resource/plan limit was changed. Do not declare the remaining release gates satisfied on the basis of this mechanism audit.

The correct next execution path is therefore **existing Vercel production context + scoped preflight/backup → dedicated 015 runner → existing protected explicit-ID correction/preparation**, rather than requesting a connection string from the owner. Application promotion, DDL and data correction remain unexecuted at this checkpoint.
