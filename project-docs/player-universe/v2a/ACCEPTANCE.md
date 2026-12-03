# V2a product acceptance

Updated 2026-12-02. Scope: six modules in Player Profile, existing isolated Preview, synthetic canonical sporting data. No production rollout or subsequent roadmap modules.

## Approved reference package

[Specification](V2A-CODEX-SPEC.md) · [Interactive offline prototype](V2A-VISUAL-PROTOTYPE.html) · [Desktop reference](V2A-DESKTOP.png) · [Mobile reference](V2A-MOBILE.png). Original bytes are verified in [reference hashes](reference-hashes.json); `.gitattributes` preserves their line endings. The prototype was opened and exercised in Edge before implementation.

## Hosted review

[Open V2a Preview](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/). Sign in through Vercel with access to **wendaar / hms-insights-preview**. Enter the **V2A** Preview code in management/Site Builder. Codes are supplied privately in the task-local `v2a/ACCESS.txt`, outside Git. They are never embed parameters, browser storage, public artifacts or HMS API credentials.

- [Profile Management](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/control/apps/player-profiles?org=v2a): search `Jan` or `Publikace`. The latter is the initially private publication/revocation test subject. An optional checkbox includes the six modules in protected preview. Publication still requires explicit approval; leave the private subject hidden after testing.
- [Site Builder](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/control/apps/public-portal?org=v2a): load using the V2A code; change module order/visibility and named scopes, save, open protected preview, then publish to **this Preview only**. Existing PHM/EUCHL site configurations are preserved.
- [Full fixed widget](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/widgets/player-profile/v2a?widgetInstanceId=v2a-fixed&playerId=bbbb0001-2222-4222-8222-222222222222), [goalie widget](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/widgets/player-profile/v2a?widgetInstanceId=v2a-goalie&playerId=bbbb0003-2222-4222-8222-222222222222&role=goalie), [visitor search](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/widgets/player-profile/v2a?widgetInstanceId=v2a-search), [compact subset](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/widgets/player-profile/v2a?widgetInstanceId=v2a-compact&playerId=bbbb0001-2222-4222-8222-222222222222&displayMode=compact).
- The landing page's dynamic context harness loads the **actual published widget configuration** and supplies the selected `pageContext.playerId`/role. Its iframe loads the same published full widget. Resize the browser to test a narrow embed.

### Direct profiles

All following profiles are fictional and labelled DEMO. The direct links explicitly opt into the new modules. The landing page also preserves V1 links and provides PHM counterparts; same UUID across organizations does not link careers or publication policies.

| Scenario | Direct profile |
| --- | --- |
| 97 games, five seasons, two teams, near goal/point milestones | [Jan Novák](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/players/v2a/bbbb0001-2222-4222-8222-222222222222?modules=overview,form,milestones,rankings,records,development,fair-play,opponents,breakdown,games) |
| Rookie, two games / true zeros | [Adam Rookie](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/players/v2a/bbbb0002-2222-4222-8222-222222222222?modules=overview,form,milestones,rankings,records,development,fair-play,opponents,breakdown,games) |
| Goalie with explicit synthetic eligibility/TOI/shot evidence | [Martin Keeper](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/players/v2a/bbbb0003-2222-4222-8222-222222222222?modules=overview,form,milestones,rankings,records,development,fair-play,opponents,breakdown,games) |
| Missing scoring, penalty and result coverage | [Alex Sparse](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/players/v2a/bbbb0004-2222-4222-8222-222222222222?modules=overview,form,milestones,rankings,records,development,fair-play,opponents,breakdown,games) |
| Known clean streak | [Filip Čistý](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/players/v2a/bbbb0005-2222-4222-8222-222222222222?modules=overview,form,milestones,rankings,records,development,fair-play,opponents,breakdown,games) |
| Penalty-heavy record, neutral presentation | [Petr Trestné Minuty](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/players/v2a/bbbb0006-2222-4222-8222-222222222222?modules=overview,form,milestones,rankings,records,development,fair-play,opponents,breakdown,games) |
| Goalie without verified appearance/shot information | [Brankář Bez Podkladů](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/players/v2a/bbbb0007-2222-4222-8222-222222222222?modules=overview,form,milestones,rankings,records,development,fair-play,opponents,breakdown,games) |
| Insufficient opponent sample | [Malý Vzorek](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/players/v2a/bbbb0008-2222-4222-8222-222222222222?modules=overview,form,milestones,rankings,records,development,fair-play,opponents,breakdown,games) |
| Exact threshold rollover | [Přesný Milník](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/players/v2a/bbbb0009-2222-4222-8222-222222222222?modules=overview,form,milestones,rankings,records,development,fair-play,opponents,breakdown,games) |
| Beyond largest configured ladder | [Další Hranice](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/players/v2a/bbbb000a-2222-4222-8222-222222222222?modules=overview,form,milestones,rankings,records,development,fair-play,opponents,breakdown,games) |
| Tied records / bounded source paging | [Shodné Rekordy](https://hms-insights-preview-h95xb00ls-wendaar.vercel.app/players/v2a/bbbb000b-2222-4222-8222-222222222222?modules=overview,form,milestones,rankings,records,development,fair-play,opponents,breakdown,games) |

Fixtures are canonical PostgreSQL games/contributions, processed by the same drain/cache/service/rendering path as supported real records. They are not hardcoded presentation responses. Eligibility evidence, including goalie appearances, shots, TOI and Stars, is explicitly synthetic. The private fixture additionally rehearses correction, restoration and verified deletion. No synthetic data is added to an existing real player's history. No player photographs are used. Synthetic games deliberately have no fabricated report URLs or official rankings.

## Visual comparison checklist

| Module | Compared against the reference | Evidence / adaptations |
| --- | --- | --- |
| Current Form | Three large counters; Last 5/10/20; five chronological tiles/row; W/D/L text and semantic colors; individual streak below | [Card](implementation/module-form.png). Golden recent counters are 2 G / 5 A / 7 P. Secondary P/GP, qualified Stars, goalie rates/SO and other individual streaks satisfy the fuller specification without changing the primary structure. |
| Road to Glory | Four inset progress tiles, expandable to six; metric/scope, value/next, remaining; gold near completion, blue ordinary progress | [Card](implementation/module-milestones.png). Golden 49/50 goals and 97/100 games agree with reference. Attained and next are distinct; exact attained values also receive success emphasis. All achievements remain recorded/partial. |
| Personal Bests | Two-column tiles, six defaults, prominent value/date/season, expandable sources/extra records | [Card](implementation/module-records.png). Default values 2, 4, 8, 27, 4, 10 match the reference scenario. Source/tie controls are actual bounded data, not illustrative static text. |
| Player Development | Metric and period controls; latest value; line/grid/axes/dots; gaps for unknown data | [Card](implementation/module-development.png). Default latest P/GP 23/17. Mobile SVG viewBox adapts to container width to keep labels readable; a keyboard-readable text equivalent is supplemental, not a replacement visualization. |
| Fair Play | Circular percentage, known denominator/PIM rate/streaks, separator and clean-streak target bar | [Card](implementation/module-fair-play.png). Golden 80/97 / 82% matches reference. The label promises a streak target rather than an official badge. Unverified goalie penalty histories show unavailable instead of invented clean games. |
| Opponent DNA | Separated favourite/toughest rows with crests, sample and productivity; frequency/team outcomes separate; expandable encounters | [Card](implementation/module-opponents.png). Golden 1.55 / 1.47 / 1.21 P/GP agrees. Minimum-sample control and real cursor paging extend the illustrative prototype. Tied values and exclusions are disclosed. |

Desktop card pairings are Form/Milestones, Records/Development, Fair Play/Opponents. Full V1 Identity/Context/Career, Rankings between the first and second pair, Historical Breakdown and Game Log are preserved. Explicit saved ordering takes precedence. Containers at 360/390px and a narrow iframe use one column; tablet 768px was checked for clipping. No generic administrative table replaces any approved primary visualization.

No material component layout redesign was made. Expected adaptations are HMS teal/Barlow typography within the accepted V1 shell, SVG icons instead of prototype glyphs, 44px touch targets, qualifications, source/error/retry/restart states and accessible chart values. The complete profile is taller than the standalone reference because it retains V1. Goalie fixture team results follow a consistent canonical score; they need not reproduce the prototype's independent illustrative outcome generator. Historical completeness and season lifecycle remain unknown.

[Desktop profile](implementation/desktop.png) · [390px mobile](implementation/mobile-390.png) · [360px mobile](implementation/mobile-360.png) · [768px tablet](implementation/tablet.png) · [Rookie](implementation/rookie-mobile.png) · [Eligible goalie](implementation/goalie-mobile.png) · [Sparse](implementation/sparse-mobile.png) · [Unknown goalie evidence](implementation/goalie-unknown-mobile.png) · [Insufficient sample](implementation/insufficient-mobile.png) · [Alternate Czech context](implementation/alternate-context-cs-mobile.png) · [Compact](implementation/compact.png).

## Validation and measured limits

Hosted acceptance passed **58 checks**, with **zero browser exceptions**. Ten concurrent reads passed. All three 200-read warm scenarios meet the 500ms server / 60KB module budget with two indexed reads and zero HMS requests.

| Six-module batch | Warm reads | Server p95 | Client p95 | Max JSON bytes | SQL reads | HMS calls |
| --- | --- | --- | --- | --- | --- | --- |
| Experienced skater | 200 | 194.7 ms | 330.6 ms | 16769 | 2 | 0 |
| Rookie | 200 | 189.8 ms | 294.0 ms | 9056 | 2 | 0 |
| Eligible goalie | 200 | 190.6 ms | 300.9 ms | 12523 | 2 | 0 |

Observed cold-process request: **1.447s end-to-end**, handler timing app;dur=395.2, db;dur=379.1. This is one observation, not a twenty-boot percentile. Mobile LCP: **644ms**, 4 Mbps down / 1 Mbps up / 80ms RTT; shared assets warm; no CPU throttling. Initial rendering uses at most three data requests. Warm samples, viewport emulation and local preparation are explicitly separate conditions.

Actual PostgreSQL query plans are [recorded](evidence/query-plans.json). [Hosted validation](evidence/hosted-validation.json), [local browser validation](evidence/local-browser-validation.json), [isolation preflight](evidence/preflight.json), [migration](evidence/migration.json), [canonical integrity rehearsal](evidence/integrity.json), [preparation bounds](evidence/preparation.json) and [deployed source fingerprints](evidence/source-fingerprints.json) provide review evidence. Temporary Preview automation bypasses were revoked; an unauthenticated request again receives Vercel Authentication. Production and accepted V1 publication hashes match their baselines.

The recorded local browser suite also verifies error/retry recovery, keyboard-focus preservation, reduced motion, actual record/encounter paging, expired cursor module reload, CS/EN, long wrapping controls, context changes and the opt-in protected management preview. The full regression suite has 688 tests. Targeted tests cover exact/beyond ladders, missing-data streaks, zero vs null, pooled rates, zero-shot and unknown-GA goalie suppression, calendar gaps, stable opponent identity, tied records, scope preparation, privacy allowlists, actual SQL replay/corrections/score override, generation checks, revocation and cursor binding. Existing legacy tests remain enabled.

Local CPU-only preparation is separately recorded for 1/100/1,000/20,000 canonical synthetic games. The 20,000-game run prepares 84 valid context combinations in about 1.2 seconds; cached time series remain capped at 60 bins. This is not a hosted ingestion or database-resume measurement.

Migration 011 was applied only after actual Preview project/database/role/credentials/schema checks. Existing 009/010 compatibility tests include 011 preparation. The remote branch audit found Official Closing 009 and Player Intelligence 010, with no competing 011 at the audit time. The existing Vercel Preview project, existing Launch-plan database and one API function were reused; no resource or paid plan was added. Preview cron definitions remain empty. Accepted PHM/EUCHL portal configuration hashes and production deployment/domain/schedule/public-configuration hashes are checked against the pre-write baseline.

Remaining real-data dependencies: a reviewed actual verified appearance/shot/TOI/Stars/shutout adapter; actual season lifecycle and historical completeness; production publication/minors/media policy and operating cadence; broader hosted cold-boot/DB-resume/device/capacity sampling. Viewport/network emulation is not a physical mobile-device lab. No production migration/deployment/merge or next-phase work is included. Stop here for owner acceptance.

[Site Builder screenshot](implementation/site-builder.png) · [Management screenshot](implementation/management.png). Vercel requires a platform automation secret to exist: the last temporary test secret was rotated, invalidating the used value. It is not an owner access method; use Vercel Authentication.
