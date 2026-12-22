# Player Intelligence — proposed architecture and contracts

Status: design, not implemented. See [product scope](PLAYER-UNIVERSE.md) and [verified evidence](PLAYER-UNIVERSE-DATA-AUDIT.md). All new tables/URLs/types below are proposals. Existing PostgreSQL/Neon, server application and deployment remain the host; no additional database, worker service or continuous polling is justified by V0.

## Existing foundation and gaps

`processFinishedGame` already fetches/normalizes HMS, validates expected organization, analyzes and transactionally replaces games and cascading child rows. `persistAnalysisPostgres` serializes writes with a per-game advisory transaction lock. Event snapshots deduplicate identified events and preserve collection availability. Existing backfill pages accept at most ten games (default five), continue after individual failures and expose `nextSkip`. Webhook supports `game.finished` and `game.updated`; it does not implement `game.deleted`. There is no verified revision-order rejection or complete deletion reconciliation.

The repository already has `DATABASE_URL`, normalized sporting tables, persistent `hms_tool_instances` for publication/configuration, in-process official statistics/cache coalescing, a bounded season index and existing manual import workflows. Reminder/pregame-ranking crons are specialized, not a general player synchronizer. Photo discovery is browser-triggered. Do not repurpose those jobs to scan every player's career.

Use the existing normalized tables as canonical facts. Existing game IDs are globally primary-keyed; **do not change these public contracts in V1**. New profile queries always join/filter `games.organization_id`; new identities use `(organization_id, player_id)`. Reject an existing canonical game whose source organization changes instead of moving it between tenants. Do not treat possession of a player UUID as ownership proof.

## Data flow

```mermaid
flowchart LR
  H[Owned HMS integration] --> I[Existing import and bounded backfill]
  I --> G[PostgreSQL canonical game facts]
  I --> Q[Durable dirty scopes in same transaction]
  O[Official tables via shared transport] --> R[Scoped official projection cache]
  G --> A[Player Intelligence aggregation]
  Q --> A
  A --> C[Persistent versioned public projections]
  R --> C
  P[Profile and media publication policy] --> C
  C --> U[Player Profile and widget]
  C --> S[Social Studio adapter]
  C --> B[Broadcast Spotlight adapter]
```

The diagram includes proposed dirty-scope/cache records; none are added in V0. Begin with controlled aggregation commands tied to existing authenticated import/backfill execution. A bounded authenticated drain can run after committed imports. Add a scheduled drain on the existing deployment only if measurements show backlog cannot meet freshness goals; first document retries/runtime and obtain the implementation's normal configuration review. Public GETs never initiate historical imports.

## Minimal proposed persistence

| Record / table | Key and contents | Purpose |
| --- | --- | --- |
| Existing `games`, child sporting rows, `detected_priklepy` | Existing keys retained | Canonical facts; no second mutable copy of every event |
| `player_intelligence_state` | PK org/player; monotonic `generation`, public visibility state/policy revision, last aggregation time; private provenance refs | Org-scoped identity index and invalidation root, not a biography master |
| `player_intelligence_dirty` | Unique org/player/scope hash/model version, generation, attempts, lease expiry, retry-after | Durable coalesced recomputation; records cannot disappear on process restart |
| `player_intelligence_cache` | Unique org/player/normalized-scope hash/role/model version/policy revision, generation, JSONB public projection, source/refreshed/expires timestamps | Persistent totals/rank references and module summaries; bounded retention, no raw HMS payload |
| Official scope cache (same cache infrastructure with separate record kind) | Org/owned scope/role/source version, as-of, expiry, coverage, validated public rows or ranking projection | One table per scope, shared by all players; avoid storing R rows per player |
| `player_history_coverage` | Org/season or bounded date range/source; inventory revision, expected/imported/usable counts, cursor, exclusions, last successful check | Distinguish history not imported from true empty history |

Names are provisional. Confirm query plans and scale before splitting tables further. Existing `hms_tool_instances` should retain publication settings/drafts under a dedicated environment-isolated namespace; it is not an efficient per-player event ledger. Reuse its repository/CAS patterns, not one organization-wide JSON blob for career statistics. A small additive migration is justified for indexed invalidation/cache/state, not another database. Do not add a generic queue platform.

For V1 public policy, persist org defaults plus explicit player publication state in the existing configuration infrastructure or the state table, with a policy revision. Default new profiles to unpublished until authorized organization publication. Existing public game reports remain governed by their own existing contract; a new profile hide setting must not falsely promise global removal from unrelated legacy endpoints.

Later add effective membership evidence and public media grants only when the upstream source/publication process is defined. A gallery grant needs org/player/photo, approved usage surfaces, credit/license, approver, optional expiry, revocation and revision. Keep recognition/review evidence private. Avoid collecting biometric/registration payloads to power public profiles.

Indexes to evaluate with EXPLAIN: existing player/game history indexes plus `games(org, played_on DESC, game_id DESC)`, profile state org/player, dirty work retry/lease and generation, cache exact key, coverage org/season. A player-game participation view can union skater rows, goalie rows and valid snapshot roster IDs, deduplicating player/game/role and keeping evidence types. Materialize/index only if JSON roster scans violate log budgets; do not make a per-request full-history JSON expansion the long-term log design.

## Aggregation, correction and deletion protocol

1. Authenticate organization and verify `/organization` identity/catalog ownership using existing patterns. Fetch the game using server-only scoped configuration. Record the previous player IDs, teams, scopes and generation before replacement. New scope parameters are never trusted from the browser.
2. In the existing game transaction/lock: replace canonical snapshot and child rows, capture union of old/new affected players and scopes, bump their generations and upsert dirty records. Removing a player or changing a game date/team/phase must invalidate the old context as well as the new. Correction to canceled/non-finished state requires a defined removal/reconciliation path because the present finished-only processor rejects it.
3. Recompute from canonical distinct games for a bounded dirty scope; never blindly increment counters on repeated imports. Exact replay with unchanged normalized fingerprint may skip aggregation; a changed game replaces its contribution. Simple sums may later use stored per-game contribution differences, but ordered streaks and rank populations require explicit affected-scope replay. Scope totals are projections of canonical facts, not sums of overlapping cached scopes.
4. Publish cache only with generation compare-and-swap. If facts changed during computation, retain dirty state and retry. A crash after import leaves durable dirty records; a stale worker must not overwrite a newer projection. Scope ranking caches are invalidated for all impacted peers, not only the corrected player.
5. Deletion is **new work**: accept a verified tombstone or a successful authoritative bounded inventory comparison, preserve tenant proof and invalidate former participants before removing/marking facts. One missing page, API error, 404 without confirmed semantics or a truncated response is not a deletion. Deleted facts must stop contributing to counts, logs, badges, search and exports generated afterwards. Previously downloaded files cannot be recalled.
6. Use per-org/season cursor/date bounds, retries with backoff and stable inventory snapshots/overlap when possible. `changedSince` is a client-supported filter, not evidence that all deletions appear there. If HMS offers no stable cursor/revision, rerun overlapping windows, compare IDs and report synchronization uncertainty. The existing offset cursor alone can skip shifting list entries; never mark career coverage complete solely because one page returned fewer records.

Backfill V1: select explicit org/season/date range; dry-run counts first, import batches <=5 by default/10 max, reuse transport timeouts and 429 handling, checkpoint successes/failures, resume idempotently. Total G games cost approximately list pages + 4G HTTP reads before retries, using current pipeline. Optional public enrichment failure must not invalidate core game import. Apply per-run HTTP/runtime budgets and return continuation before serverless timeout. No API credentials, raw private responses or secrets in progress logs.

## Cache correctness and freshness

Normalize UUIDs, explicit career/season mode, absent/null scope semantics and role before hashing. Include org, player, full scope, model/rule version and visibility revision. Authorization/ownership and publication checks happen **before** warm cache access. Career context is a new resolver; current `widgetContext` always chooses one season, so do not pass career into it and accidentally get a seasonal default. Resolve owned season inventories then validate each selected group/phase/team.

In-process LRU/coalescing stays an accelerator. PostgreSQL projections survive instance restarts. Proposed official refresh TTL is 5 minutes for active-season profile read models; preserve the existing 60-second transport behavior for legacy consumers. Imported-fact changes invalidate by generation immediately. Historical closed-season TTL can be 24 hours with correction invalidation. Do not cache failures as empty results.

Serve stale sporting projections for at most 15 minutes only when policy is still valid, with `stale: true`, last success and reason. Visibility/media revocation is never stale-servable. Public responses initially use `Cache-Control: no-store`; no shared CDN caching until policy purge is verified. ETags may support private revalidation with policy checks; an unchanged statistics hash must not produce 304 for a newly hidden profile. No unconditional profile polling: context selection, explicit refresh and on-demand modules trigger reads. Broadcast can reuse its bounded reader rather than spawn a profile poll per layer.

Freshness metadata distinguishes source fact time, import time, aggregation time and latest successful coverage inventory. A current import timestamp is not proof of full history. Coverage has `expected`, `observed`, `usable`, `excluded`, `unknown` and basis/date range. Unknown expected count remains null. Explicit empty collections can be zero only with trustworthy recording policy; missing collections remain null.

## Proposed versioned API

Reuse existing server/API dispatch and Universal Widgets transport. Do not create another deployment. New route aliases and their local/Vercel parity are implementation work, not live API claims.

| Proposed GET | Response / bounds |
| --- | --- |
| `/api/players?org=...&action=search&q=...&seasonId=...&cursor=...` | Public visible named players in validated scope, 20/max50; minimum 2 query characters, bounded prefix/token search, no entire private directory |
| `/api/players?org=...&action=contexts&playerId=...` | Owned visible contexts with labels, observed date coverage and lock constraints, paginated seasons if >50 |
| `/api/players?org=...&action=profile&playerId=...&range=career|season&...` | Small `PlayerProfileV1`, excludes full log/photos/events; `range=season` requires seasonId; career rejects incompatible single-season child constraints unless explicitly selecting that subset |
| `/api/players?...&action=module&module=rankings|overview|form|dna|...` | Allowlisted module enum, independently versioned output; unavailable for unimplemented modules, bounded data |
| `/api/players?...&action=games&cursor=...&limit=20` | Keyset log, max50, signed cursor bound to org/player/scope/role/generation; stable `(played_on, started_at, game_id)` order; changed generation returns 409 restart |
| `/api/players?...&action=photos&cursor=...` | Later grant-filtered paginated projection, max20, credit and allowed display URL only; never forwards protected archive response |
| `/api/widgets?action=player-profile&org=...&playerId=...` | Same profile provider/DTO, not a second computation path; server-resolved published constraints |

Public errors: 400 malformed/incompatible scope, 404 unknown org/player or not public (no existence disclosure), 405 wrong method, 409 expired/conflicting cursor, 429 bounded load limit with Retry-After, 503 storage/upstream unavailable when no usable projection. Known profile with incomplete import returns a partial DTO; valid empty scope returns an explicit empty module. No raw exception text. Management publication uses existing protected/CAS pattern, not public GETs.

```json
{
  "schemaVersion": 1,
  "modelVersion": "player-intelligence-v1",
  "identity": {"playerId": "<uuid>", "name": "<public name>", "portraitUrl": null, "number": null, "position": null, "teamBasis": "last-recorded"},
  "scope": {"organisationId": "<uuid>", "range": "career", "competitionId": null, "seasonId": null, "groupId": null, "phaseId": null, "teamId": null, "role": "skater"},
  "generation": 12,
  "policyRevision": 3,
  "overview": {
    "appearances": {"value": 8, "state": "partial", "basis": "recorded-lineups"},
    "goals": {"value": null, "state": "unavailable", "basis": "imported-games", "reason": "unknown-event-coverage"}
  },
  "coverage": {"expected": null, "observed": 8, "usable": 7, "excluded": 1, "complete": false, "basis": "imported-history"},
  "freshness": {"importedAt": "<ISO timestamp>", "aggregatedAt": "<ISO timestamp>", "sourceAsOf": null, "stale": false},
  "modules": [{"id": "rankings", "state": "lazy"}, {"id": "games", "state": "lazy"}]
}
```

Example values are illustrative, not real athlete data. Required metric states: known, partial, unavailable; `value:0,state:known` is an actual zero. Empty applies at module/list level. Numerator/denominator/basis accompany rates. Role-specific goalie overview adds actual saves, GA, shots faced, appearances and TOI as nullable metrics; it never repurposes a skater points slot. Optional additions are backward-compatible; changed semantics require model/rule version and cache invalidation. Share DTO validators/fixtures among Portal, Studio and Broadcast; clients may format but not recompute career facts or ratings.

## Performance budgets and measurement

These are **proposed release targets**, not measured latency claims. Measure in the current hosting region with a warmed process and separately report cold starts/DB resume, network, authorization and upstream time. At least 200 warm reads per scenario, 20 isolated cold boots, 10 concurrent readers; record p50/p95, bytes, SQL rows/time, actual upstream calls, cache hits, dirty lag and failures. Test 1/100/1,000-game histories and a 20,000-row official population with synthetic load fixtures separately from real-data correctness samples.

| Operation | Target p95 / bound | Work budget |
| --- | --- | --- |
| Profile warm / persistent cache hit | <=300ms server; <=40KB uncompressed JSON | <=4 bounded SQL reads, 0 HMS; no history scan |
| First process / persistent cache hit | <=1.5s target; record cold-platform overhead separately | Same constant work, no upstream fanout |
| Cache miss or dirty projection | <=500ms for partial/stale state | Never synchronous career backfill; bounded available projection/state |
| Game log / search | <=400ms, <=30KB JSON | <=2 indexed reads, K<=50, zero HMS |
| Advanced module | <=500ms, <=60KB JSON | Precomputed bins; no raw events shipped |
| Profile initial browser load | <=2s LCP target on defined mobile 4G test; <=150KB compressed initial JS/CSS excluding existing shared assets | Max 3 data requests before interaction, max2 concurrently; one portrait, lazy remaining images/modules |
| Import -> profile generation | <=60s p95 after successful committed import | Durable dirty queue, bounded drain; report backlog rather than falsely claiming freshness |
| Official scoped refresh | <=5 min target for active season | One coalesced scope/role refresh, timeout5s, max4 profile-refresh upstream reads concurrently |

Record request budgets for cached catalog versus cold catalog separately: current portal directory can perform up to32 membership reads and is not acceptable inside every initial profile. Persist/reuse validated catalogs; return an explicit preparing/unavailable context state instead of hiding unbounded upstream work behind the warm latency number. Per-org rate limits and max outstanding work prevent one organization exhausting all resources. No benchmark or cost saving is claimed by this documentation change.

## Privacy, security, migration and regression risks

This is a product/security design, not a determination of legal entitlement. Before launch, the organization owner must define publication/retention and minors policy. Public sporting availability elsewhere does not automatically authorize a newly enriched longitudinal profile.

Explicit public allowlist: player public ID/name, permitted portrait, contextual number/position, permitted sporting team/logo references, scoped statistics/ranks, aggregate coverage, source timestamps, public report/media URLs and approved award/badge text. Optional future bio allowlist is age band (or coarse age only under policy), height/weight, handedness, country and coarse hometown; each requires verified field and publication grant. No precise residence/address, contact details, full DOB, registration/payment/medical information, credentials, raw API payload, reviewer names/notes, face-analysis metadata, private archive inventory or private original-photo URL. Do not forward arbitrary `facts` objects.

Default hidden for new/unreviewed identities; minors and age-unknown players use conservative publication policy with explicit authorized approval. Avoid deriving ages from names/photos. Search, suggestions, logs, caches and export adapters must all respect the same visibility predicate. A policy change increments revision, invalidates current outputs and blocks stale media; test revocation while warm. Authorized photo confirmation establishes identity, not rights: require a separate public-surface grant, attribution and takedown flow. Existing selected-photo publications are not converted into a public gallery.

Server controls fixed upstream hosts, safe sporting image URLs, parameterized SQL, request sizes, enum/UUID validation, cursor scope and origin policy. Escape display names; reuse image proxy limits and frame policy. Keep builder/admin unembeddable, allow public widget framing as today, and do not transport management secrets through embed URLs, browser storage, media requests or public DTOs. Treat client query locks as hints; load enforceable published constraints on server (or verified signed public-view descriptor for standalone export). A forged lock parameter cannot grant visibility.

Migration sequence: additive nullable/indexed records first; isolated preview namespace; dry-run inventory; shadow projections compared with canonical facts; enable unpublished test profiles; verify correction/delete/policy replay and performance; opt-in organization rollout only in a separately authorized implementation/release. No destructive rewrite or migration of existing game-card semantics. Avoid runtime DDL in public readers. Test concurrent writers and bounded backfill across serverless restarts. Rollback disables the new profile/widget and consumer adapters, preserves canonical data/public legacy endpoints and retains additive tables for diagnosis; never restores a stale database over production.

Principal risks: old writers deleting new provenance, stale derived ranks after corrections, transfer duplication, unknown converted to zero, missing goalie appearances, revision races, offset pagination omissions, unrestricted search amplification, rights revoked but cached images visible, biography exposure for minors, and docs claiming planned routes are live. Each has explicit acceptance coverage in [V1](PLAYER-UNIVERSE-V1.md). Existing downloadable outputs cannot be withdrawn from recipients; future renders must recheck policy.

## PHM HMS Extras (BETA)

Use [Extras](https://public.heromanagementsystem.com/players/phm?entry=extras) in a top-level browser. Add `&reset=1` to forget the choice on this origin and device. Only a card click stores a UUID in `hms:extras:player:phm`. Shared profile links do not select a player. Storage is optional. Public directory and profile publication checks still apply. No login, email matching or private preview access is granted. A missing saved profile (404) returns to selection. Temporary failures keep the choice.
Use the [HMS Extras HTML block](hms-extras-phm.html) after rollout. It opens a new tab. Search starts only on submitting a first and last name. No directory, contexts or catalog requests run on entry.
