# Player Universe — whole-system production rollout proposal

This replaces the previous two-person /234-contribution proposal. Read the [approved request](SYSTEM-REQUEST.md), [implementation/evidence](ACCEPTANCE.md) and [inventory](evidence/system-validation.json).

**Current state:** implementation and isolated validation complete; production data unchanged. The production-write build-hook activation was rejected by automatic approval review pending explicit owner approval for the system-wide release. This PR contains only the read-only inventory build hook. Do not execute worker operations indirectly to bypass that rejection. After approval, add/review the bounded activation wrapper through the established protected production execution mechanism. Do not request or export DATABASE_URL, change tenant permissions, create another service, add a cron, or run repairs from visitor traffic.

## Scope and proposed limits — require approval

- Existing-game population: PHM3,137 games /2,693 baseline profiles; EUCHL3 /79; BNHLH25 /346. Total3,165 existing games /3,118 baseline profiles. All their actual lineup members and all affected scopes are included. Recovered missing members can increase the count; preserve publication and portrait grants.
- No new historical game imports, canonical event reimport, migration015 replay or deletion of earlier successful PR119 corrections.
- Read each HMS source game at most once when its source/lineup coverage requires it; cache its compact mapped facts for everyone. Allow at most3,500 source GETs including bounded transport retries, then stop and report. Version/revision-bound complete games skip the fetch.
- Proposed whole-operation logical transfer limit **10 GB**: at most6 GB work/verification plus an untouched4 GB rollback reserve. Never spend the reserve to finish forward work. Meter SQL parameter/result and HTTP bytes conservatively; keep a durable cumulative ledger across requests/builds. A lost response retains a worst-case batch reservation.
- Per worker request: <=100 SQL, <=20 seconds, <=20 MB, <=1 upstream game response; prepare one identity by default, maximum two. One serial worker; no concurrent broad drains. Pause for >20 active database sessions, any blocked session older than3 seconds, failed CAS, repeated source errors, payload/history bounds or projected budget exhaustion.
- Planning estimate **USD0.50–2.00 incremental infrastructure**, proposed approval envelope **USD3.00**, including USD1.00 rollback contingency. This is an engineering estimate, not a provider-confirmed invoice or guaranteed charge. Recheck current account allowances/region/build rates during preflight. Existing paid plans and credits may absorb usage. No plan upgrade is authorised.

Sizing basis: broad actual-source pilot18.7 MB for249 short sampled histories; deep183-game goalie3.49 MB,51-game skater1.01 MB. Allow roughly1.5–4 GB forward preparation, source payloads and operational overhead, then the separate rollback reserve. Existing database3.13 GB is not downloaded/backed up once for every game. Source backups are compact before/after sporting-cache pages; existing facts/events stay in place. Derived projections have a semantic rollback by restoring code/source pages and preparing the previous rules again.

Billing depends on actual CPU, allocated-memory duration, database CU usage, build overhead and network transfer, rather than SQL query count alone. References checked for the estimate: [Vercel compute pricing](https://vercel.com/docs/functions/usage-and-pricing), [Vercel pricing](https://vercel.com/docs/pricing), [Neon plans and network transfer](https://neon.com/docs/introduction/plans). No pricing value is treated as an account-specific bill.

## Preflight

1. Verify PR head, tests, production deployment/aliases and published configuration hashes. Record access/publication invariants for every organisation. Never turn EUCHL/BNHLH public to run preparation.
2. Repeat read-only `recordedInventory` in the existing protected unaliased build context with explicit `HMS_RECORDED_PHASE=inventory`. It requires read-only repeatable-read transactions and10-second SQL timeout. Compare scope/resource growth with the table above; freeze run ID and source discovery cutoff.
3. Confirm code rollback deployment exists and each source page will retain its before/after backup before publishing changes. Verify scoped restore in isolation. Record a current provider recovery point if available through the existing integration; do not make a whole-database restore the normal rollback.
4. Install/review the approved bounded execution wrapper only after the release gate is resolved. It must enforce the whole-operation ledger/lease/limits above around the existing `preparePlayerPopulation` operations. Do not silently relax the limits of existing operators or use the completed PR119 ledger as a fresh allowance.

## Canary and whole-population execution

1. Promote the reviewed code after successful preflight. Legacy generation-consistent caches remain readable; their freshness exposes an old model until replaced. Profile/modules replace atomically. No automatic broad data write runs in an ordinary build.
2. Canary one owned existing game covering a goalie penalty and known counts. Hadrbolec's20 December game is suitable:27 SV /9 GA /1.75 PIM /0 Stars. Invoke the protected source worker for a controlled run/cutoff, record `backupSlug`, changed/added counts, metrics and all exceptions. Pass exactly one `gameIds` entry to select the canary. This mode does not advance the global source cursor; the subsequent whole-population pass starts normally and skips the now-current source cache.
3. Prepare the canary game's affected identities in bounded batches. Verify log/source equality, overview/module/Hall generation consistency, GP from lineup, calculated percentage, known-zero Stars and unchanged source snapshots/access grants. Do not interpret a partly upgraded career as complete at this checkpoint.
4. Continue `repair-source-page` to exhaustion for every scoped organisation, with a durable cursor and revision-bound source cache. Each call processes one existing game. Cache+missing-lineup insert+backup are atomic; unrelated existing facts are not rewritten. If `addedPlayerIds` is nonempty, immediately run `repair-players` for those IDs so existing players with newly recovered appearances are refreshed promptly. After failure, rediscover the saved cursor/source fingerprint rather than repeat a completed source write.
5. Run `repair-players` over **every** organisation until no eligible old-model/source-dirty identity remains. This operation is not season-limited. Prepare one identity per request initially; increase to two only if measured bounds allow. Do not repeatedly rebuild a career after each source game.
6. `repair-inventory` must show zero pending models and zero unprocessed source pages within the frozen scope. Source exceptions are separately counted and reviewed. All successful scopes must use the current overview/performance/achievement versions and source epochs. Report newly recovered identities and any excluded/retry-bound items explicitly.

Worker operations are existing dedicated-owner POST `population` actions where the tenant's owner scope permits them. Other configured tenants must use the reviewed trusted production context with their explicit server-owned configuration; do not expand HTTP owner/public access as a workaround. There is no new SQL API.

## Final acceptance

Verify actual players beyond the two examples: skaters and goalies, old/current seasons, transfers and multi-team careers, two keepers, draws, shutouts, penalties, positive/zero Stars. Check overview/breakdown, paged log, form, development, Fair Play, milestones/Trophy Room, opponents, Hockey World/ICERINK and HMS Extras on desktop/mobile. Spatial maps must still use actual attributed positions. Confirm legacy pages and published configurations unchanged.

Completion is the whole scoped population using the new rules, with concrete counts and source exceptions. A successful canary, two good profiles or green tests alone are insufficient. Preserve remaining live source updates through normal affected-player ingestion/preparation; do not add a visitor repair path.

## Rollback and safe stop

- Source-page preimages/postimages live in protected `player-preparation` backup records, keyed by run/game/fingerprint. `repair-rollback` takes `backupSlug`, restores only an unchanged postimage, and removes only exactly matching newly inserted lineup contributions. It locks/checks relevant facts; concurrent manual or source changes reject rollback without partial writes.
- To roll back semantics, restore the previous code deployment, restore source pages where required, and prepare the previous model in bounded batches. Existing canonical games/events and original facts were not replaced by the source cache. Preserve valid concurrent changes and publication/portrait settings.
- Stop before violating resource, transfer or estimated cost limits. Keep completed changes and the checkpoint; do not automatically undo correct data or start another full import. Diagnose remaining exceptions and revised measurements before proposing any expanded envelope.
