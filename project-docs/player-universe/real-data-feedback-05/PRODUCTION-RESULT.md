# PR120 production result — 24 December 2026

**Recommendation: GO for BETA under the approved reporting convention and known source limitations.** Production data validation passed; the operation ledger is closed. This cleanup deletes the temporary production writer and its build hook. Final cleanup deployment identity and smoke are recorded in [PR120](https://github.com/Wendaar/HMS-Insights/pull/120). [Machine-readable evidence](evidence/production-release.json) contains the measured counts and checks.

| Organisation | States | Pending | Existing games | Recovered lineup contributions |
| --- | ---: | ---: | ---: | ---: |
| PHM | 2,693 | 0 | 3,137 | 294 |
| EUCHL | 79 | 0 | 3 | 0 |
| BNHLH | 346 | 0 | 25 | 26 |
| Total | **3,118** | **0** | **3,165** | **320** |

There are 3,115 states with game history and three empty historical PHM states. Empty states are acknowledged once without nonexistent module scopes. All **180,480 performance projections and 89,152 achievement projections** carry the current rules; no old models remain. There were exactly **3,165 HMS source GETs**, shared by all participants of each game. Preparation used existing Neon data and sporting overrides. No historical game restart, canonical event reimport, migration015 replay or visitor-triggered repair occurred.

## Actual before/after examples

These are examples of the shared change, not a profile allowlist. Baselines come from the saved real-profile responses; final values were verified through actual production APIs.

| Hadrbolec, goalie career | Before | After |
| --- | ---: | ---: |
| Recorded appearances | 183; old verified-start UI hid the value | 192 |
| Saves | 4,672 | 4,878 |
| GA | 820 | 1,184 |
| SV% | unavailable | 80.47% |
| PIM | unavailable | 1.75 |
| Stars | 2 | 4 |

The nine additional goalie appearances were recovered from actual lineups in already imported games. His 20 December canary remains **27 SV /9 GA /1.75 PIM /0 Stars**. Urban's career remains 213 appearances and 50.75 PIM; recorded Stars increased from 11 to 15. His 2024–2025 season has three Stars, including a confirmed zero for HC Kosti.

## Verification

- Every organisation has zero pending preparation and zero pending source pages. Whole-population projection-version counts are current, rather than inferring completion from two good profiles.
- Fifteen actual profile/role samples across all three organisations reconcile overview, log, SV%, PIM/Fair Play, milestones and Trophy Room. Separate public checks exercised Hadrbolec, Urban and Berka.
- HMS Extras exact-name search opened the correct profile. Desktop1280/mobile390 checks passed without JS errors or horizontal overflow. Historical ICERINK resolves to the same physical site as Škoda Icerink.
- Canonical game snapshot/venue, publication-policy and published-tool invariant checks passed. Environment, domains and public portal configurations are unchanged. Cron paths/schedules remain unchanged; Vercel correctly replaced their deployment host during deployment.
- The final product suite passes **849/849 tests**. Before removal, the temporary operator's additional authorisation/reservation/receipt tests also passed. Permanent regressions retain empty-state convergence, missing active-module repair, tenant/scope boundaries and read-only production smoke.

The operator paused after detecting repeated selection of two empty historical states. The module-completeness predicate was corrected, regression-tested and deployed; only the remaining states resumed. Earlier save-attempt counters were inflated by those acknowledgements and are not unique-profile totals. Final counts above come from database versions and pending counts. The unknown in-flight reservation was retained.

## Accounting and rollback

The approved run `30afa35a-6088-4d8c-a8ec-906c40b9ec8c` is closed. Conservative logical accounting is **3,470,864,147 bytes (3.47 GB)** against a 6 GB forward allowance, with the separate **4 GB rollback reserve untouched**. This includes a 250 MB deployment/verification allowance and a retained 20.2 MB unknown-response reservation. It is not a wire-level transfer invoice.

The conservative infrastructure estimate is **USD1.8261**, below the USD2 forward estimate guard and USD3 total envelope, with USD1 rollback contingency untouched. Provider billing data was unavailable for this range; this figure is operational accounting, not a confirmed invoice. No plan upgrade or new paid service was introduced.

Protected source-page preimages/postimages and exact-postimage rollback guards remain available in existing storage. Original canonical events/facts were retained apart from verified missing lineup inserts. Independent rankings, original published editorial awards, identity/portrait permissions and unrelated tools were preserved. The [runbook](SYSTEM-ROLLOUT.md) describes scoped source restoration and bounded semantic re-preparation; no broad rollback was executed.

## Known source limitations

These are field/player exception entries, not counts of wholly broken profiles. A game can appear in more than one reason group. Existing known values were retained where the new source could not be bound safely.

| Organisation / source reason | Entries | Distinct games within reason |
| --- | ---: | ---: |
| PHM — ambiguous source player | 83 | 3 |
| PHM — GameStars unavailable | 136 | 6 |
| PHM — penalty duration unavailable | 47 | 44 |
| PHM — game identity mismatch | 1 | 1 |
| PHM — player role/team mismatch | 24 | 24 |
| PHM — missing lineup position for recovery | 115 | 94 |
| BNHLH — penalty duration unavailable | 1 | 1 |

EUCHL has no transport/binding exceptions in this run. Its known named-goalie-event contradiction with the owner's account of who played remains a source issue; consistent parsing does not prove a real substitution. No individual attribution or position was invented.

Four Hadrbolec Stars are currently source-backed in the recorded history; the owner's reported six remain unreconciled. Games outside existing imports, unavailable Official HMS Awards, TOI and missing spatial data were not manufactured. Lineup membership counts as an appearance; missing individual goalie counts use the approved team fallback, including both listed keepers. These reporting rules do not certify physical playing time.
