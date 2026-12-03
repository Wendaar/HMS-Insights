# Real Data Feedback #01 · implementation

Approved originals are retained unchanged in this directory; SHA-256 values are in [reference-hashes](evidence/reference-hashes.json). The original interactive prototype was exercised before implementation: form windows, monthly/season/cumulative/rolling charts, metric selection, adaptive opponents and map situation filters. Illustrative reference totals were never imported as real statistics.

## Presentation and prepared contracts

Player Universe consumes opt-in [sports UI conventions](../../../docs/HMS-SPORT-UI.md). The old shared W/D/L values remain unchanged for existing applications; only this renderer maps them to the approved darker semantic palette with white result text and gray draws. Summary/form statistics and history columns share metric colors. Ordinary controls and Overview/Achievements tabs are dark with teal emphasis. HMS Barlow Condensed/Segoe UI roles and team branding remain.

Monthly/season counts use integer-axis bars with exact values, while rates, trailing five-game means and cumulative counts use lines. The versioned background projection prepares cumulative prefixes across the complete bounded selected context, then returns at most 60 periods. Missing periods and unknown observations remain null; an unknown prefix does not become a fabricated total. Cumulative rate controls are unavailable because summing ratios has no valid meaning. Accumulation start/context and partial history are explicit. Weighted goalie rates remain unchanged. SVG titles, focusable marks and an expandable equivalent supply accessible values without a chart dependency.

Opponents default to automatic qualification: prefer three games when at least four opponents qualify, otherwise two, then one. Explicit 1–20 game thresholds remain available. Small samples are labeled; top/bottom sets are disjoint, with no empty bottom list for a lone eligible opponent. Personal production and team results remain separate.

Milestones and records now call the **existing** replaceable `renderAchievementBadge` registry. No artwork changes. The Player Performance milestone ladder and Career Club catalog deliberately have different steps; the header presents the highest **attained club tier**, not the current statistic or next target. Example: 17 recorded starts can correctly feature the 10 GP club while the finer milestone ladder shows 17/20 and attained 15. Both use the selected prepared context; tests preserve this distinction.

## Verified venues

`src/domain/venue-registry.js` is the durable, tenant/UUID-bound curated registry. The owner's HMS Venues reference establishes available name/nickname/location/web/logo fields. Canonical published game reports supply the actual venue UUID/name/logo links. Official venue maps or Prague City Tourism supply independently identifiable locations; no approximate name geocoding is used. Each registry site records coordinates, city, physical identity, source URL, verification date and exact HMS surface mappings.

| Site | Coordinate evidence |
| --- | --- |
| ICERINK | [Operator map](https://www.icerink.cz/js/map.php), explicitly contains the marker latitude/longitude; Red/Yellow share this site |
| Kateřinky | [Operator contact](https://icearena.cz/katerinky/kontakt/), explicit map pin coordinates/address |
| SPM | [Prague City Tourism](https://prague.eu/cs/objevujte/spm-arena-zimni-stadion/), named arena/address and coordinate-bearing directions link |
| Letňany | [Prague City Tourism](https://prague.eu/en/objevujte/ice-arena-letnany/), named arena/address and coordinate-bearing directions link |
| Fortuna | [Operator directions](https://www.sportovnihalafortuna.cz/sportovni-hala-fortuna/jak-se-k-nam-dostanete), explicit DMS coordinates, converted arithmetically to decimal |

Background aggregation merges verified physical sites, retaining each surface's observations/statistics and separately paginated history. The directory preserves unresolved venues with an explicit unmapped state. Arena Explorer uses distinct verified physical sites, not the number of ice sheets. Existing independently verified physical-site evidence remains supported. Registry updates require an authorized reviewed code change, model-version bump and explicit bounded re-preparation; visitors never fetch the registry from GitHub or resolve locations.

The responsive map plots actual coordinates on a bounded nine-tile OpenStreetMap basemap. Visible attribution, standard browser caching, lazy visible-map loading and origin-only Referer follow the [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/). No geocoder, polling, bulk prefetch or new paid infrastructure. The external basemap is best effort; known geographic markers/list remain usable if tiles fail. Mobile labels appear only for the selected marker to avoid overlap; the complete accessible venue list remains present.

Scoring maps retain HMS's 15 origin/9 target categories and canonical centers. Bubble **area** scales with count, with a soft positive green/teal fade. Zero bubbles/labels are absent. Selection/count details and unknown values remain available; no measured shot coordinates or perspective flip are inferred. The net frame has a red top/two posts and no bottom crossbar. Special Teams keeps the same donut/count arithmetic; technical details are expandable.

## Portraits and penalty units

Missing portraits had two distinct causes: the old public-report pilot deliberately withheld them, and unpublished portrait grants also hid canonical images from owner-only views. A dedicated **server-verified owner policy**, never a query parameter, now permits existing allowlisted canonical sporting portraits in owner mode. Public publication and portrait grants remain unchanged; ordinary admin preview does not bypass them. No private registration/profile API or media-search import is used.

The existing public game report and its identified penalty event both record `penaltyMinutes: 1.75`; source normalization converts HMS duration strings to **decimal minutes**, with fractional numeric values stored unchanged. This means 1.75 minutes arithmetically equals 1m45s; it does not mean 1 minute 75 seconds. The original unnormalized HMS duration is not retained in the public report, so the reason this minor penalty is shorter than two minutes is **not verified**. No rounding, source correction or silent statistical alteration was made.

The isolated Preview's existing owner sample has 17 starts/10 G/15 A/25 PT, whereas the previously prepared production cohort has 18/11/15/26. It is an older bounded sample, not a regression or full-career claim. Only metadata for its existing 17 reports was enriched; no missing game was copied/imported and no production data was modified. Initial missing venue/zones/portraits in this historical pilot are not fabricated to match the reference.

## Owner session and rollout

Separate Control Center sign-in establishes an HMAC-signed, organization-code/UUID-bound eight-hour cookie: `__Secure-hms_player_owner`, Secure, HttpOnly, SameSite=Strict, Path=/api. The master key stays in the sign-in form only until success; it is not stored in browser-readable storage, cookie contents, URLs or renderer options. Safe return URLs retain profile context and reject external/foreign targets or secret parameters. Cross-profile PHM navigation reuses the cookie. Expiry redirects to sign-in; sign-out clears it. Rotate the dedicated owner credential, remove the organization allowlist or turn mode off to revoke sessions server-side. No session table or per-read write.

Cookie sessions permit private reads only. Operator imports/preparation still require explicit dedicated bearer access and 1–5 owned IDs; public publication and destructive actions stay disabled in owner mode. Foreign origins/CSRF logout are rejected. Fixed, dynamic and visitor-selection widget paths retain existing contracts; no saved/published configuration is silently changed.

No migration or new environment is required. The review branch is based on merged #97/#98/current main. Before a separately authorized production promotion, explicitly prepare the five selected IDs through the existing bounded drain plus Achievement Engine preparation using the new versions. Drain now recognizes old module versions without requiring a fake source correction, and identical projections are not rewritten. Then verify cookie sign-in, private profile reads and anonymous denial. Preserve existing rollback deployment; reverting code restores the previous model requirements, so prepare matching versions if rolling back caches. Public Player Universe stays disabled; #82/008/009, Cards, Hall artwork and Spotlight remain outside scope.
