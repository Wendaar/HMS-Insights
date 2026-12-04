# HMS Player Universe — design and product-development principles

Updated 2026-12-02. Permanent workflow requested by the owner in [the preserved brief](workflow/REQUEST.md). Read with [MASTER-ROADMAP](MASTER-ROADMAP.md), repository [AGENTS](../../AGENTS.md), the [architecture](../../docs/PLAYER-UNIVERSE-ARCHITECTURE.md) and [shared sports UI conventions](../../docs/HMS-SPORT-UI.md). This document does not authorize implementation of a later phase or production actions.

## Responsibilities and source of truth

The product owner and ChatGPT jointly define product behavior, visual design, UX and priorities. Codex implements, integrates, tests and delivers those approved specifications. Codex may resolve reversible technical details within that scope; it must not independently invent a phase's visual concept or substantially redesign an approved component.

GitHub is the durable handoff between those environments: versioned specifications, original reference packages, roadmap IDs, reviewed commits/PR dependencies, deviations, validation summaries and acceptance decisions. Supply a repository URL, branch/commit and relevant feature IDs with each handoff. An open branch/PR is reviewable work, not merged or production-deployed truth.

Follow AGENTS source priority when reporting actual state: code/configuration and tests take precedence over feature documentation, overview documents or chat recollection. Separately, the owner's approved specification describes intended behavior. If implementation and intent differ, record the discrepancy and correct/escalate it; do not erase the requirement or claim it already works. The current master ledger reconciles older phase names while preserving original source documents.

## Permanent visual workflow

1. Owner + ChatGPT prepare the product concept and visual design.
2. Deliver an approved functional specification, working HTML/CSS/JS interaction prototype and desktop/mobile reference screenshots to Codex.
3. Codex opens and exercises the supplied interactive prototype and inspects the screenshots **before implementing that phase**. Read the spec, references and current code together; record ambiguities and relevant data limits.
4. Preserve approved visual hierarchy, component layout, presentation, reading order and interactions. A chart, rink, goal map, badge stack or arena map must not be replaced with a generic administrative table.
5. Existing HMS fonts, branding, accessibility and accepted application conventions take precedence over incidental prototype styling. Apply [shared sports UI](../../docs/HMS-SPORT-UI.md) tokens and regional-date rules; do not casually introduce another font/result palette. Do not retrofit other applications without task authorization.
6. Do not substantially redesign an approved component without product-owner approval. Prepare a concrete explanation/comparison of the proposed deviation for review; approval is not inferred from a technical preference.
7. Technical adaptations are allowed when necessary for responsive behavior, accessibility, performance or data integrity. Make the smallest useful adaptation and retain approved product intent. Routine reversible implementation choices do not require repeated permission requests.
8. Document significant deviations and their rationale in the phase acceptance report, with before/reference/implementation evidence. If a necessary adaptation changes the approved interaction or layout materially, seek owner review rather than silently presenting it as equivalent.
9. Each implementation must include both functional and visual acceptance evidence. A successful unit suite, a screenshot of a mock, or an available Preview URL alone is not completion.
10. HTML prototype calculations/fixtures are illustrative. Production and synthetic validation must use the **same shared Player Intelligence calculations**, provenance, policy and versioned API contracts; never ship a second prototype analytics engine.

The [approved V2a package](v2a/V2A-CODEX-SPEC.md), [interactive reference](v2a/V2A-VISUAL-PROTOTYPE.html), [reference desktop](v2a/V2A-DESKTOP.png)/[mobile](v2a/V2A-MOBILE.png), [reference hashes](v2a/reference-hashes.json), [implementation acceptance](v2a/ACCEPTANCE.md) and [later owner feedback implementation](profile-feedback/ACCEPTANCE.md) are the working example. Preserve original bytes and historical instructions. Later accepted/requested feedback changes the implementation and gets its own revision/evidence; it does not rewrite the original screenshots or prototype.

## Phase artifact contract

For each future phase, preserve supplied materials in its own directory under `project-docs/player-universe/`:

```text
<phase>/
  CODEX-SPEC.md
  VISUAL-PROTOTYPE.html
  DESKTOP.png
  MOBILE.png
  ACCEPTANCE.md
  reference-hashes.json
  implementation/
    desktop.png
    mobile.png
    ...case-and-module-screenshots...
  evidence/
    ...sanitized-functional-visual-performance-results...
```

The first four are the approved input package; `ACCEPTANCE.md`, implementation images and validation evidence are delivery outputs. Preserve inputs separately from actual output images. Retain supporting CSS/JS/assets alongside an interactive prototype when supplied; do not flatten away required interactions. Hash originals on intake, verify they remain unchanged and reference exact revisions. Do not invent a missing specification, render fake references, create empty files implying approval, or label implementation screenshots as approved input.

Existing V2a filenames `V2A-CODEX-SPEC.md`, `V2A-VISUAL-PROTOTYPE.html`, `V2A-DESKTOP.png` and `V2A-MOBILE.png` are preserved as legacy names. Their directory already satisfies the input contract through those explicit mappings; do not rename or duplicate the originals just to fit the new convention. Existing V1 and private-pilot evidence likewise remain traceable at their actual locations.

GitHub stores the specification and sanitized delivery record. **Private real-player profiles, unapproved portraits, UUID-level private reconciliation, codes, credentials, registrations and recognition records must not be committed to a public repository.** For such evidence, commit the method/aggregate findings and an access-controlled pointer; preserve the detailed screenshots/report in the approved private package/protected Preview. Synthetic images can be committed when clearly labelled. Public sporting source availability is not authorization to publicly publish a newly aggregated private profile. GitHub as source of truth means a complete, truthful evidence/access ledger, not copying protected data into Git.

## Intake and implementation sequence

1. Read AGENTS, application index, master ledger, architecture/data audit and feature-specific docs/code. Verify current PR/base compatibility and preserve unmerged dependencies explicitly.
2. Match the request to roadmap IDs and phase scope. Mark each input supplied/approved/missing; separate functional gaps from upstream source/permission gaps. Retain unsupported requirements as planned/blocked rather than deleting them.
3. Inspect the approved prototype/screenshots. Compare with the accepted V1 shell and later corrections. Record which styling is incidental versus an interaction/layout requirement.
4. Verify actual Preview database, credentials, project, publication namespace and deployment isolation **before writes**. Use only approved server-side read-only/public sporting source paths; no privileged production credentials in Preview. Bounded inventories and dry-run counts precede larger preparation.
5. Implement the smallest cohesive approved increment using existing imports, PostgreSQL, shared projections/rankings/cache/invalidation, Universal Widgets and publication workflows. Share calculations across synthetic/real and all consuming applications. Keep optional modules independently disableable and saved configurations compatible.
6. Preserve org/player/role/scope locks, private-by-default publication, media grants/revocation, missing vs zero, coverage and source labels. Skater and goalie eligibility are separate. No inferred TOI/appearance, averaged rates, invented coordinates/awards or fake controls.
7. Run meaningful targeted and full regression checks appropriate to code changes, plus actual browser/visual acceptance. For documentation-only changes, validate links, inventory/traceability, source preservation and diff scope; a full application rerun is not a new implementation claim.
8. Deliver a reviewable PR, protected Preview/direct test paths when applicable, private access instructions, comparison evidence, measurements and genuine remaining blockers. Update master ledger and application index in the same PR.
9. Stop for owner acceptance. Record explicit acceptance/rejection and its scope/revision. Do not start the next feature phase, merge, deploy production, publish a real profile or operate PROGRAM merely because the implementation tests pass.

## Acceptance evidence format

Each phase `ACCEPTANCE.md` must identify:

- Functional specification, original reference hashes, implementation commit/PR/base and supported roadmap IDs.
- Actual behaviors/contexts implemented and not implemented; data/model/rule versions, formulas, eligibility, units and null/partial cases.
- Synthetic scenarios and actual-data validation separately, with provenance, expected/available/usable/excluded/missing coverage and unresolved discrepancies. Never substitute synthetic eligibility for real goalie proof.
- Functional checks: named context/role changes, fixed/context/search modes, locks, stored configurations, save/preview/publication/revocation, source/report actions, replay/correction/deletion, cached policy safety, error/retry and legacy regression behavior as applicable.
- Visual comparison at desktop1280, tablet768 and mobile360/390 plus a narrow actual iframe where relevant. Check typography, hierarchy, all controls, data-state variants, long Czech names/labels, logos, permitted portraits/fallbacks, overflow, chart axes, unknown vs zero, keyboard/focus, touch targets, contrast and reduced motion. Label untested portrait/data cases honestly.
- Desktop/mobile implementation screenshots, important module/case captures and a deviation table: reference, actual behavior, necessity/rationale, functional impact and owner approval required/received. A text equivalent may supplement a chart for accessibility, not silently replace it.
- Tests/commands/counts, failures and resolutions; performance conditions and budgets, bytes, SQL/query plans, source API calls, concurrent reads, cache/dirty freshness and cold-start evidence. Do not turn a single cold observation, local CPU benchmark or ten-read smoke check into a hosted p95/capacity claim.
- Preview/isolation/publication checks and remaining production prerequisites. Separate implementation completion, validation, owner acceptance, merge and deployment environment.

Keep the architecture's bounded-read/payload/latency budgets. Public profile/module reads must not trigger full historical HMS retrieval. Disabled modules request nothing, avoid duplicate requests and continuous polling. No unrelated paid infrastructure or background synchronization job is authorized by this workflow.

## Roadmap maintenance and decision trail

Every feature has description/intended behavior, planned phase, implementation status, related PR, functional specification, visual reference, synthetic validation, real validation, owner acceptance, upstream dependencies and production readiness. The master ledger uses explicit phase evidence inheritance plus row-specific overrides; update both when evidence changes. Do not mark an entire phase accepted/production-ready while a listed feature still lacks applicable acceptance/data gates.

In each implementation/feedback PR:

1. Update affected stable feature IDs and evidence records; retain historical mappings when phases move (for example Personal Records to V2a, stadium analytics to V2b, awards to V2c.1).
2. Record pending inputs/dependencies with the exact evidence or authorization needed, not a vague “API missing” or permanent removal.
3. Preserve original references and add new revisions separately. Record significant design decisions and a concise owner-authored acceptance statement/date/scope or `pending`; do not commit private chat transcripts or infer acceptance from silence.
4. Update the application/documentation index. Include branch/commit/PR links so the owner/ChatGPT can continue from reviewed GitHub evidence rather than reconstructing implementation from chat.
5. Keep production release gates and private evidence-access pointers current. Never put secrets in links, QR codes, artifacts, tests or public screenshots.

## V2b handoff gate

The next package must identify **H01–H06** in [MASTER-ROADMAP](MASTER-ROADMAP.md): My Hockey World/venue statistics and Arena Explorer foundation; rink-origin Scoring DNA; front-facing Goal Target Map with attributable goalie variant; and Special Teams EV/PPG/SHG/unknown breakdown.

Required before implementation: dedicated functional spec, interactive HTML/CSS/JS prototype and desktop/mobile references supplied by owner + ChatGPT. They must define intended interactions, default/filter/context behavior, role variants and unknown/insufficient-data states. Source verification can establish reusable HMS categories, orientation, venue coordinates, situation attribution and gaps; it cannot invent the visual design or turn categorical zones into measured coordinates. Record remaining input/source blockers without dropping the feature.

The original master-roadmap outline alone did not authorize implementation. The owner supplied and approved the [dedicated V2b package](v2b/CODEX-SPEC.md) on 2026-12-02 and authorized H01–H06 in isolated Preview. Track implementation evidence and remaining data gates in [V2b acceptance](v2b/ACCEPTANCE.md). The owner subsequently authorized V2c.0 Players Page & Navigation using the inline layout and existing accepted components; see its [navigation contract](v2c0/ACCEPTANCE.md). The owner supplied and approved the [V2c.1 Hall of Glory package](v2c-achievements/CODEX-SPEC.md) and authorized T01–T05 in isolated Preview. V2c.1 product acceptance is pending. V2c.2/V2d still require their dedicated packages. Production actions remain unauthorized.

## Feedback02 presentation contract (2026-12-04)

[Approved originals and implementation evidence](real-data-feedback-02/ACCEPTANCE.md) add three distinct levels: metric symbol, collectible shield, prestige award. Metric identity/color is independent of locale and frame tier. Dynamic values/abbreviations/states remain live text; reviewed local vectors/frames/illustrations remain replaceable without grant-rule changes. The metallic board is inspiration, never a cropped production badge. The Hall WebP is decorative only. Preserve original bytes with artifact-scoped Git attributes. Native directory/standalone/fixed embed reuse the same renderer and server policy; modern iframe cookies are not an authorization assumption. Wootera integration stays a documented proposal until identity/origin/auth contracts are agreed. Presentation changes must not invalidate prepared player statistics or achievements.
