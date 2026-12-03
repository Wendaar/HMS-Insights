# Approved reference comparison

Original [desktop](DESKTOP.png), [mobile](MOBILE.png), [interactive prototype](VISUAL-PROTOTYPE.html) and [specification](CODEX-SPEC.md) are immutable. Implementation captures are separate under `implementation/`; private real-player captures remain outside the repository and are supplied directly to the owner.

| Area | Approved direction and implementation |
| --- | --- |
| Identity/navigation | Existing portrait/team branding, dark Overview/Achievements surfaces and teal active border; actual authorized canonical portrait was visibly loaded on the real PHM profile. No key field on an authorized profile. |
| Statistics/form/history | Distinct green G/A/PT, neutral GP, gray draw, red loss, white G+A/result tile text; right-aligned tinted historical columns. Mobile 390px has no page overflow; wide history scrolls inside its own container. |
| Development | Monthly/season counts are bars with integer ticks/exact labels; cumulative and rolling are lines. Cumulative start/context, calendar-localized labels and expandable numeric equivalent remain visible/available. |
| Fair Play/opponents | Shield/check and concise penalty labels; adaptive explicit sample warning, logos and disjoint compact comparison sets. |
| Hockey world | Placeholder replaced by real geographic OSM basemap and verified locations. Red/Yellow are one map/list site with separate surface counts/history. Mobile shows only the selected marker's text label, avoiding overlap without moving actual coordinates. |
| Scoring/target | Positive count-sized faded bubbles, no zero labels/bubbles, selected-zone details; red top/two-post net frame without bottom bar. Unknowns and technical coverage are expandable. |
| Special Teams | Same verified counts/donut, subdued PP/SH semantic tiles and expandable technical methodology. |

Deliberate differences from the illustrative prototype:

- HMS Barlow Condensed display typography and existing team-controlled hero branding remain; the prototype's system-font mockup does not replace HMS fonts.
- Milestones and records use the existing centralized replaceable Achievement Badge, as required by the functional specification. Its current temporary artwork is unchanged; this task supplies no final artwork or Hall redesign.
- The real older Preview sample has 17 starts/25 points rather than the mockup's 18/26. Source totals are never adjusted to match a screenshot; production's previously prepared cohort remains untouched.
- All supported milestone/record metrics and existing rankings/source-game details remain available. Thus section heights differ from a shortened illustrative list.
- The rink retains the shared HMS 15-category geometry so defensive/central source categories are not silently cropped away. Rendering is simplified to positive soft bubbles and concise coverage, rather than inventing locations to match an illustrative half-rink arrangement.
- A labeled isolation notice remains only in the established Preview overlay. It is not part of the production profile or new private sign-in UX.

Desktop/mobile captures cover the shared renderer with synthetic veteran, verified goalie and sparse/no-portrait cases. Separate private real captures verify actual portrait, two-team contexts and geographic venue metadata. Browser interaction checks and API evidence distinguish completed async updates from intermediate loading states.
