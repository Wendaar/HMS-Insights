# Player Profile feedback — visual acceptance

Updated 2026-12-02. Stacked on PR #90 → #89 → #88 → #87. Shared forward-looking rules: [HMS sports UI](../../../docs/HMS-SPORT-UI.md). No unrelated app redesign, migration, production deployment, merge or V2b.

[Protected real pilot](https://hms-insights-preview-gfaoy1idj-wendaar.vercel.app/_acceptance/real-pilot.html) · [DEMO hub](https://hms-insights-preview-gfaoy1idj-wendaar.vercel.app/) · [Synthetic desktop](desktop.png) · [Synthetic mobile](mobile.png). Existing PHM Preview code, Vercel Authentication. Actual player screenshots and direct subject links remain task-local in work/player-universe-acceptance/visual-feedback/; they are not published in Git.

- W/D/L colors exactly match existing Team Comparison: #48a94f / #ed9b33 / #e5524d. Same shared outcome class colors the form tiles and game log; unknown remains distinct. Accessible labels retain outcome meaning without visible letters on the tiles.
- Skater tiles show large points and G+A, with the entire tile linking only a verified report. Unknown stays unavailable; synthetic reports get no fake action.
- PHM dates use cs-CZ regardless of UI translation. Compact day.month, full local dates, and explicit locale formatting are shared. Calendar dates do not shift by browser timezone; update timestamps use Europe/Prague for PHM.
- Metric-specific trophy/ribbon SVG badges with attained level medallions. All supported milestones visible in GP/W/G/A/PT/Stars order; records use matching metric/streak variants. No fabricated achievement or future header feature.
- Starty replaces the Czech lineup label, with a retained source explanation. One profile coverage notice replaces repeating partial-history kickers. Incomplete real careers remain clearly partial; source reality alone does not establish completeness.
- Breakdown adds right-aligned PIM and nullable verified per-game Stars, with internal horizontal scrolling/minimum identity-column width on narrow screens. Counted from existing canonical evidence, never copied from official season totals. Unverified Stars and goalie PIM stay unavailable.
- Shared fonts: existing self-hosted Barlow Condensed for headings/prominent numbers and a defined Segoe UI/system body stack. Existing Team Comparison and Game Report have differing typography and are intentionally not changed. No third-party font dependency.

**696 regression tests pass. 30 hosted acceptance checks pass, zero browser exceptions.** Desktop1280, tablet768, mobile390/360, Last20/month controls, six expanded milestones, actual computed result colors, achieved badge levels, actual loaded card font, real report click, real/goalie states, seasonal Stars/PIM reconciliation and English-with-Czech-region pass. Targeted ten module reads stay within two SQL / 60KB and make zero HMS calls; this is a smoke test, not a new 200-read percentile benchmark.

Player Intelligence model v1.1 extends persisted cubes with nullable recorded Stars. 477 Preview identities rebuilt in bounded batches from existing facts, 208235ms total, zero HMS calls. Canonical facts, publication policy and accepted portal drafts/publications remain unchanged. Production hashes match the pre-work baseline. Used test bypasses were revoked and anonymous requests again receive Vercel Authentication. No new schema or service.

[Sanitized checks and serving-source hashes](validation.json) contain no actual player records or credentials. Remaining real-data limits (one-season public pilot, incomplete careers, unverified goalie appearances/TOI/rates, no portrait grants) from #90 remain in force. Stop for owner acceptance.
