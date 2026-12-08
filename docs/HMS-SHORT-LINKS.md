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
Primary key handles code collisions; UNIQUE(organization, game_id) handles races.
A first creation reads then inserts; repeats read one row without updating it.
Collisions retry at most five times. Redirects require one indexed SELECT, no HMS
read. Redirects are not CDN cached to avoid caching tenant policy after changes.
Game Day's existing 30-second source cache stays unchanged. Day browsing creates
no link records. Missing storage or migration leaves existing long links usable.
The stored competition/team scope is immutable for stable previously shared
links; corrections to fixture team assignments require an explicit future policy.

## Verification

`node --test`: 767 passed. PostgreSQL/PGlite exercises the actual migration,
concurrent creation, collision retry and idempotence; handler tests cover both
shared domains × PHM/EUCHL × CS/EN, custom-domain isolation, safe redirects,
foreign fixture rejection, invalid codes and storage fallback. Existing URL,
portal/widget and iframe regression tests pass. Browser/device validation is
reported separately; synthetic tests are not a live HMS acceptance claim.

Read-only production baseline on 2026-12-08: both domains return 200 for the
organisation catalog, PHM/EUCHL fixture lists and match previews. The HERO-host
preview currently generates PHM-host URLs, confirming the bug addressed here.
New short routes and migration are not deployed to production by this change.
Preview review and real-domain acceptance remain required before promotion.
