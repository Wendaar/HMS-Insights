# Wootera request — official individual awards and goalie semantics

The current repository has an existing normalized individual award adapter (`src/domain/player-award-source.js`) and Achievement Engine. It requires verified published assignments; it must not infer awards from rankings, Game Stars, team membership, editorial All-Stars or draft Official Closing selections.

Verification scope, 2026-12-22: inspected current public `playersStats`, `goaliesStats`, public game metadata and existing Game Reports. None establishes a season/career official individual award assignment feed. The repository's supported authenticated HMS client exposes no verified award transport. This is **absence of a verified accessible contract**, not a claim that no HMS installation or undocumented endpoint supports awards. No speculative award endpoints or administrative credential scraping were used. Please confirm the supported current API and access requirements.

Please provide:

- A documented read endpoint and versioned example for **actually awarded, published individual assignments**, separate from award definitions, nominations and drafts; organisation ownership and least-privilege server authentication/publication rules.
- Stable award/edition ID, stable assignment ID, recipient `playerId`, recipient role, organisation/competition/season IDs, optional exact team/group/phase context, actual award name and verified awarded date (or explicit unknown).
- Published/revoked/corrected status, monotonic revision/updated time, authoritative deletion/revocation semantics, pagination, rate limits and expected historical coverage. Explain whether an empty page is authoritative or unavailable/partial.
- Permitted public logo/image and credit/usage/revocation rules. Avoid registration/contact details in the sporting response.
- Test cases for a player with two different awards, corrected/revoked assignment, duplicate delivery, transfer between teams and the same player identity in two organisations. Include a way to reconcile a bounded official recipient list to HMS UI.

This maps directly into the existing adapter's organisation/player/role/scope/publication/revision checks. Until verified, `sourceStates.awards='unavailable'`; do not display a true zero or generate replacement trophies. Official Closing remains a separate source requiring its own published individual entitlement contract; this PR does not merge or fabricate it.

For goalie reconciliation, please also document actual appearance versus lineup GP, W/D/L and official winning/losing goalie assignment in split games, shared/personal SO, shootouts, empty-net goals and administrative results. Current inspected official rows can have GP different from W+D+L. Provide individual saves/GA/TOI and active intervals or explicit appearance markers, categorical goal origins/net targets, and which keeper each conceded goal belongs to; specify unknown/unassigned events. We can safely show named-event participation and team outcomes now, but cannot infer full ice time or official split-game decisions.

Acceptance: a real scoped published award assignment reconciles with HMS UI, survives idempotent replay, changes/revokes correctly in the existing Achievement Engine, and cannot leak across organisations. This is a request document only; nothing was sent to Wootera by this task.

## Controlled-pilot clarification: default keeper and inconsistent events

The owner confirms HMS currently has no start/substitution timeline. A unique lineup keeper is the default for unassigned saves/concessions; an explicitly assigned event takes precedence. Positive saves establish participation; roster presence or conceded goals alone must not award GP/W/SO. Please document a stable **active/default keeper** field distinct from a generic G position and an authoritative correction/version contract for detailed events.

Two audited PHM games have **two `ListPosition.isGoalie:true` players on the same team**, with respectively 27 SV/6 GA and 24 SV not assigned to a player. Neither public lineup order nor official season aggregates establishes which flagged keeper owns them. Please expose the actual default keeper or corrected per-event player IDs, including how empty-net goals and zero-save appearances are represented. Do not silently interpret generic position as an active stint.

For the owner-supplied [EUCHL game](https://prod.hms.wootera.net/org/euchl/games/36D61490-CF7C-11F1-8A60-9FE2900C32A4), the owner and current lineup say Pimentel played and McNeil/Pavesio stayed on the bench. Stored Game Report assigns McNeil 22 SV/4 GA and Pimentel 8 SV/0 GA; live public Broadcast confirms lineup but does not expose detailed goalie event IDs. Please provide a least-privilege current detailed event read/revision so we can distinguish stale stored data from upstream assignment errors, preserve intentional event overrides and revoke erroneous ones. No automatic transfer or fictitious Pimentel SO is acceptable. Private exact PHM identifiers can be supplied through the approved support channel; they are not published in the anonymized audit.

This is a documented request only; no support message was sent and no unavailable API contract was invented. See [pilot findings](PILOT.md).
