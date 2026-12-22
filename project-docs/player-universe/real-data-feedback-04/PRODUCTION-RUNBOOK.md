# Migration 015 and bounded correction — proposed production procedure

**Owner production-release approval received; execution pending successful preflight.** Audit/pilot accepted, including explicit BETA limitations for awards, historical coverage and unresolved HMS source data. Freeze the reviewed PR commit, migration checksum, deployment, tenant/game/identity manifest, preimage package and spend limit. [Existing-mechanism audit](MIGRATION-MECHANISM-AUDIT.md) corrects the earlier access diagnosis: use the existing Vercel production build/server context and owner API; no locally exported DATABASE_URL is required. Do not execute the local-only pilot script against production; it has no such mode.

## 1. Freeze scope and establish preimages

Use the private ten-game manifest as the maximum outer scope. Retain case IDs from `PILOT.md`; use actual server-verified EUCHL organisation UUID, never the isolated pseudonym. Start with **one unambiguous PHM canary**, then the other approved unambiguous cases, serially. Cases 4/6/10 remain quarantined for complete personal stats until detailed source events/active flag are reconciled. A roster observation is not permission to award GP. No new game may enter the manifest during execution.

Before a write, record:

- Reviewed Git SHA, migration file checksum, deployed previous application/build ID, database branch/project/region/plan/current maximum CU and baseline 15-minute CPU, memory, query latency/errors, queue sizes and unrelated worker activity. No infrastructure size increase is included. Stop if current maximum exceeds the cost assumptions below.
- Server-side organisation/season/game ownership, FINISHED state, source identity/score and collection counts. Capture one fresh metadata response per selected game, allowlist sporting fields, hash and keep privately. Stop on changed source or ambiguous assignment; do not use aggregate official totals to assign a keeper. Baseline official/prepared comparison must be freshly captured for the same stable IDs and exact season/team scope.
- In a consistent read-only snapshot, capture the **actual** `pg_get_functiondef('player_intelligence_refresh_game(uuid)'::regprocedure)`, exact game `event_snapshot`/updated time, affected game facts, all affected identity states/generations, achievement jobs/source generations, current modules/projections/occurrences and policy/publication rows. Include ownership, canonical goalie rows, any rankings in changed scopes, and transaction snapshot/time. Encrypt/access-control the preimage package outside Git; test it is readable. Scope all queries by tenant plus manifest IDs; no full database dump is necessary.
- The affected identity set is the union of existing facts/roster and source-flagged keeper additions. Freeze that list before preparation, separately per tenant. Read-only inventory of **all existing facts for those identities** is needed because career caches include games outside the ten corrected games. Those other game records must remain unchanged. The isolated run had 229 affected identities with only the ten-game sample history; this does not certify the size of their real production careers.
- Preflight cap: ≤250 affected identities, ≤20,000 total historical fact rows across them, ≤2,000 rows per identity, repository payload ≤4 MB per module preparation call. If exceeded, stop and propose a smaller reviewed identity/game canary; never silently truncate a career or extend the budget. The engine's larger hard bounds are not permission to use them.

Pause overlapping **repair/preparation** work through the existing operator scheduling controls for the approved IDs; do not change cron configuration or disable unrelated services. Establish a single operator lease in the operation ledger. Every step must verify saved source/postimage/generation before proceeding. If concurrent normal game updates prevent a consistent snapshot or CAS, stop; no forced overwrite. Keep current HMS Extras publication policy unchanged throughout this phase.

## 2. Deploy reviewed application and migration

With the received release approval, use the existing production release process and current access policy. Its build gate can execute the approved DDL before application alias promotion; scoped data correction starts only after the new deployment passes read checks. Validate identity/route isolation and existing HMS Extras/legacy service smoke checks. Keep the prior deployment ID ready.

Use the established migration-014 production-build pattern (`scripts/build-media-client.js` -> dedicated fixed migration runner), with a new explicit 015 release marker and the existing server-side sensitive DATABASE_URL. The current short-links runner is hardcoded to 014: merging SQL alone does not execute 015. Implement/test the dedicated caller without adding an endpoint, credential or infrastructure. The existing Neon SSO SQL editor remains the previously proven alternative. 015 already contains BEGIN/COMMIT: execute that single transaction in a pinned session, or have the runner strictly validate/remove only its outer transaction envelope and use one provider transaction. Never nest BEGIN/COMMIT, split the function body or replay legacy files. Enforce lock_timeout=2s and statement_timeout=10s in that transaction. Stop on timeout; no retry loop. Capture actual function preimage before DDL and verify definition/checksum plus unchanged generations afterward. The build gate stops application promotion on error, but cannot undo already committed DDL/data; rollback preimages remain mandatory.

015 replaces only the existing refresh function. It adds `appearanceKnown`, projects verified individual PIM/shot evidence and retains uppercase-UUID roster facts. It creates no tables and performs no all-history UPDATE/queue operation. Check game/fact/state/job counts and sampled generations before/after DDL: **no data generation may change solely because of migration**. Failure here means restore the saved function and prior app before any correction.

## 3. Correct one owned game and prepare bounded identities

Use a private authenticated operator process importing the existing modules, with explicit SQL instrumentation/timeouts and the fixed manifest. Do not add a public endpoint, use visitor requests, season iterator, population bootstrap, unrestricted tick/drain or model-version bump. The existing generic evidence operation also syncs portraits; the statistical-only pilot instead uses this exact dependency facade:

```js
const receipt = await refreshPlayerGameEvidence(
  {id: verifiedOrganisationId},
  {seasonId: ownedSeasonId, gameIds: [approvedGameId]},
  {
    sql: boundedTenantSql,
    repository: {saveMetadata: async () => []},
    fetchPublicGameMetadata: async id => fixedVerifiedSourceFor(id)
  }
);
```

`fixedVerifiedSourceFor` serves only the captured, identity-checked sporting source for that exact game; reject another ID or revision. `boundedTenantSql` must enforce the ledger's manifest, time, call and byte limits before execution, preserve the existing compare-and-swap UPDATE and refuse any table/row expansion. Record `processed/changed/playerIds/rosterAdded`, pre/post snapshot hashes and source revision `hms-player-evidence-v3`. Re-read the postimage; `changed=0` is acceptable only if it equals the independently expected postimage. A lost CAS is a stop, not successful no-op. No retry without a fresh reviewed comparison. Stop after the canary for independent comparison before continuing.

Drain **only frozen IDs** returned/affected by that game, at most two per batch, using the existing repositories:

```js
await playerRepo.drain(orgId, {limit: 2, playerIds: pair});
await achievementRepo.drain(orgId, {orgCode, limit: 2, playerIds: pair});
```

Verify no failures/retries and equality of statistics generation/cached generation and achievement generation/source generations after each batch. Do not invoke achievement `resume` or organisation-wide drain. Known bench observations must not change actual-play streaks. Unknown gaps must still break verified streaks. Check career, season and team contexts, game log, five goalie milestones, Trophy Room, both maps and physical ICERINK site against the same facts. Check exact W/D/L in form; an unresolved personal draw stays unknown. Stars absent versus authoritative empty remain distinct.

Metadata correction updates evidence/facts and recovers omitted lineup observations; it **does not rewrite `goalie_game_stats`**. Therefore compare Game Report canonical rows separately. If a reviewed release must correct those stored rows too, first produce the dry-run diff from fresh authenticated detailed events through existing `normalizeHmsGame`/persistence, confined to the same approved games; back up all additional canonical rows and obtain approval of that concrete diff. Do not claim metadata correction alone fixed the old Game Report. Never use the stored conflicting EUCHL report as proof to move explicit keeper IDs. No geometry, TOI or substitutions may be invented. This second bounded step is not an implicit historical import restart.

Venue grouping needs only existing facts and registry mapping; never rename historical venue data. Ranking cache source generations can be invalidated by fact changes: refresh only reviewed exact supported changed scopes through the existing ranking preparer, or keep those panels unavailable until they match; don't expose stale rankings as validation. Record that scope list and include it in rollback preimages. If the set exceeds the approved budget, stop before publication.

## 4. Checkpoints, limits and stop conditions

Record one ledger receipt per migration/game/pair: tenant, approved IDs, source/pre/post hashes, changed/unchanged counts, recovered observations versus played appearances, SQL calls, encoded bytes, elapsed/CPU time, queue/generation agreement and remaining budget. Do not log credentials or registration fields.

| Limit | Forward procedure |
| --- | --- |
| Corrected games | ≤10, explicit manifest; first one-game canary |
| Source reads | ≤1 metadata GET/game, ≤4 MB/response; ≤10 GET after preflight capture; no history discovery |
| Preparation | ≤2 explicit identities/batch, serial; ≤250 total |
| Work batch | ≤100 client SQL calls, ≤20 s, no automatic retries |
| Forward run including verification/replay | ≤5,000 client SQL calls, ≤300 MB encoded SQL input/output, ≤15 minutes |
| Whole operation with rollback reserve | ≤10,000 calls, ≤600 MB, ≤30 minutes; stop forward at 80% of its limits |
| Concurrency/health | Stop on ownership/source/CAS mismatch, stale generation, failed job, unexpected queue growth, SQL timeout, >2× baseline read latency for two samples, CPU >70% for two samples, memory pressure or unrelated service errors |
| Estimated spend | ≤$0.50 total incremental compute/transfer/storage; stop forward at $0.40, preserve rollback reserve |

Budgets are proposed execution guards; the production wrapper must be reviewed and its abort paths tested with actual preimages before approval. The local-only runner is executable evidence, **not an approved production wrapper**. At the final forward checkpoint, repeat the same manifest: all ten eligible snapshots must be unchanged and no generations/jobs may churn. Hash comparison should occur in SQL and return scoped digests rather than transporting every module. Inspect private diffs only on mismatch. Monitor the operation and existing hosted read endpoints during and after; local timings are not hosted p95 evidence.

## 5. Cost estimate

Local measured correction+preparation: **1,761 client SQL calls, 17.48 MB**; full local rollback/reapply rehearsal: 7,457 calls, 83.88 MB, 16.716 seconds. Real career preparation is larger and network-bound; use the preflight caps and observe the canary before extrapolating. No paid resource has been created by this task.

Planning rates checked 2026-12-22: [Neon pricing](https://neon.com/pricing) lists Launch $0.106/CU-hour and Scale $0.222/CU-hour; confirm the actual contracted plan. For 0.25–4 CU active for 5–15 minutes, compute is approximately **$0.002–$0.222**. At the high planning bound, 4 CU × 0.25 h × $0.222 = $0.222. Do not assume database autoscaling is capped at 4 CU without checking it.

Repository region is `fra1`. [Vercel regional pricing](https://vercel.com/docs/functions/usage-and-pricing) lists $0.184/active CPU-hour, $0.0152/GB-hour provisioned memory and $0.60/million invocations. Example conservative hosted control budget of 60 CPU-seconds, 2 GB for 15 minutes and 250 requests is about **$0.011**. A local operator avoids those control-function charges; hosted read-only smoke requests still count. Waiting on SQL consumes memory duration, not active CPU. Included credits, VAT, build charges and account-wide usage are not inferred.

Expected incremental pilot order of magnitude: **$0.02–$0.25**, conditional on those caps, with a **$0.50 envelope including rollback**. Data egress is plan-dependent; verify remaining allowance and charge rate before execution, including backup storage/retention. This is a conservative planning estimate, not a quotation or measured production bill. If the actual plan, history/payload volume, compute ceiling or rollback reserve cannot fit, stop and revise the estimate/manifest; do not buy capacity silently. Query counts alone are not Neon billing units.

## 6. Rollback

Stop further work; keep BETA access closed/current policy unchanged. Compare **current postimages** to recorded operation postimages per game/identity/job/scope. Any concurrent source or generation change requires reconciliation; never overwrite it with an old preimage.

1. If DDL alone failed and no data changed, restore the saved actual function definition in one short transaction with the same timeouts, select it back, and restore the previous application deployment if needed.
2. For applied game corrections, restore only each approved game's `event_snapshot` using tenant/game/postimage CAS. Restore separately approved canonical row changes, if any, in the same owned-game transaction; the metadata-only path has none. Restore the saved function **before** explicitly refreshing those game facts through it. Do not restore an imagined fixture function from the isolated runner as the production function.
3. Refresh only those games' facts and prepare only frozen affected IDs in pairs, keeping monotonic generations. A genuinely new empty state may be removed only if it has no remaining facts and its state/jobs/policy still match this operation's postimage; otherwise stop. Never delete an identity/publication to make a count match.
4. Rebuild reviewed ranking scopes to their restored facts. Compare semantic content hashes of facts, overview, current-generation modules, achievement projections/occurrences and policy with the production preimage package. Ignore only operational generation/timestamp advancement and inaccessible older cache generations; these must not become readable. Restore no generation backwards. Verify unchanged other game/tenant/policy canaries, backlog and hosted read paths before resuming the paused repair work.
5. Record rollback completion, costs and any residual conflict. If semantics or generation agreement cannot be restored within the reserve, keep affected Player Universe access restricted and escalate the concrete difference. Never run a blanket DB restore, truncate caches organisation-wide, reset all jobs or restart history ingestion.

## 7. BETA decision

The owner accepted awards, historical gaps and unresolved HMS source deficiencies as BETA limitations. Keep ambiguous cases excluded from inferred allocation; they do not block deploying the other verified fixes. Operational acceptance still requires real production preimage/replay checks, hosted desktop/mobile/embed and cross-tenant reads, plus healthy cost/latency/backlog. Missing official awards, missing historical goal categories, substitution times and official split-game decisions stay unavailable. The real EUCHL bench example does not satisfy a claim of verified actual substitution. Broad BETA is **NO-GO at this checkpoint**; this plan makes the next controlled decision reviewable without authorizing execution.
