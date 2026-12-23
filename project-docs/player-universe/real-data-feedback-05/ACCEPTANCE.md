# Real Data Feedback 05 — recorded goalie statistics

Owner feedback after production PR119 supersedes its strict participation requirement for Player Universe reporting. This increment preserves the current design, routes, organisation isolation and shared Player Intelligence/Achievement Engine. Implementation and isolated real-data replay are complete; this document does not claim a new production deployment.

## Reporting convention

- An existing lineup contribution counts as one appearance, including a listed backup. The UI says **Starty**, not **Ověřené starty**.
- Recorded saves, GA and penalties do not require the newer optional event-proof envelope. Save percentage is 100 × saves / (saves + GA), using recorded totals; a zero denominator remains unavailable.
- A Game Star in the source adds one. An explicit empty GameStars list means zero. A missing field is not fabricated as zero.
- Owner explicitly accepted team totals for **both** listed goalies when individual attribution is missing. Complete individual event assignments take priority. Source-refreshed facts retain `goalieStatisticsBasis` so this convention can later be corrected without losing its provenance.
- Fair Play, form, records, milestone paths and Trophy Room use the same recorded contributions. Time on ice is still not invented. Goal-location maps retain their separate explicit-attribution rule; no positions are invented.

## Confirmed defects

The profile cube could predate PR119 while the current game-log mapper applied its new proof filter immediately. Ales Hadrbolec therefore showed 4,672 saves and 820 GA in the overview but unavailable appearances, save percentage and log values. His stored cube reported `stale:false` despite not having been rebuilt under the stricter interpretation. Optional proof metadata had become a gate hiding existing data.

Historical GA could also be stored as zero because conceded events did not name the goalie. The bounded log/preparation join now uses the defending team's final score unless an individual source contribution is available. Goalie PIM is recovered from the player's canonical penalty events, independently of saves or participation proof. Missing Stars on previously imported games require source metadata correction, not a rendering substitute.

## Actual source comparison and isolated replay

The replay covers only the two reported people: 183 existing Hadrbolec goalie contributions and 51 Urban skater contributions in 2024–2025. Public source payloads were cached privately; no production SQL, writes, imports or prior seven-game corrections were performed in this increment. Shared production aggregation, application module selection and renderers were exercised with these facts in isolation. Context identifiers used solely by the local renderer fixture are generated test identifiers, not a production database restoration.

| Check | Production observation | Source-backed isolated result |
| --- | --- | --- |
| Hadrbolec career appearances | unavailable verified appearances; 183 lineup records | 183 appearances |
| Hadrbolec career SV / GA / SV% | 4,672 / 820 / unavailable | 4,717 / 1,162 / 80.2347338% under the approved team fallback |
| Hadrbolec career Stars | 2 from 101/183 covered contributions | 4 from 183/183 covered source game lists |
| Hadrbolec 2026–2027 PIM | unavailable | 1.75, one penalty on 20 December |
| Hadrbolec 20 December log | SV / GA / PIM hidden | 27 / 9 / 1.75, SV% 75% |
| Urban 2024–2025 Stars | unavailable in affected team breakdowns | Fanklub Lev Praha 2; Projektovy ustav 1; HC Kosti 0 |

Hadrbolec's four observed Stars also agree with the available official player-statistics tables for 2022–2027: 1 in 2022–2023, 1 in 2023–2024 and 2 in 2025–2026. The owner's recollection of at least six is **not yet reconciled**. This replay does not claim a complete lifetime history or manufacture the other two. Goalie statistics tables omit Stars; the player statistics table includes Stars for these same player IDs.

The latest official season reconciles by team: Kosti 12 GP / 315 SV / 93 GA / 1.75 PIM; Prague Pigeons 1 / 23 / 5 / 0; Traverzaci 1 / 30 / 6 / 0. Historical official GP and totals may differ from the accepted lineup/team reporting convention; official percentages above 100% in an old season are not copied as valid calculated rates.

## Implementation and validation

- Overview and breakdown use recorded appearances; game logs stop masking existing numbers. The overview computes percentage from the displayed saved/conceded totals.
- `player-recorded-fact.js` supplies one shared bounded SQL expression to the paged log and both preparation repositories. Public requests remain SELECT-only and do not fetch historical HMS data.
- Existing protected population `evidence` operation accepts one explicit player plus one existing owned game. It can repair just that fact, without changing game snapshots, other players, portraits, publications or schema. Dry-run returns before/after and stable preimage hashes; writes and restoration require a matching preimage. Replay does not dirty the generation again.
- Seven new regression cases cover both-keeper fallback, individual priority, source binding/missing historical position, zero versus absent Stars, real PostgreSQL log/preparation reconciliation, and scoped dry-run/apply/idempotence/rollback/isolation.
- Full suite: **837/837 passed**. Desktop 1280px and mobile 390px actual shared renderer replay: no JS errors or horizontal overflow; numeric overview, populated log, form, milestone paths, records and Fair Play.
- Earlier strict evidence tests remain for event attribution/maps. Reporting expectations were updated explicitly to the owner's new lineup convention.

An isolated PGlite replay also prepared all 234 contributions with the actual repositories, shared SQL, module selection and Achievement Engine. Recorded preparation/read metrics were 28 queries / 3,684,919 bytes for the goalie and 17 queries / 1,017,253 bytes for the skater. These are isolated fixture measurements, not production billing or a guarantee about the size of existing projection backups.

Raw source responses, sporting identities in fixtures, screenshots and operator journals remain in the private acceptance directory outside Git. No production migration is needed; migration015 is not rerun or edited.

## Controlled release and remaining gate

New production promotion and data scope must be accepted separately from the already completed PR119 seven-game release. Proposed first data scope is exactly these two reported people / 234 existing contributions, not a restart of historical ingestion.

1. Record current deployment and profile generations. Preserve the affected prepared projections using the existing controlled snapshot mechanism before any production preparation.
2. Deploy the reviewed code. No one-off migration build variables and no schema changes.
3. Use protected `population/evidence` with one `gameIds` entry, one `playerIds` entry, its owned `seasonId` and `dryRun:true`. Persist each before/after/hash receipt privately before mutation.
4. Canary: Hadrbolec's 20 December game. Apply with `expectedFactHash` from the receipt, then prepare only that player via the existing explicit `population/players` operation. Verify log 27 SV / 9 GA / 1.75 PIM and consistent generations.
5. Continue only the frozen 234-contribution manifest, one source GET per request, maximum 100 SQL / 20 seconds / 20 MB per batch. Keep a durable completed ledger; do not repeat already applied facts. Prepare the two identities once at the final checkpoint and verify the table above plus source-backed zero Stars.
6. Measure actual transfer/preparation size in the dry-run/preimage phase before approving the remainder. The previous PR119 1.25 GB operation is complete and its accounting/reserve must not be silently reused for this new scope. No new spend or large refresh is implicitly authorized by this document.
7. Rollback one affected fact by sending its private `restoreFact` preimage with `expectedFactHash` equal to the current postimage hash. A concurrent change rejects restoration. Restore the code deployment and prepared snapshots where required for exact previous behavior. No rollback of unrelated PR119 games or publications.

Known limitations: source history outside these existing contributions remains incomplete; the six-Star claim remains open; team fallback can credit the same team GA/SV to two goalies by explicit owner preference. Goal locations and TOI are not inferred. Other pre-existing prepared profiles/modules require a separately measured controlled upgrade rather than a visitor-triggered historical scan.
