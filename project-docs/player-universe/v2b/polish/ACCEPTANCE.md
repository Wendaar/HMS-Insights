# V2b Preview feedback polish — PR #93

Focused owner-authorized refinement of H01/H02/H04/H05, with later authorization to supplement synthetic venue `Location` examples. This is not a new phase, V2c implementation, real-profile publication or production release. Owner accepted this V2b feedback revision on 2026-12-02 in the V2c.0 brief; production and real-source gates remain separate. Original four V2b artifacts and initial implementation evidence remain unchanged; this record supersedes the earlier rectangular zone overlays and schematic DEMO positions.

## Rendering and retained data semantics

Scoring DNA and Goal Target Map use the same 15 `rinkZones` and 9 `netZones` from Game Report. Each bubble has the fixed category center `(x+w/2, y+h/2)`. Radius is `30 × sqrt(count / maximumCount)` SVG units, so bubble **area is proportional to the goal count** within the current map/filter. All categories share the same radius scale. A known zero uses a small neutral outline; unknown goals remain in the separate unknown counter. No per-event point, jitter, coordinate reconstruction or shot-location precision is invented.

Green/teal radial gradients fade to transparent; rink lines and goal net remain visible underneath. Selected categories retain a gold ring, count/share panel and keyboard-accessible count list. The goal frame uses teal in this profile only; Game Report itself is unchanged. EV keeps its compact button with localized tooltip and visible explanation: Even Strength / vyrovnaný počet hráčů na ledě. PPG/SHG abbreviations, synchronized situation filters, coverage and Special Teams whole-context interpretation are retained.

Venue detail uses shared `.hms-outcome` chips with exact accepted colors: W `#48a94f`, D `#ed9b33`, L `#e5524d`, dark readable foreground and accessible value labels. These remain **team** outcomes, not goalie wins. Ranking bars and qualifying counts are unchanged.

## Strict venue location handling and approved test examples

Names, neighborhoods and ambiguous `Location` text are never automatically geocoded. The owner's [HMS Location-column reference](references/HMS-VENUE-LOCATION.png) supports test location text. Two explicit public map coordinates were independently verified:

| Synthetic venue ID | Approved location evidence | Coordinate evidence | State |
| --- | --- | --- | --- |
| `cccc0064-3333-4333-8333-333333333333` — DEMO Kateřinky | Ke Kateřinkám 2423/2a, Praha 11–Chodov | Official [contact page](https://icearena.cz/katerinky/kontakt/) map pin: latitude 50.02350949634926, longitude 14.51770050731319 | Verified DEMO point |
| `cccc0065-3333-4333-8333-333333333333` — DEMO ICERINK | Přetlucká 3422/23, Praha 10–Strašnice; also in owner's screenshot | Official [ICERINK map script](https://www.icerink.cz/js/map.php), linked by its [contact page](https://www.icerink.cz/kontakty): latitude 50.0632012, longitude 14.5125975 | Verified DEMO point |
| DEMO Letňany | Tupolevova, Praha Letňany, from owner's reference | No reviewed exact point in this pass | Mimo mapu / neurčená poloha |
| DEMO Sparta | Za Elektrárnou, Praha 7, owner's illustrative venue reference | No reviewed exact point in this pass | Mimo mapu / neurčená poloha |
| DEMO West | No approved location | None | Mimo mapu / neurčená poloha |

These are explicit assignments to existing **synthetic UUIDs**, not name-based joins to real organization venues. A small Preview-only preparation script annotates their existing synthetic canonical snapshots. Guarded Player Intelligence aggregation requires synthetic provenance, matching venue UUID, reviewed source and valid explicit coordinates. Weak/unreviewed text and mismatched IDs do not create points. No real game is changed.

The veteran shows **2/5 mapped venues, 3/5 unmapped, 4/5 known city coverage and one known city**. The map is a fitted coordinate preview with north-up geographic positioning, neutral grid and clear “no street basemap” label; no fictional roads or approximate positions remain. No external tile provider, runtime geocoder, API key, paid service or per-visitor location request is used. Pins and lists stay synchronized; unmapped venues remain fully selectable in the ranking/detail/history. A future reviewed, organization-owned venue registry/provider is still needed before real geographic mode can be accepted. Real pilot geography remains unavailable.

Venue logos are projected from the existing canonical `venue_logo_url`, sanitized through the unchanged HMS sporting-media allowlist, and reused in list and detail. Missing/rejected/broken images retain initials. Current canonical Preview inventory has **zero venue logo URLs**; no logo is guessed from a team or copied from an unrelated arena. Available/broken logo behavior is verified with a labelled browser component fixture. No media-host policy is broadened. Subsequent logo-only metadata edits require the normal controlled projection refresh; this pass does not alter migration 012 or introduce a venue-registry migration.

## Architecture, safety and validation

The module model is `player-performance-v2b.2` / `player-hockey-v2b.2`, with additive logo/location fields in existing cached module DTOs. Existing versioned scope, ownership, generation, publication, correction/delete and bounded history mechanisms are retained. Background projections were refreshed in the existing isolated Preview schema. No schema migration was created or applied. Canonical player statistics, publication policies and saved site configurations are fingerprinted unchanged; only the explicitly authorized synthetic venue metadata is added.

All 702 regression tests pass. Focused tests cover proportional bubble area, safe logos, no inference from ambiguous venue names, matching synthetic venue IDs, reviewed coordinate proof, strict rejection on real/unverified snapshots, and unchanged hockey reconciliation, cursor/correction/deletion/policy behavior. Hosted evidence, desktop/mobile/iframe screenshots, source fingerprints and final measurements are stored below in this directory. Source references are preserved separately from implementation captures; protected real-player identities and credentials remain outside Git.

No production deployment, production migration, merge, other application redesign, new paid infrastructure or V2c work. Stop for owner review.

## Hosted review and results

[Preview hub](https://hms-insights-preview-4xjbon8b6-wendaar.vercel.app/) · [Experienced skater](https://hms-insights-preview-4xjbon8b6-wendaar.vercel.app/players/v2a/cccc0001-3333-4333-8333-333333333333?modules=hockey-world,scoring-dna,goal-target,special-teams&lang=cs) · [Protected real pilot](https://hms-insights-preview-4xjbon8b6-wendaar.vercel.app/_acceptance/real-pilot.html). Existing Vercel owner/team sign-in and organization Preview codes apply; private access file is outside Git.

[Desktop](implementation/desktop.png) · [Mobile](implementation/mobile.png) · [Analytics desktop](implementation/analytics-desktop.png) · [Analytics mobile](implementation/analytics-mobile.png) · [Actual 360px iframe](implementation/iframe-360.png). Primary screenshots use actual canonical DEMO projections, not the logo component mock. Original reference and initial-delivery pictures are retained in the parent directory.

Hosted tests passed **55 checks** with zero captured browser errors. They exercise verified/unmapped selection, canonical bubble centers/positive gradients, shared filter, keyboard input, EV meaning, exact W–D–L colors, zero/unknown and goalie states, context/role changes, fixed/search/context/compact/iframe integration, 1280/768/390/360 layouts and actual control bounds. Available/broken logo handling uses a separately labelled synthetic browser component fixture; canonical source logo URLs remain unavailable. Builder configuration was read only, with no draft/publication mutation.

150 warm reads, concurrency 6: application p95 **382.1 ms**, client p95 488.2 ms, max 9876 bytes, 2 SQL reads, zero HMS calls. Cold process observation: application 404.1 ms, client 1559.4 ms; one observation, not a percentile or forced DB-resume experiment. Full [functional/performance evidence](evidence/hosted-validation.json), [query plans](evidence/query-plans.json), [metadata preparation](evidence/venue-metadata-preparation.json) and [source fingerprints](evidence/source-fingerprints.json) are retained. Statistics, publication policies, saved site configurations and production fingerprints match their baselines. No schema migration. Temporary automation bypasses were revoked and unauthenticated access returns Vercel Authentication.
