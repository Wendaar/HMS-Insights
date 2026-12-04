# HMS Extras / Wootera — proposed integration contract

Status: proposal for agreement, **no live SSO endpoint or trust relationship implemented**. Uses the existing `/players/{org}/{playerId}?embed=1&lang=cs` renderer and Player Intelligence publication checks. An ID is a selector, never authentication.

## Public self-profile

Wootera supplies an agreed parent origin, organization slug, stable external player ID and its namespace, language (`cs`/`en`), optional owned competition/season/team/role context. If that ID is already the canonical HMS Player UUID, no duplicate identity store is needed; otherwise agree a server-controlled org-bound mapping. No name matching. The fixed player renderer has no search. Normal standalone URLs omit `embed=1`.

Only an already public profile may load anonymously. Unknown IDs, hidden profiles, invalid organization/context and unavailable prepared data retain existing safe states. Changing `playerId`, `modules`, `embed`, `portalPage` or `widgetInstanceId` never grants scope or publication permission. Existing widget locks remain authoritative. Ordinary share URLs contain selectors only, no bearer keys, login codes or externally supplied return URLs.

## Non-public self-profile — agreement required before enabling

Preferred: server-to-server exchange of a **single-use opaque code** for a short-lived, org/player-scoped assertion, bound to an explicit HMS audience and approved parent origin. Alternative: issuer-signed short-lived assertion with agreed `iss`, `sub`, canonical org, `aud`, `iat`, `exp`, `jti`, key ID and replay prevention. Example lifetime 60 seconds is a proposal, not a deployed policy. Verify issuer/signature/expiry/audience/tenant/mapping/replay before any session; rotate keys with an overlap window and reject revoked assertions.

Do not put owner/admin credentials in query strings, HTML, referrers, ordinary URL logs or parent messages. A parent `postMessage` is never authorization. If a browser handoff or sizing protocol is introduced, allow only exact agreed origins, verify `event.source === iframe.contentWindow` (or expected parent), schema, type, version and bounded numeric height; reject wildcards, extra identity claims and unknown message types. **This release adds no postMessage protocol.** Existing iframe sizing remains ordinary fixed height/scrolling, so there is no message-based auth surface.

Third-party cookies cannot be assumed. Private embeds currently show a localized first-party sign-in link rather than redirecting an iframe through repeated login. Future options: first-party top-level handoff followed by an audience-bound one-time frame session, or explicit cookieless short-lived assertion exchange designed with Wootera; neither is enabled here. Preserve secure HttpOnly first-party owner sessions and current CSRF/tenant protections. Do not weaken global CSP or framing policy. Private allowed origins and logout/revocation must be agreed before any future change.

## Questions to resolve with Wootera

1. Is the player ID the canonical HMS UUID? What namespace and organization ID mapping are guaranteed?
2. Exact production/staging parent origins? Is a top-level first-party handoff possible?
3. Which server issues/exchanges identity, signs assertions, stores replay IDs and rotates keys?
4. Which public/private scopes are intended, and who authorizes access to another player's profile?
5. Session lifetime, logout propagation, revocation latency and account/organization switching behavior?
6. Need for resize events, maximum frame height, sandbox/referrer/CSP constraints and error messaging?

The adjacent [fake selector fixture](wootera-fixture.json) is documentation/test input, not a valid token or a real player. Do not send invitations or enable SSO from it.
