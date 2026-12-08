# HMS Short Links

Game Day match selection uses the existing verified `matchPreview` read and
returns `/g/<code>` and `/c/<code>`. One 72-bit random, globally unique code maps
to one organisation UUID + fixture UUID. CS/EN is a query parameter; both routes
share the same record across domains. No external shortening service, analytics,
polling, extra HMS read or administration UI.

## Domains and routing

The two shared production origins come from `public/public-output.js`:
`app.phmcup.cz` and `public.heromanagementsystem.com`. Game Day validates the
request Host and creates links on that host. Redirect Location is relative, so
the incoming host remains unchanged. Forwarded/Origin headers cannot select it.
Only server-owned Vercel Preview hostname metadata permits a Preview origin.

Future client domains extend the existing `HMS_STUDIO_ORGANIZATIONS` entry with
`publicOrigins: ["https://client.example.com"]`. These are HTTPS origins without
paths or ports; a custom origin can belong to only one organisation. Domain DNS
and Vercel domain attachment must still be configured separately. An unknown
host, foreign custom host, unknown organisation or malformed ID fails closed.
There is no middleware in this repository. Existing host-specific portal routing
and public/iframe routes are unchanged. Rewrites reuse `api/game-summary`, adding
no serverless function. Local development uses the same handler.

Targets are rebuilt from UUIDs and the current organisation slug. No arbitrary
URL is stored or accepted. Game Center and Team Comparison retain their existing
public access policy. A short link grants no additional target access.

## Database and performance

Apply `db/migrations/014_short_links.sql` to the intended shared Neon database
before enabling persistent links. Do not copy production data into Preview.
Owner-authorized production release builds with `[hms-short-links-release]` in
the Git commit message execute this additive migration inside Vercel using the
existing sensitive DATABASE_URL. Lock/statement timeouts and uniqueness checks
stop a failing build before promotion. Other builds do not run the migration.
Primary key handles code collisions; UNIQUE(organization, game_id) handles races.
A first creation reads then inserts; repeats read one row without updating it.
Collisions retry at most five times. Redirects require one indexed SELECT, no HMS
read. Redirects are not CDN cached to avoid caching tenant policy after changes.
Short-link database work has a 1.5-second abort budget per lookup/creation, so a
slow optional database cannot consume the whole Game Day response timeout.
Game Day's existing 30-second source cache stays unchanged. Day browsing creates
no link records. Missing storage or migration leaves existing long links usable.
The stored competition/team scope is immutable for stable previously shared
links; corrections to fixture team assignments require an explicit future policy.

## Verification

`node --test`: 768 passed. PostgreSQL/PGlite exercises the actual migration,
concurrent creation, collision retry and idempotence; handler tests cover both
shared domains × PHM/EUCHL × CS/EN, custom-domain isolation, safe redirects,
foreign fixture rejection, invalid codes and storage fallback. Existing URL,
portal/widget and iframe regression tests pass. Slow-database cancellation also
returns the original invitation links. Browser checks use real handlers and
PostgreSQL with synthetic sports data, both origin names × PHM/EUCHL × CS/EN,
copy/native share, stable codes and outage fallback. The real redirect handler's
302/relative Location is asserted; browser landing navigation uses an adapter
and a placeholder page to avoid unintended production requests. This does not
claim an end-to-end live production redirect. Existing Game Day browser regression
passes 15 PNG variants, org settings isolation and WhatsApp download/text fallback.

Read-only production baseline on 2026-12-08: both domains return 200 for the
organisation catalog, PHM/EUCHL fixture lists and match previews. The HERO-host
preview currently generates PHM-host URLs, confirming the bug addressed here.
Sixteen read-only HTTP checks of Studio, Game Center, Team Comparison and Insights
widgets return 200 across both domains and organisations. Existing iframe policy
remains `frame-ancestors *` for Comparison/widgets, and `none` for Game Center.

New short routes and migration are not deployed to production by this change.
Vercel Preview build succeeds and the Preview page returns 302 to Vercel SSO:
https://hms-insights-git-codex-hms-short-links-wendaar.vercel.app/studio/phm?section=game-day
The migration has not been applied to a hosted Preview DB. Available Vercel API
credentials return 403, so isolated Preview database configuration could not be
verified or changed. Preview review, migration on an isolated Preview resource
and live-domain acceptance remain required before promotion.
