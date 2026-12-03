# PHM internal production rollout

## Superseding PHM public-access authorization

On 2026-12-03 the owner requested PHM profiles without sign-in, superseding the earlier owner-only restriction for these reads. The production environment remains the same. `HMS_PLAYER_PUBLIC_ORGANIZATIONS=PHM` opens the native directory and standalone profile/achievement reads for PHM only, using existing per-player publication/portrait grants. Other organizations retain the prior mode; the global `off` switch remains a kill switch. Administrative/import/preparation mutations still require credentials. Existing Site Builder, widget and portal configurations are unchanged.

The explicit `publish-prepared` operator operation grants at most50 previously unconfigured, fully prepared identities per request, checks shared resource pressure, requires explicit publication/portrait approval and never changes an existing publication row (including hidden players). Future identities remain unpublished until an operator grants publication. Revocation continues through the existing publication policy. Public requests remain SELECT-only and cannot prepare data or trigger historical retrieval.

The reported player-link failure was reproduced: the same prepared profile returned200 with a clean scope and400 with `seasonId=undefined`. Shared URL serialization now excludes absent selector values, clearing a filter deletes the key, and standalone/profile entry points recognize legacy `undefined`/`null` sentinels. Other malformed IDs still reach strict server validation; widget locks and organization boundaries remain authoritative.

Bounded ranking preparation now verifies season/competition/team ownership against existing canonical games and requests one complete official table per role, instead of traversing unrelated directory/branding sources. Every returned team must belong to the verified canonical season; incomplete/foreign source populations still fail closed. No computed substitutes for official rankings are introduced. Publication/env rollback: remove the PHM public allowlist first, restoring existing owner-only access without deleting prepared data; preserve prior deployment `dpl_AsB7TbTroFhW9Z9nF9CcAPLzbq41`. No migration.

Owner authorization: deploy approved Real Data Feedback #01 and prepare all eligible PHM players from existing canonical data. PR #99 is deployed as `e881fab4e48df1a0511effe4d57cc027ac6c4c84`. No new environment, paid service or schema migration. Public Player Universe remains disabled.

The first production batch restored five prior profiles and prepared five additional people, including goalies: 6.03 seconds wall time, four API calls, conservative SQL upper bound150. The initial materialized population was748 identities/2,640 facts, all pending the new model version. These figures are not a complete PHM census. The owner separately approved campaign caps of20,000 SQL operations,15 active minutes,250MB processed and$0.25, with immediate stop on any cap or resource pressure.

## Normal owner experience

`/players/phm` reuses the native shared player directory and full profile renderer, with persistent search, named season/competition/team filters, URL state and back/forward. Individual `/players/phm/<uuid>` pages stay clean, shareable and private. The existing Control Center sign-in establishes the same eight-hour Secure/HttpOnly organization-bound owner session. Search does not import history or prepare a profile. No Site Builder publication/configuration is enabled or changed.

## Operator workflow

POST `/api/players?org=phm&action=population` requires the dedicated **owner bearer**; read-only browser cookies/shared admin credentials cannot execute it. Supported bodies:

- `{operation:"inventory"}`: canonical season coverage, eligible/prepared/pending/unavailable counts and shared DB size/active/blocked-session observations. No writes or HMS calls.
- `{operation:"bootstrap",seasonId:"<owned uuid>"}`: at most five existing finished games. Existing canonical refresh function performs changed-data-only updates. Private checkpoint in the existing `hms_tool_instances` namespace `player-preparation` persists the cursor with revision checks; no DDL/publication.
- `{operation:"players",seasonId:"<owned uuid>"}`: select at most five dirty/missing-version identities from that season; prepare all their **already materialized** recorded contexts through existing Player Intelligence/Achievement Engine. Generations and expiring leases persist pending work across restarts. Changed projections only are rewritten. Failures/backoff remain explicit rather than repeatedly rebuilding the organization.
- `{operation:"rankings",seasonId:"<owned uuid>",role:"skater|goalie"}`: existing verified official-ranking preparation, up to four source requests. No historical game retrieval. Unsupported eligibility stays unavailable.

Each batch reports actual SQL query/transaction counts, serialized rows/parameters processed, SQL/wall timing and upstream count. The server stops a batch at100 SQL operations/20 seconds/20MB and refuses work above20 active DB sessions or a lock wait exceeding3 seconds. The operator runner additionally persists campaign totals **before** dispatching requests, reserves the worst case for interrupted requests, and enforces the approved total caps. These serialized-byte measurements are processed volume, not exact provider billing bytes; CPU/CU billing is reported separately from cost estimates.

Current-season preparation comes first. Existing older canonical seasons are inventoried separately; no full-history HMS backfill is implied. Source coverage, goalie appearance/shot attribution and optional awards remain independently nullable. Prepared-only owner rankings retain a verified source-generation snapshot beyond the old five-minute cache TTL and show its as-of time; any canonical generation change invalidates it. Public behavior retains the original TTL.

## Incremental operation and safety

Existing finished-game imports/corrections already dirty affected generations and achievement jobs transactionally. The post-commit hook now selects only affected identities, retaining the existing at-most50 statistic updates and adding at-most50 achievement identities in five-player batches/15 seconds. Failures never fail the canonical import; dirty work persists. The existing daily pregame-ranking tick supplies a small residual five-player statistics/achievement drain and current-season official snapshots for both roles. Its schedule, original result, existing captures and publication behavior are unchanged; Player Universe failures are isolated. No module polling or new scheduled job.

Operational rollback: retain deployment `dpl_JC46vN5dH9TPrqx12fkEyBNHaDTV` for pre-feedback rollback and the #99 deployment for rollback of this population workflow. Stop the operator runner first. Application rollback does not delete canonical data, checkpoints or prepared facts; model versions keep mismatches unavailable until explicitly re-prepared. Existing publication/domain/OBS settings and automations must not be edited. Public activation remains a separate authorization.

Final achievement artwork/badge collections, premium Hall polish, Player Cards, Social Studio card integration, Broadcast Spotlight and advanced Player Intelligence remain deferred in the master roadmap. This release adds operational usability, not another feature phase.

## Measured transport optimization

The first instrumented five-player production batch used33 SQL transactions and3,748,074 serialized bytes in688ms server time, with zero upstream requests. This exposed repeated identical projection bodies for filter combinations selecting the same facts. To fit the existing approved campaign budget, write transport now sends each identical body once, plus its context/scope bindings. PostgreSQL reconstructs exactly the same cache rows in the existing atomic generation-guarded statement. No read contract, model version, statistics, schema, publication or stored-scope behavior changes. Occurrence evidence remains untouched. Full regression:738 tests; an actual PostgreSQL round-trip test verifies exact reconstruction for distinct, missing and null scopes and more than10× reduction on repeated bodies. Production resource/byte savings are measured separately rather than assumed from that synthetic test.
