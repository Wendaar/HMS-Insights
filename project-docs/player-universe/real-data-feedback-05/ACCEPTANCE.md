# Real Data Feedback 05 — systemic recorded statistics

The approved [system request](SYSTEM-REQUEST.md) supersedes the earlier two-person rollout proposal. **Scope is every affected profile, organisation and season.** Hadrbolec and Urban are regression examples, not a population allowlist. PR120 extends the existing Player Intelligence and Achievement Engine; design, routes, publication/portrait permissions and organisation boundaries remain unchanged.

## Status

Implemented and isolated-validated: shared reporting policy; normal-ingestion mapping; detection and preparation of old models; resumable source-per-game repair; source-bound missing-lineup recovery; atomic overview/module publication; per-page backups and guarded rollback. **No production data repair or public release promotion has been performed for PR120.** The only hosted operation was read-only inventory on protected unaliased builds.

Production write activation was rejected by automatic approval review because a production build hook capable of system-wide database repair needs the owner's system-release approval. No such write hook was added, no alternate execution was attempted, and no cron was added to bypass the gate. The approved-scope production activation wrapper remains pending that approval. Existing protected worker operations and their isolated end-to-end execution are implemented; the [whole-system rollout](SYSTEM-ROLLOUT.md) specifies their use and limits.

## Root causes and correction

- Optional, newer goalie event-proof fields incorrectly became display/aggregation gates for recorded statistics. Old cubes and current log mapping could consequently disagree. Reporting now counts one lineup contribution as one appearance, without an additional proof requirement.
- Historical GA could be a technical zero because goals lacked goalie IDs. A single shared reporting mapper now uses individual event counts where available, otherwise defending-team totals. By explicit owner instruction the fallback applies to **both** listed goalies. Positive recorded saves survive a sparse historical timeline.
- Goalie PIM was incorrectly gated by participation or save evidence. Penalty processing now follows the player's actual penalties, preserving fractional minutes and known zeros independently.
- Stars were missing from earlier imported/prepared contributions. Real GameStars awards add one; explicit source absence adds zero. Missing source fields are not fabricated as zeros. One revision-bound sporting cache serves every player in a game; raw source responses are not stored in it.
- Generation equality alone did not identify obsolete calculations. Overview, performance and achievement model versions now change; preparation checks the model plus source generation. Legacy compatible caches remain readable with stale status during the controlled upgrade.
- A profile and its modules were written separately. Their replacement is now one guarded PostgreSQL statement, including model/source generation checks and obsolete-scope cleanup. Concurrent changes cannot publish half-updated modules.
- Post-import preparation had PHM-specific handling. Configured organisations now reuse the same affected-player statistics and achievement preparation with their own organisation code. No access grants are expanded.

`recordedPlayerFact` is shared by overview aggregation, performance, achievements, hockey summaries and paged logs. Both ordinary ingestion and the operator source adapter use it. The SQL context contains compact counts, not another analytics engine. Save percentage is 100 × summed saves / (summed saves + summed GA); zero denominator stays unavailable. Form, W/D/L, shutouts, records, Fair Play, milestone paths, Trophy Room and arena visits follow the same recorded contributions. Positions still require actual attributed source events; team-count fallback never creates fictional goal locations or TOI.

## Whole-system inventory

[Sanitised evidence](evidence/system-validation.json), captured read-only on 2026-12-23. All baseline states matched their cached generation, but **zero** carried the new reporting model. This demonstrates why generation equality was insufficient.

| Organisation | Existing profiles | Existing games | Performance projections | Achievement projections |
| --- | ---: | ---: | ---: | ---: |
| PHM | 2,693 | 3,137 | 171,421 | 83,803 |
| EUCHL | 79 | 3 | 1,700 | 0 |
| BNHLH | 346 | 25 | 6,670 | 0 |
| Total | **3,118** | **3,165** | **179,791** | **83,803** |

PHM includes six imported season scopes spanning 2022–2027 and a secondary competition. The original source-coverage query identified at least 1,891 games needing missing Stars/penalty metadata. The final discovery predicate also checks authoritative lineup completeness: its upper bound is all 3,165 existing games. It does not import missing historical games. Correctly source-bound, complete games are skipped. Newly recovered actual lineup members can increase the baseline profile count; they are inside the existing-game scope, not a hardcoded two-player exception.

## Actual data and software validation

- **846/846 regression tests passed.** Nine additional systemic cases cover population convergence across seasons/identities/tenants, missing-lineup recovery, normal ingestion, model/source CAS races, exact-postimage rollback, sparse historical saves, a canary that never advances the population cursor, configured non-PHM imports, production activation fail-closed behavior, and early source-stream cancellation. Earlier strict attribution tests remain for spatial maps, independently of reporting eligibility.
- Isolated actual-source replay: **249 people / 282 contributions / 10 games / three organisations**. PHM178, EUCHL50, BNHLH21. All sampled profiles prepared; overview/log counts reconcile; zero transport/binding exceptions in this sample. Source mapping ran once per game (10 reads), rather than once per person. Three missing lineup contributions were recovered. Canonical game snapshots remained byte-for-byte unchanged.
- That broad replay measured 2,826 SQL client queries and 18,699,283 logical bytes, maximum batch 11 SQL / 334,217 bytes. These include operator preparation/inventory calls and are not provider billing.
- A separate deep-history replay of 234 contributions verifies the reported Hadrbolec/Urban cases. Hadrbolec preparation/read validation: 14 SQL / 3,486,902 bytes; Urban: 14 SQL / 1,008,601 bytes. Both histories use actual source facts; context-only fixture IDs do not claim a production database restoration.
- Desktop1280/mobile390 shared renderer checks passed without JS errors or horizontal overflow. Numeric overview, populated log, form, records, milestones and Fair Play were exercised.

Examples in the recorded sample: Hadrbolec183 appearances, 4,717 saves, 1,162 GA, 80.23%, PIM1.75, Stars4. His 20 December game is 27 SV / 9 GA / 1.75 PIM. Urban2024–2025 has two Stars for Lev Praha, one for Projektovy ustav and zero for HC Kosti. These are sample/current recorded-history results under the accepted fallback, not hardcoded targets or claims of complete lifetime history. The existing EUCHL source still contains individually named goalie events conflicting with the owner's account of who actually played; the replay does not claim a verified substitution or repair that source contradiction by guessing. The owner's recollection of six Hadrbolec Stars remains unreconciled; available observed 2022–2027 tables/game lists show four.

## Operational contract and limits

The source worker operates on existing owned games, one source response per request, and retains a durable run/cutoff/cursor. Sporting overrides are bound to organisation, game and canonical revision. Cache writes and recovered lineup facts commit together, with before/after backups in existing protected tool storage. Existing canonical facts are preserved; only genuinely missing source-bound contributions are inserted. Replayed completed pages perform no source fetch or generation change. Source exceptions retain a retry deadline; unavailable Stars, durations and saves are counted explicitly instead of being called complete.

The preparation worker selects **all** outdated identities across seasons, one or two per bounded technical batch. It is not limited to two identities overall. The rollout completes source pages first, accumulating added lineup identities, and then prepares each remaining stale identity once; only the canary is prepared early. It does not rebuild each player's career after every source game. Existing source/achievement epochs and leases protect concurrency; no new schema, public SQL endpoint, scheduler or manually supplied DATABASE_URL is required.

The [efficiency review](SYSTEM-ROLLOUT.md#efficiency-review-and-technical-go) distinguishes database-only preparation from selective HMS metadata completion, documents the current bundled-cache granularity and preserves independent caches. All baseline models are old, but the game count is an upstream upper bound, not a mandatory download count. Presentation changes do not invalidate data; ordinary data corrections remain limited to affected players. This review changed the operational plan/documentation only and performed no new production audit or data write.

Remaining gates are production activation/whole-system budgets and final hosted all-scope validation. Genuine missing fields, role/team contradictions, changed source game identities and history bounds are recorded as concrete exceptions. They cannot silently be called complete. Historical games outside the existing imports, unavailable Official Awards/TOI and the open six-Star discrepancy are not manufactured by this repair. The final report must distinguish successful upgrades from source and mapping exceptions.
