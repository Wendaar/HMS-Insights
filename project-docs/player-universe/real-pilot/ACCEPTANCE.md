# PHM Real Data Pilot — protected acceptance

Updated 2026-12-02. Stacked on PR #89 → #88 → #87. Main remains an ancestor; all dependencies are open and mergeable at review. Closing #82 reserves migration 009; Player Intelligence 010 and Performance 011 remain compatible. This pilot adds no migration.

[Protected pilot directory](https://hms-insights-preview-3dnjt6xli-wendaar.vercel.app/_acceptance/real-pilot.html) · [PHM Management](https://hms-insights-preview-3dnjt6xli-wendaar.vercel.app/control/apps/player-profiles?org=phm) · [PHM Site Builder](https://hms-insights-preview-3dnjt6xli-wendaar.vercel.app/control/apps/public-portal?org=phm) · [Preserved DEMO hub](https://hms-insights-preview-3dnjt6xli-wendaar.vercel.app/).

Use Vercel Authentication (wendaar / hms-insights-preview), then the privately delivered **PHM Preview code**. Eight new profiles remain unpublished and portraits withheld. Every data request additionally requires the existing organization bearer check. A code is never placed in URL or browser storage. Each iframe independently requires it. All existing DEMO profiles and PHM/EUCHL/V2A portal content remain unchanged.

## Private evidence boundary

Actual player names/UUIDs, direct subject URLs, named statistical reconciliation, per-game provenance, screenshots and unredacted acceptance evidence are intentionally **outside this public repository**. They are delivered to the owner in the task-local `work/player-universe-acceptance/real-pilot/acceptance-package/`, with credentials separately in `real-pilot/ACCESS.txt`. They are also reviewable through the protected hosted directory. Publishing the PR is not authorization to publish these player profiles or screenshots.

The runtime manifest is a private build input, not a tracked fixture. `scripts/acceptance/stage-real-pilot.mjs` validates a strict 6–10 subject sporting allowlist and stages it only into the explicit isolated Preview artifact after environment checks. It rejects duplicate identities, extra personal fields and population expansion. The existing task-local deployment wrapper injects that manifest; ordinary production builds do not include the pilot pages. No privileged production credentials are used.

## Real inventory and limits

| Category | Observed evidence |
| --- | --- |
| Expected career | Unknown; never marked complete. Older seasons, actual participation/TOI and portrait grants are not established. |
| Available public inventory | One PHM 2026–2027 published season; 806 scheduled fixtures, 327 finished at inventory time; official tables and a complete team directory. |
| Existing imported reuse | Two real reports in isolated Preview remain intact. Their teams do not overlap the selected four-team window, so they are not duplicated in the new set. No privileged production database inventory was performed. |
| Bounded preparation | Dry run: at most 40 reports, batches of five, per-call timeouts and checkpoints. All 40 public reports responded; 39 usable, one quarantined. |
| Sporting source reads | 7 inventory/probe + 80 report/optional-Star + 2 diagnostic + 2 official refresh = 91. Operational deployment/publication hash checks are separate. No historical retrieval occurs on profile reads. |
| Selected subjects | Eight protected profiles: more observed history, productive scorer, two-team identities, goalie, one-game sample, higher PIM and recorded clean games. Owner identity verified by supplied UUID and sporting records, not name matching. |
| Canonical population | Full game facts create 408 private background identities; only eight subjects appear in the pilot directory. No synthetic facts are mixed into those IDs. |
| Missing cases | Multi-season/extensive complete careers and approved real portraits unavailable. A one-game seasonal row is not a verified rookie classification. Large synthetic totals remain covered by preserved regressions. |

## Shared computation and independent reconciliation

The preparation-only public-report adapter validates game UUID/state, published season/competition, date, exact scores, home/away UUIDs and complete PHM directory ownership. It retains only sporting allowlists and withholds portraits/private registration/contact/DOB/recognition data. Public per-game Stars must match the report population and team; the excluded game's public lineup and report disagree about an awarded subject. The whole game remains quarantined; no Star is silently reassigned or source edited.

Reuse canonical `persistAnalysisPostgres`, transaction locks, contribution triggers, generation invalidation, bounded drain, persistent projections and the same V1/V2a calculation model. No real-player analytics fork. Identical prepared input fingerprints skip replacement; replay leaves generations unchanged. Checkpoints make batches resumable. Source errors/404 never mean verified deletion.

Independent source-row and canonical-SQL reconciliation passes for all eight subjects. It checks sums, precise chronology including same-day games, last-five output, clean/point streaks, record maxima, seasonal P/GP, opponent grouping and milestone invariants against cached modules. Eighteen exact player/team official comparisons yield four matching observation/count results and fourteen bounded subsets, with zero unexplained differences. Matching counts do not prove complete season/history. Official populations are 1,657 skater/team and 172 goalie/team rows; scoped official values are never added to canonical history.

## Module coverage

| Module | Supported / partial / unavailable |
| --- | --- |
| Identity | Verified sporting identity and latest recorded team, real logos/colors, initials fallback. No approved portrait or biography claims. |
| Context | Recorded competition/season/group/phase/team hierarchy and transfers; only one real season available. |
| Career overview | Distinct recorded lineups, known scoring/PIM or recorded goalie events. Expected career null; always partial. |
| Rankings | Separately sourced exact-season/team official ranks and qualified exact-stint goalie rates. No career rank. |
| Historical breakdown | Recorded season/team partitions, not complete career history. |
| Game Log | Stable keyset paging and verified report IDs; source reports retain detailed event evidence. |
| Current Form | Real last 5/10/20 output, Stars, results, recorded streaks and qualified comparisons. Sparse data remains neutral. |
| Milestones | Recorded metric-specific adaptive targets; no official honors/full-career claims. |
| Personal Bests | Recorded game/season/streak maxima and source ties, not all-time career records. |
| Development | Counts/P/GP, months and rolling windows; one seasonal point and explicit gaps/partial coverage. |
| Fair Play | Source-known fractional skater PIM, penalty-free denominator and recorded continuity. Canonical goalie PIM unavailable; no behavioral score. |
| Opponent DNA | Stable opponent UUIDs, known output/results, minimum sample three. Empty real comparisons at smaller samples are correct. |

Goalie report saves/GA have recorded-event attribution. Public lineup membership does not prove a verified appearance, complete attributed shots, individual wins/shutouts or actual TOI. Pooled SV%, GAA/60, verified appearance milestones, individual wins/shutouts and goalie productivity DNA remain unavailable. Official exact-scope rates may appear separately in Rankings when existing validation permits. No synthetic eligibility, inferred GP×60 or averaged rates.

The canonical transfer is intentionally minimal; detailed penalty event minutes were not retained, so those details must be checked in the original cited report. Career coverage, source collection coverage and attribution are distinct.

## Functional, visual and performance acceptance

**692/692 full regression tests**, including four new adapter/manifest checks. **47 hosted checks**, zero browser exceptions. All eight real profiles and six modules render; season/team contexts, exact-scope Rankings, CS/EN, keyset paging, actual protected iframe, management and Builder draft save/preview pass. Every new profile remains unavailable publicly. The temporary PHM widget draft is restored and never published. Existing portal content, synthetic projections and production state match baselines. Used temporary automation bypasses were revoked; anonymous Preview requests again receive Vercel Authentication.

| Hosted operation (200 reads each; four workers) | Server p50 / p95 | Client p50 / p95 | Max JSON | SQL | HMS |
| --- | --- | --- | --- | --- | --- |
| Protected profile | 96.9 / 120.8 ms | 153.8 / 233.3 ms | 3,983 B | 1 | 0 |
| Six-module skater batch | 196.2 / 285.5 ms | 249.9 / 361.8 ms | 15,802 B | 2 | 0 |
| Six-module goalie batch | 196.4 / 261.6 ms | 245.5 / 361.6 ms | 8,773 B | 2 | 0 |
| Six-module one-game batch | 192.4 / 201.2 ms | 243.2 / 357.3 ms | 9,237 B | 2 | 0 |

Ten additional concurrent reads pass. One observed process-cold request: 1.347s client / 114.4ms handler, one SQL read, zero HMS calls. Initial browser rendering uses three data requests; browser asset bytes and actual EXPLAIN ANALYZE/buffer plans are retained in the private evidence package. No twenty-boot/DB-resume percentile or physical-device lab is claimed.

Collection took 28.6s; canonical preparation 14.9s for 39 games / 1.22MB sanitized input; projection drain 187.1s for 408 private identities (~459ms mean per identity including SQL, not an individual percentile). Whole isolated database allocation grew 33.81MB, including indexes and physical allocation; this is not per-player billing or a new service. Table/index sizes include existing DEMO data and are recorded separately. The dry-run storage figure was an estimate, not a measured cost.

Desktop 1280px, tablet 768px, mobile 360/390px and a narrow actual iframe were inspected. Real diacritics/team logos/colors, sparse and unavailable states are preserved. Approved card hierarchy and V1 shell are unchanged. Necessary visual adjustments only: constrain the new pilot directory select on mobile and wrap the Czech Fair Play center label inside its ring. Real portraits and complete large real careers remain untested because source permission/coverage is absent. Named desktop/mobile/screenshots stay in the private acceptance package.

## Future cadence and rollout prerequisites

After separate authorization, reuse game.finished/game.updated ingestion, atomic replacement/invalidation and bounded drains. Monitor dirty lag and failures; resume durable retries with the existing one-minute delay. Start with controlled manual catch-up, then consider explicitly bounded overlapping recent-game inventories and infrequent closed-season checks. Authoritative evidence is required for deletions; partial lists/404 are never tombstones. No job is installed here.

Before production: review #87/#88/#89/pilot in order, authorize rollout separately, rehearse 009/010/011 on compatible staging, verify actual coverage/publication/minors/media policies, operate/monitor drains and complete cold/DB-resume/capacity gates. Historical expansion needs an approved read-only integration or explicitly authorized sanitized sporting export for selected UUIDs: stable game IDs/revisions, owned contexts, roster role proof, G/A/PIM and optional attributed saves/GA, actual TOI units, goalie participation/win/SO proof and official tables. Exclude registrations, contacts, exact DOB and recognition data. Portraits require a separate grant. No privileged production credentials in Preview.

No production migration, deployment, configuration change or merge; no HMS write, paid service creation or V2b. Stop for owner acceptance.
