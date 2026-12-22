# Controlled isolated pilot — PR #119

This checkpoint supersedes the earlier proposed-pilot gates in [ACCEPTANCE.md](ACCEPTANCE.md). **Isolated rehearsal PASS; broad production BETA remains NO-GO.** No production SQL, migration, deployment, publication or historical recalculation was performed. The next controlled release is specified in [PRODUCTION-RUNBOOK.md](PRODUCTION-RUNBOOK.md).

## Sources and limits

Exactly **10 real finished games** were replayed into a fresh local PostgreSQL/PGlite database: nine PHM and the owner-supplied EUCHL game. This is a sporting-data replay with deliberately reproduced legacy missing evidence, **not a production database clone**. Direct production snapshot access was unavailable; production preimages remain a mandatory release gate. EUCHL uses a distinct, explicitly local tenant pseudonym, never a production identifier. Raw Lineups/private mappings stay outside Git.

The final manifest capture used 20 public GETs, 655,488 bytes. Prior bounded discovery was separate: 48 GET/2,695,574 bytes, 123 GET/4,752,041 bytes and six EUCHL GET/178,484 bytes; it found no verified real split-game appearance. The local rehearsal itself makes **zero upstream requests**; its 30 metadata loads reuse the cached manifest across correction, replay and reapplication. Do not equate discovery calls, manifest capture, metadata loads and SQL calls.

The owner clarified that HMS has no starting-keeper/substitution timeline. A unique lineup keeper is the default for otherwise unassigned saves/concessions; explicit event keeper IDs take precedence. Positive attributed saves establish participation. No save means no credited GP/W/SO. Two flagged keepers without assignable events remain ambiguous. An inferred ID retains provenance and is re-evaluated if the source lineup changes.

## Real cases and results

Case numbers correspond to the [sanitized executed evidence](evidence/pilot-summary.json). IDs/names and source assertions remain in the private manifest. Baseline verified values were unavailable because the replay deliberately removes legacy proof; the numeric report comparison below is separately labelled.

| Case | Real source | Verified result after correction |
| --- | --- | --- |
| 1–2 | PHM 16/12 and 13/12/2026, penalized goalie B | 20 SV/6 GA and 22 SV/4 GA; PIM 1.75 each; losses retained; no clean-game credit. |
| 3 | PHM 10/12/2026, goalie C | 13 SV/0 GA, one SO and one Star; the opposing keeper's own Star remains independent. |
| 4 | EUCHL 11/12/2026, owner-confirmed Pimentel active; McNeil/Pavesio on bench | Pimentel participation proven by his eight named saves; complete SV/GA, W/SO withheld. McNeil gets no verified appearance/result/SO; Pavesio gets no goalie appearance. Opponent's 34 SV/6 GA remain individual. |
| 5 | PHM 03/04/2026, historical Škoda ICERINK | Source venue ID/name retained, physical site `phm-icerink` verified through prepared Hockey World. The empty save collection gives no played credit to either roster keeper. |
| 6 | PHM 13/09/2026, missing goalie row | Two same-team flagged keepers; 27 saves/6 concessions have no individual ID. Restore lineup observations, withhold individual participation/shots/W/SO. |
| 7 | PHM 07/09/2026, missing goalie row | Unique flagged goalie B plus 35 unassigned saves/5 goals: 35 SV/5 GA, one verified appearance and one Star. |
| 8 | PHM 24/11/2026, partial assignments | B's 9 named +23 unassigned saves become 32 SV/0 GA; one SO and one Star. Unknown penalty duration remains unknown PIM. |
| 9 | PHM 15/09/2026, partial assignments | B's 12 named +12 unassigned saves and three unassigned concessions become 24 SV/3 GA. |
| 10 | PHM 11/10/2026, draw | Two same-team flagged keepers; 24 saves unassigned. B's two named concessions alone do not prove play; his personal draw/shots stay unknown. The opponent's verified draw remains available. |

### Official/prepared discrepancy resolved by cause, partly repairable

The live prepared goalie B profile and complete prepared log agree: 23 lineup observations, 510 SV/92 GA, generation 452, `stale:false`. The official exact-season table totals 25 GP, 631 SV/106 GA. This is **not an aggregate-versus-facts cache lag**. Compare stable team IDs, not changing team names. Some candidate missing games had B playing as a skater and were correctly excluded.

| Team partition | Official minus prepared | Established cause | Safe allocation in pilot |
| --- | --- | --- | --- |
| Soldiers | 35 SV/3 GA | Partial unassigned events in cases 8–9 | +35 SV/+3 GA |
| Caesars | 1 lineup row, 35 SV/5 GA | Missing flagged keeper row, case 7 | One recovered played appearance; +35 SV/+5 GA |
| Winter Foxes | 1 lineup row, 51 SV/6 GA | Missing row case 6 plus unassigned saves case 10; both have two flagged keepers | No individual allocation without source clarification |
| Total | 2 lineup rows, 121 SV/14 GA | Mapping/preparation gaps plus ambiguous source | 70 SV/8 GA safely attributable; 51 SV/6 GA unresolved |

These are source-delta decompositions, not a claim that the full corrected production profile now totals any new number. In particular old case-10 GA cannot be counted as verified output without positive participation evidence. The pilot adds six roster observations across all players; these are **not six played games**.

### EUCHL conflict is preserved, not repaired by invention

The owner identifies Pimentel as the only active keeper in [this game](https://prod.hms.wootera.net/org/euchl/games/36D61490-CF7C-11F1-8A60-9FE2900C32A4). Current public lineup and read-only live Broadcast agree that only Pimentel is flagged on that side. The stored Game Report nevertheless assigns McNeil 22 SV/4 GA and Pimentel 8 SV/0 GA. The current public live contract does not expose detailed goalie event IDs, so it cannot establish whether those stored assignments are stale or erroneous upstream. The repair preserves explicit IDs, revokes unsupported McNeil eligibility and withholds Pimentel's false solo shutout. It does not silently move 22 saves/four goals. This is a real bench regression case, **not verification that two keepers actually played**. Actual split attribution remains synthetic-tested; official split-game W/SO rules and TOI remain unavailable.

## Executed proof and costs

`scripts/player-evidence-pilot.mjs` accepts only an explicit 1–10-game finished manifest and always creates a fresh local database. No remote DB mode exists. It uses existing persistence, migration 015, source correction, shared repositories, Player Intelligence/performance and Achievement Engine; it does not introduce another analytics engine.

Executed sequence: seed legacy sporting baseline → prepare → apply 015 → correct ten games → prepare explicit identities in batches of two → replay (all ten unchanged) → restore old function and exact snapshot preimages with CAS → prepare → compare baseline semantics → reapply and compare corrected semantics. Facts, overview, **current-generation** modules, achievement projections and occurrences match. Old-generation module rows are intentionally excluded exactly as the serving repository excludes them; generations never move backwards. Initial rollback diagnostics caught ten inactive cache scopes before this serving-equivalent comparison was made explicit. This is a semantic rollback proof, not byte-for-byte restoration of the whole database.

The run covers 229 affected identities, exactly ten stored games and an unchanged foreign-tenant state canary. Statistical-only dependency injection writes no portraits or publication policy. All source golden assertions, ICERINK mapping, replay, rollback and reapplication pass. Budget guards: ≤100 client SQL calls/20 seconds per work batch, ≤20,000 calls/750 MB/10 minutes for the entire local rehearsal.

Final local measurement: **7,457 client SQL calls, 83,881,106 bytes, 16.716 s** for setup, baseline, correction, multiple verification passes, rollback and reapplication combined. Migration 0.878 ms locally. One correction pass is 30 SQL/827,913 bytes; its preparation is 1,731 SQL/about 16.65 MB. SQL bytes are encoded parameters plus returned rows, excluding driver framing, setup DDL and statements inside triggers/functions. They are not provider-billed queries or a hosted performance benchmark. Earlier full-projection verification transferred 735 MB; SQL content hashes and a targeted alias check reduce that overhead to 83.9 MB without omitting active projections. Production has a separate, smaller operation budget and preflight history bound.

Regression coverage includes default attribution and revocation, explicit event precedence, ambiguous flags, bench participation, unknown save coverage, missing roster recovery/Stars, uppercase roster UUID retention, PIM, all five goalie paths and pilot population/tenant guards. See the latest [regression evidence](evidence/pilot-regressions.json); earlier 820-test/browser evidence remains historical. No UI, URLs, tier thresholds or global model-version bump changed.

## Release recommendation

Proceed to review and the controlled production preflight, **not broad BETA opening**. Migration/application deployment and the bounded production correction still require the separate release approval requested by the owner. Before BETA GO: obtain exact production preimages and hosted resource measurements, execute the approved manifest with rollback readiness, resolve or explicitly exclude the three source-conflicted cases (4/6/10), and verify hosted desktop/mobile/embed plus generation agreement. A scoped PHM BETA can accept explicitly unknown historical data only after those exclusions and coverage labels are approved. Do not claim complete careers, official split-game decisions, awards or invented goal positions. [Wootera requirements](WOOTERA-REQUEST.md) remain open.
