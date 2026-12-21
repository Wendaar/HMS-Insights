# HMS Media Studio — MVP 1.0 / Sprint 1

Entry point: `/studio`. This increment is additive; existing Game Center,
GameSummary, Příklepy, import and webhook URLs remain supported. It creates no
HMS writes, shared editor configuration or database migration. No login gate is
included, as explicitly requested for the internal prototype.

## Data path

`src/app/media-engine.js` is a trigger-neutral read service over the existing HMS
transport, normalizer, snapshot repository and GameSummary builder. Game Center
continues to consume the same snapshot/summary machinery. Future OBS consumers
can use this service without a `game.finished` notification. The existing
finished-game importer and Příklepy rules retain their FINISHED-only guard.
Studio may normalize unfinished sporting data with an explicit read-only option;
it never runs final-result achievement rules or persists that result.

- Games uses the existing `/games` adapter with `status=ALL`, inclusive `from`/`to`, `limit=20`, `skip`. HMS API v1 otherwise defaults to FINISHED.
  Both returned organization IDs and calendar dates are checked before exposing
  a page. Thin list rows get real names from one bounded organization-scoped
  metadata query; unimported games use up to three concurrent detail reads within
  a 12-second deadline. Missing labels are explicit, never Domácí/Hosté. Oversized, foreign or out-of-range source responses fail closed.
- If no HMS token is available, Games reads only bounded imported DB snapshots.
- Insights has a dedicated past-game library, independent of Games date filters.
  It reads the existing feed with server-side search over player/team/achievement/
  match names, a type filter, organization scope, Prague-today cutoff, deterministic
  ordering, and one lookahead row per 20-item page. Czech/Slovak search folds common
  accents; SQL wildcards are escaped and values parameterized. No achievement or
  streak generator is duplicated. Cards show the subject, achievement, team and
  source fixture/result. Future Games filters do not apply to this library.
- Today/Yesterday/Tomorrow use Europe/Prague calendar dates. `-7 days` and `+7 days`
  exclude today. Past/Future browse consecutive 30-day windows, each paginated
  separately. Neither client nor service downloads an unbounded history.
- Selecting a game prefers an existing imported snapshot. Refresh fetches HMS
  server-to-server and replaces only the bounded, in-memory 30-second cache.
  Existing Příklepy remain sourced from storage. There is no write to HMS or DB.
  Repeated refreshes coalesce and have a 10-second per-game minimum interval;
  cache size is 200 games and concurrent distinct game reads are capped at 8 per
  process. These are instance-local protections, not a distributed rate limiter.
- `/api/studio` reuses the existing GameSummary Vercel function via `view=studio`;
  this does not increase the repository's serverless-function count. GET only,
  no-store, bounded paging and generic backend errors. Credentials stay server-side.

## Organization connections

PHM defaults to organization `BB669217-41EB-4162-8040-A73F49A43570`, already present
in the repository's real-game fixtures. Its existing `HMS_API_TOKEN` is reused.
A server-only `HMS_PHM_ORGANIZATION_ID` can override that identity.

For every non-PHM organization, a dedicated `HMS_<CODE>_API_TOKEN` and
`HMS_<CODE>_ORGANIZATION_ID` are required for the live connection. PHM's legacy
token/secret are never reused for another organization. Missing credentials can
only expose already imported snapshots for that configured UUID.

The server-owned `HMS_STUDIO_ORGANIZATIONS` registry can add or rename public
organization labels/slugs. `/studio/:slug?lang=cs|en` selects an organization and
language; `/studio` remains the PHM entry point. Unknown slugs fail closed.
The public GET catalog exposes only code, slug, name and a configured flag; it
never exposes UUIDs, credentials or webhook settings. New scoped webhook routes
reuse the existing Vercel function and finished-only importer. Existing public
PHM feed, archive and filter options explicitly retain PHM scope when other
organizations start importing into the shared database. Selection/search API is also
scoped. Dedicated public pages `/priklepy/:slug` and `/archiv/:slug` preserve that
organization across search, filter options, counts, paging and navigation; legacy
`/priklepy` and `/archiv` remain PHM. Deploy the complete isolation before importing
other organizations into the shared database.

See [HMS/Vercel onboarding and verification](STUDIO-ORGANIZATIONS.md) for the exact
steps, historical imports, language behavior and remaining limitations.

Local editor preferences and uploaded raster assets are saved only under
`hms-studio:v1:<ORG>` in that browser. Storage limits are reported; an oversized
local asset may work for the session without being persisted. Nothing is shared
between users or written to organization configuration.

## Graphics and export

Final Score requires FINISHED and known result counters. End of Period uses
cumulative, source-period goals only when the existing timeline says
`matches-result`. In-progress periods require an explicit numeric `currentPeriod`
from the source; periods before it can be exported. No period duration or current
period is guessed from elapsed minutes. Unverified/absent history does not become
zero. Empty/scorless periods not represented by the source are not invented.

The template provider (`templates`) returns semantic title/score descriptors;
`renderGraphic` handles layout and `formats` handles output dimensions. Additional
providers for Hattrick, manually confirmed Stars and trustworthy Special Teams can
reuse existing facts, players and the timeline's Special Teams read model. The
Insights card already renders existing Příklepy with player/team media. Sprint 1
does not implement new star selection or new achievements/streak calculations.

Formats: 1080×1080 and 1080×1920 PNG. Add 4:5/16:9 to the format registry only with
corresponding layout verification. The editor offers fixed text/layout, base and
accent colors, light/dark overlay, raster upload or HTTPS background, and partner
prefix/logo. Available organization/competition/group/phase/team/player images are used; missing
logos fall back to initials or organization text. Long labels shrink/truncate safely.
The source does not always provide organization/phase logos; they are not fabricated.

Five body/name choices are self-hosted: Barlow Condensed, Oswald, Roboto Condensed,
Noto Sans and Noto Serif. Anton and Permanent Marker supply the fixed sport/brush
headlines (brush is used for English labels only). Fontsource licenses are included;
Latin/Extended and other supplied language subsets load as needed. Only loaded
fonts/images are accepted for export. An unavailable required font/background/
partner or manually supplied portrait disables export with an actionable message.

Clean and Crazy are real renderer variants, with distinct typography, foreground
shadows, lighting and accent effects; neither invents athlete photos or events.
Existing player/team stats supply the performance badge. Portraits come from the
ID-matched game roster and fall back to that same subject's team, never the home
team. An unavailable subject stays explicit. Transparent uploaded cutouts retain
transparency and the full figure; ordinary headshots use a photo frame.

Semantic content is clipped to conservative social safe rectangles: square
`x=64,y=64,w=952,h=952`; story `x=96,y=220,w=864,h=1360`. Background effects bleed
to canvas edges. Optional preview guide lines are DOM-only and never exported.
These are generic protective margins, not a promise about every platform's UI.

A portrait override is session-local under org/game/player identity; it cannot
carry to another player. Competition/group logo overrides persist locally under
org/competition/group scope, with a reset to HMS option. The large partner plate
is separate from the competition/group brand row. None of these overrides writes
shared configuration or HMS.

HMS raster assets use a narrow same-origin bridge at `/api/studio-image`, reusing
the existing GameSummary serverless function. The actual public HMS S3 images
were verified to return HTTP 200 **without CORS headers**, which prevents direct
canvas export. The bridge accepts only the two existing HMS Amazon S3 hostnames,
HTTPS/default port, no credentials/query/fragment, and refuses all redirects. It
never forwards HMS credentials. The browser uses same-origin credentials for
this bridge so Vercel's authenticated preview can serve images; arbitrary remote
URLs still use credentials=omit. An 8-second deadline, streamed 8 MB limit, raster
magic-byte checks and 16 concurrent reads per instance bound requests. PNG/JPEG/
WebP only; arbitrary background/partner hosts cannot use this bridge.

Other remote images still require browser CORS and public HTTPS validation.
Raster uploads are bounded to 8 MB / 40 million decoded pixels and downsampled
to max 1920 px. SVG uploads are excluded. Async renders and uploads reject stale
results after organization/input changes. A completed PNG is downloaded directly;
Web Share with files is offered only where supported.

The revised poster layout uses a masthead, large team badges, dense result panel
and a separate image/portrait area; uploaded photos are used only when supplied.
Shared normalization preserves rich team media when event references omit it.
Older snapshots can obtain missing team media from the existing public endpoint
only when both team IDs and the match date agree; scores/stats are never changed
by this optional media lookup. Organization logos use identity-checked server-side
organization metadata when provided.

## Verification and known limits

- `pnpm test`: 139 passing tests (118 original + 21 Studio tests). Coverage includes
  Prague midnight/DST/year boundaries, every filter, bounded pages, organization
  mismatch, safe projection, SQL scope, read-only live normalization, period score
  availability, image URL validation and safe HTTP errors. Additional tests cover
  thin list enrichment, missing/foreign labels, fixture-scoped public media,
  preserving rich team logos, image-bridge SSRF/redirect/MIME/size protections,
  away-player identity/photo selection, per-org branding scope, safe rectangles,
  library search/type projection and competition/group/player media identity.
- `pnpm run build:static`: passed. The command builds the existing demonstration
  feed, not a Vercel deployment; regenerated unrelated demo files are excluded.
- `node scripts/studio-browser-check.mjs`: passed in headless Chromium, with mocked
  Studio API responses clearly labeled `browser-test-fixture`. Ten real PNG files
  were downloaded and their dimensions/signatures verified: 2 ratios × 5 fonts.
  Also checked period/Insights selection, actual CORS-enabled logo pixels, raster upload, failed CORS disabling
  export, a 390 px viewport without horizontal overflow, per-org preference
  isolation, and the existing local report/Příklepy routes. Playwright is an
  optional local test tool; set `PLAYWRIGHT_MODULE`/`CHROMIUM_PATH` when supplied
  by a separate runtime. Test images go to `/tmp/hms-studio-browser` by default.
- `node scripts/studio-insights-browser.mjs`: passed. Four more PNGs (Clean/Crazy
  × square/story), search and contextual cards with no Games filters, an
  authenticated-preview cookie fixture, actual portrait/away-team pixel checks
  rejecting the wrong home logo, manual portrait isolation across two players,
  portrait reset, preview safe guides, and 390px layout. These use synthetic API
  fixtures and a synthetic cookie, not a claimed production login.
- Read-only GETs against the existing production GameSummary on 21 October 2026
  (Europe/Prague) confirmed the following; this is separate from browser mocks:

| Game ID | Actual response | Příklepy |
| --- | --- | --- |
| F6321894-98CA-11F1-8BDF-EF2495D048F3 | Hc Slavoj Zbraslav – HC Kosti, **5:10** | **4** |
| F6312E3A-98CA-11F1-8BDF-EF2495D048F3 | PUK PAK PIVO – HC Kosti, **9:3** | **10** |

The first game currently exposes periods 2:3, 2:4, 1:3; cumulative outputs are
2:3, 4:7, 5:10. The second currently has unknown timeline coverage, so only Final
Score is available. Historical expectation 9:3/10 for F6321894 is an ID mix-up.

This workspace has no Vercel environment credentials or direct production DB
connection. Authenticated HMS listing/refresh, actual EUCHL/YHG/BNHLH credentials,
source ordering stability/currentPeriod schema, serverless cache behavior and
real iOS/Android native sharing still require a credentialed preview/device check.
Browser API fixtures are not evidence that these integrations were exercised.
The real HMS `/games` endpoint must honor the existing date/paging contract;
Studio rejects incompatible responses rather than returning unbounded data.

Before public production rollout, **authentication and organization-based
authorization are mandatory**, including authorization for every data request,
authenticated configuration management and distributed rate limiting. The current
prototype intentionally serves public sporting read models without that gate.
Do not merge/deploy it as a secured multi-tenant admin application.

## Delivery

Review branch: `codex/media-studio-sprint-1`, targeting `main`. Repository write
access was restored after the GitHub App installation was completed. Changes
are published for pull-request review only; production is not merged or replaced.

## Visual feedback verification

After user testing, real public HMS logos were fetched and used for local square
and story poster review with the captured 5:10 public summary. The actual
production S3 home-team image also passed the real server image bridge (HTTP 200,
84,116 bytes). This verifies public asset delivery, not credentialed HMS listing.
Studio's live list still needs a credentialed preview check; test coverage now
explicitly models the thin rows that previously produced placeholder team names.

## Public subject reference

Read-only public source checks on 21 October 2026 confirmed Matěj Kuracina
(`da0ba510-648c-11ef-8a7f-3b932af99033`) in game
`f6293ef1-98ca-11f1-8bdf-ef2495d048f3` belongs to Berkut Praha, the away team,
with 3 goals. The captured summary is HC Domynos Praha 1:7 Berkut Praha. His
actual profile PNG and the Berkut crest returned HTTP 200 and were used for local
visual review/export in both designs and ratios. No replacement portrait was
generated. This public-media check is distinct from authenticated HMS/DB tests.

The original wrong crest came from a renderer fallback to the home logo; missing
preview cookies could also block image fetches. Both paths now have browser
regression checks. Competition logos absent from source data use explicit name
fallback plus the scoped local override; source-provided hierarchy logos are
retained in snapshot branding and supplemented by identity-checked reads.

## Review iteration: archive and four styles

- PNG download/share names start with organization and match date, then output,
  player (when applicable), fixture, ratio and style, e.g.
  `PHM 2026-10-20 Final Score Domynos Berkut 1x1 Clean.png`. Unsafe filesystem
  characters are stripped; Czech names are preserved.
- Clean, Crazy, Artistic (gold light, serif headline and laurels) and Technical
  (grid, sharp frame and dramatic beam) share the same verified data and safe areas.
- Games exposes existing stored Příklepy alongside score/period templates.
  Official single-player Star of the Match cards reuse Game Report's
  `displayExtras` identity/lineup validation. No award is computed from points.
  Missing official stars or unavailable period history suppress those choices.
- Games requests exact inclusive calendar endpoints as documented by HMS v1,
  with `status=ALL`. Source offsets advance by 20 rows, preserving pagination
  and organization scope. Result graphics still require completed games or
  verified completed periods.
- Empty date ranges now display an explicit message rather than a blank list.

Verification: 142 Node tests and static build; browser checks cover four styles
in both PNG ratios for results and Insights (16 PNGs), archive names, period/official-star selection, all filter requests, portrait/team identity, org preferences and
390px controls using synthetic API responses. Live HMS Today and credentialed
preview database behavior require verification in the connected preview; local
checks do not establish the upstream service's actual date-boundary semantics.

## Panel controls and wreath spacing

The editor's `Barva bloků` and `Krytí bloků` (0–100%) apply together to
competition/group panels, the main card, result plate and Insight stat tile.
Settings persist only in the existing org-local browser preferences. Light,
mostly opaque panels use dark primary text; transparent/dark panels use light
text. Sponsor/logo plates retain their readable neutral backing.

Artistic team crests now leave room for the entire wreath above/below and at
both sides of the logo. Player portraits in Artistic use a circular frame sized
to the wreath, so a rectangular photo no longer covers its branches.
Browser verification includes canvas pixels for all three major panel regions,
0% versus 100% opacity, light text contrast, preference reload, both PNG ratios,
four styles and mobile controls. Responses remain synthetic browser fixtures.

## Diagnosing missing scheduled games

Games now identifies its source in the browser. An `imported-snapshot` page
explicitly says that only stored imports are available and scheduled fixtures
may be missing. An empty imported range is not presented as evidence that HMS
has no scheduled games. The HMS branch explicitly requests `status=ALL`; NOT PLAYED/RUNNING/FINISHED
fixtures in its response are retained. Only result-template availability depends
on completion/verified period data. The finished-game webhook is unchanged.

Tests: 144 Node tests, including NOT PLAYED/RUNNING/FINISHED page rows and token-absent storage
fallback; browser verifies the source notices and empty-import explanation.
The actual protected preview source has not been confirmed. If it reports imports
only, check the existing server-side HMS token's Preview environment/branch scope
in Vercel and redeploy after any configuration change; never expose its value in
frontend, logs or chat. If it reports HMS, inspect the upstream `/games` contract
and returned status coverage rather than changing finished-event ingestion.

## All game states, finished retrospective outputs

The supplied HMS API v1 guide (2026-10-15, page 9) documents the default
`status=FINISHED`, supported values `FINISHED`, `RUNNING`, `NOT PLAYED`, `ALL`,
and inclusive date boundaries. Games now explicitly sends `ALL` and the exact
selected Prague date range, replacing the speculative extra-day workaround.
Paging stays at 20 source rows with organization/range validation.

Studio Insights SQL explicitly requires `g.status='FINISHED'`. Final Score,
stored achievement and official-star exports remain finished-only; even a stale
Insights library selection cannot export after the selected game is reopened.
Scheduled games cannot produce period graphics. Existing completed-period
choices for RUNNING still require a verified timeline and supplied currentPeriod;
this does not implement or validate period-boundary detection, live achievements
or OBS polling. Those depend on the live API contract described in the review.
The finished-game importer and public Game Report/feed behavior are unchanged.

Regression tests model the actual upstream finished-only default rather than
returning synthetic LIVE/SCHEDULED states unconditionally. They cover all seven
Prague date filters, endpoint inclusion, paging, organization isolation and
finished-only output/library eligibility.

## Existing PHM brand fonts

Frontline, Pantha and Hitch Grotesk reuse the exact supplied sources from
`Wendaar/PHM-All-Stars-generator/assets/fonts` (Frontline-Regular.otf,
Pantha-Regular.otf and hitch-grotesk-VF.ttf). Local WOFF2 conversion preserves
the full character sets. They are served on the Studio origin and awaited before
PNG creation. Hitch keeps its variable weight range; the two display faces use
their real regular weight rather than synthetic bold.

All three appear in the font selector; Pantha is labelled for English headlines.
A fifth Pantha design uses big Pantha headlines/numbers with a tilted illuminated
sports treatment. Pantha supports uppercase Latin letters, digits and a small
punctuation set; it has no lowercase or Czech characters. Typography resolves
the entire text to Hitch when necessary, or Noto Sans for characters outside both
brand fonts, rather than stripping accents or mixing fonts within a Czech name.
Actual glyph coverage is recorded in `public/studio/typography.js`. The UI explains
this behavior. Frontline and Hitch contain the Czech test alphabet.

Validation: 145 Node tests; static build; five designs in both ratios for result
and Insight PNGs, all eight font choices in both ratios, real loaded-font checks
and equal canvas pixels for a Czech name under Pantha's Hitch fallback. Existing
finished-only output rules and data integration are unchanged.

## Image reliability V1 — review branch

The main Social Studio editor now opts into a bounded shared Blob loader (15 s maximum public success TTL, short error cooldowns, no automatic retry/polling). Each render owns its decoded ImageBitmaps; optional HMS photos remain warnings/fallbacks and explicit player/background/partner overrides remain required. Existing Refresh Data refreshes the selected template's image bytes as well as game metadata. Other application clients have not been migrated.

The shared image proxy classifies source failures, coalesces identical in-flight work and retains only bounded short-lived failure metadata; normal successful HTTP TTL is shortened to 15 s browser/CDN, with explicit refresh no-store. No immutable/versioned cache or HMS image-change synchronization is claimed. These changes are prepared for review, not production-deployed. See the [V1a–V1c review package, baseline, test evidence and limits](../project-docs/image-reliability-v1/README.md).

Final PR review correction: the 15-second success TTL applies only to the opt-in `policy=studio-v1` image URL used by the main editor. Legacy successful URLs retain their pre-V1 browser 1h/CDN 1d policy; errors and explicit refresh remain no-store. See [final review and release gate](../project-docs/image-reliability-v1/FINAL-REVIEW.md). No production deployment has been performed.
