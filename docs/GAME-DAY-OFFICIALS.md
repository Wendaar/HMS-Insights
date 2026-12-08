# Game Day Officials

Adds only Referee / Timekeeper to the existing match invitation, for every
organisation and public domain. The full-day schedule graphic is unchanged.
No staff database, HMS writes, additional role UI, PHM condition or new polling.

## Source and isolation

`mediaGame` already verifies the authenticated detail's organisation and game
UUID. It now projects the two fields into `{id, label: {cs,en}, people: []}`.
Strings, arrays, display-name objects and firstName/lastName are supported.
Only names are retained; contacts, tokens and arbitrary objects are not exposed.
If the detail omits a field, existing public metadata may supply it only after
both team UUIDs and the exact fixture date match the verified game. Explicit
null clears an assignment. A failed/missing optional source gives empty roles.

Read-only live checks on 2026-12-08 confirmed `referee` and `timekeeper` on the
HMS public game projection: filled values are strings, empty values null.
PHM sample `F630B908-98CA-11F1-8BDF-EF2495D048F3` has both filled; sampled EUCHL
games have a filled Timekeeper and nullable Referee. Array/object cases are
defensive compatibility tests, not a claim that the live API currently returns
those shapes. Existing authenticated/public transport is reused without a new
request; no source is read during canvas redraw. Existing 30-second source cache
is retained with organisation+game keys. MatchPreview forwards only this model.

## Editor and export

The expandable section follows match jerseys. The master switch defaults on
when source assignments exist. Each role has a visibility switch, editable
multiline names and read-only HMS source names. Overrides affect only the current
selected graphic and are never saved to storage or HMS. Restore uses the already
loaded source. Selecting another game resets all override/visibility state;
foreign-organisation or wrong-game preview responses are rejected.

Empty roles hide by default. When empty-role hiding is disabled, an unassigned
label can appear alongside a populated role. If neither role has a name, the
entire component always disappears. Existing font/accent/base colors apply.
Names wrap at words, with character wrapping for oversized unbroken words. The
layout reserves measured space above the HMS footer and below team ratings;
very large assignments reduce type/vertical scale to stay inside that space.
All existing five image ratios, styles, PNG export and share paths remain.

## Validation and release boundary

768 Node tests passed independently of Short Links. New tests cover source
binding, missing/null/malformed data, every supported name shape, field
projection, multiple names, visibility, overrides, CS/EN labels and wrapping.
Browser matrix: two actual origin names (intercepted local assets and synthetic
API fixtures) × PHM/EUCHL × CS/EN; override/reset, fixture switching, master/role
switches, copy and native image+text share. Six staff scenarios × all five ratios
produced 30 PNGs; all five styles render; mobile 390px has no horizontal overflow.
Canvas text bounds and exported images were checked. This is synthetic browser
evidence, not a claim that production has this feature.

The existing Game Day browser regression also passes (15 style/ratio PNGs,
organisation design/template/background isolation, full-day pagination, CS/EN,
native share and WhatsApp download/text fallback). No migration or environment
variable changes. Existing portal/widget/iframe tests pass in the full suite.
Requires Preview review and live post-deployment checks before production
acceptance. A Preview build does not change either public production domain.

Vercel Preview is Ready (HTTP 302 to the existing Vercel owner/team SSO):
https://hms-insights-git-codex-game-day-officials-wendaar.vercel.app/studio/phm?section=game-day
Use `/studio/euchl?section=game-day&lang=en` on the same Preview for EUCHL.
Read-only production baseline also checked 16 Studio/Game Center/Comparison/widget
URLs across both domains and PHM/EUCHL: all returned HTTP 200. Comparison and
Insights widgets retain `frame-ancestors *`; Game Center retains `none`.
This verifies the current baseline, not a production deployment of Officials.
