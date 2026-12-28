Ostré adresy: [Show Control](https://public.heromanagementsystem.com/show-control?org=PHM), [Media Mapping](https://public.heromanagementsystem.com/media-mapping?org=PHM), [rozcestník](https://public.heromanagementsystem.com/control?org=phm). Staré adresy `/studio/announcer` a `/studio/media-mapping` zůstávají přesměrováním.

# Media Mapping · centralized sound assignments

Open `/studio/media-mapping` from Media Studio, Control Center or Show Control's settings. This is the shared audio mapping layer; Show Control is the playback surface. No upload is needed at the venue.

## Prepare files in GitHub

1. Use the GitHub link inside the configurator. It targets the branch serving that deployment: preview files must be committed to the preview branch; production files go through the normal main/PR workflow.
2. Upload owned/licensed MP3/WAV/OGG/M4A/AAC/FLAC/WEBM to `public/media/audio/shared/` for general availability, or `public/media/audio/phm/` (organization slug) for the organization's catalog. Subfolders and Czech filenames/spaces are supported. Limit 30 MB/file and 1,000 files. A mix is a prepared single audio file; multi-file playlist editing is not implemented.
3. Wait for Vercel's deployment to finish. `scripts/build-media-catalog.js` scans files automatically into `public/media/catalog.json`. No filename convention determines a team, sponsor or cue. Refresh the configurator and select/preview the new file.

These are public static web assets. Organization filtering is not file-URL confidentiality. Never upload confidential or unlicensed files. The bundled original `test-tone.wav` is a quiet three-note synthetic test signal and has no automatic assignment.

## Assign once, use across computers

1. Select the organization and unlock with its existing Operations code or Tools Admin access code. The code is held only in page memory, never placed in a URL or browser storage. The API accepts the existing Operations secret for the same organization as well as its Tools Admin secret (or existing webhook fallback), never an HMS API token. No credential value or other app's access configuration is changed.
2. Pick a file, choose the target and cue, set gain and whether to loop, then add the assignment. Targets: organization default, named HMS team, selected HMS match, or named HMS sponsor. Teams/sponsors reuse the existing verified sponsor/teams catalog; matches use the Studio date picker. The server independently validates ownership on save and publish.
3. Save the draft, then publish. Draft changes do not affect operators. Another editor's revision causes a 409 conflict rather than overwriting their changes. Reload the latest version and reapply the edit.
4. Select or refresh the match in Show Control. Published mappings load centrally, including on another browser/computer with no local audio uploads. A new mapping takes effect on the next cue; currently playing audio keeps its original source and stops only under operator control/end of track.

## Precedence and playback

For HOME/AWAY cues: exact match+side → match+both → actual team → organization default+side → organization default+both → legacy local test profile → silent. A sponsor cue resolves by the exact organization's HMS sponsor ID. Match overrides win over team choices; no other organization is ever substituted.

An explicitly mapped file that disappeared is shown as missing and disabled. It does not silently fall back to a different song. Generic music can be available in `shared/`, but default assignments remain separate for each organization. Sponsor and team names can change without breaking UUID bindings.

File IDs are derived from their path; replacing bytes at the same path preserves assignment identity, while the checksum changes the playback URL version. Renaming a file creates a new identity: update mappings before removing the old file.

## Central storage and environments

The existing `hms_tool_instances` store holds one `library` instance per organization, with `draft`, `published` and optimistic `revision`. Explicit production uses tool `media-mapping`; preview/local uses `media-mapping-preview`. The API reports this sandbox state; preview publications cannot replace production mappings. Existing shared PostgreSQL `DATABASE_URL` is required. No in-memory or browser-only substitute is presented as a successful central save. The existing table is created only through an authorized save, consistent with the other Tools workflows.

GET `/api/media-mapping?org=PHM`: published bindings plus the branch's organization-filtered file inventory.

GET actions `access`, `manage`, `context`; POST actions `save`, `publish`. Management requires Bearer authorization and same-host Origin when present. Bodies are limited to 100 KB and 200 bindings; each configuration can include at most 20 match overrides, validated in bounded parallel batches. Public responses contain sporting IDs and file metadata only. The API shares `api/game-summary.js` to avoid adding a serverless function.

The Vercel build command generates only the media catalog and leaves the established public directory/routing intact; only the small catalog JSON is explicitly included in function bundles. Audio files are delivered as static assets, not through database blobs or the serverless function. Local Node serves the same files for testing.

## Stadium preflight

- Confirm the GitHub upload is on the same branch/deployment as the operator panel.
- Check the editor reports central database ready and organization management configured; otherwise no central save/publication is possible.
- Publish general and team/sponsor/match assignments, then open the selected match in a second browser/device to verify the shared configuration.
- Press each required cue once, confirm loop/volume/STOP, test Czech speech over music, and check the actual PA/OBS routing.
- Venue playback needs connectivity to fetch static audio; no offline download/cache guarantee is claimed in this version. Preload/airplane-mode support is deferred.

Tests cover authorization, organization/target ownership, publication/revision conflicts, missing files, environment separation and exact precedence. Browser checks use an injected database/HMS fixture and the actual bundled WAV for native decoding. Live deployment readiness is checked separately; a real team song cannot be mapped before it is uploaded.

## Large mixes: direct Vercel Blob uploads

The existing GitHub inventory remains supported. For larger files, connect a **public** Vercel Blob store to the project for Production and Preview so the server receives `BLOB_READ_WRITE_TOKEN`, then deploy. No new paid tier or provider account is created by this code. The configurator reports whether a store is configured; missing credentials leave GitHub audio usable.

In Media Mapping, unlock the selected organization and use **Nahrát velký mix**. Supported files: MP3, WAV, OGG, M4A, AAC, FLAC and WEBM, 1 byte–512 MiB. Browser → Blob transfers use the official bundled SDK's multipart upload and progress callback. The app API receives only the small metadata request, never the audio bytes. Cancel stops the running upload; completed files are never overwritten. Upload authorization is limited to a newly generated pathname, one content type, the declared exact size ceiling and one hour. Only the same organization's existing admin/Operations code can obtain it; code and the Blob read/write credential are not persisted in browser storage. The browser receives only a scoped upload token. There is a per-warm-instance limit of 20 new authorizations per organization/hour, not a global billing cap.

Files are placed in `hms-media/production/<ORG>/<uuid>/<safe-name>` or the separate `preview` namespace. New uploads are organization-owned; organization-default mappings provide general sounds for that organization. Existing shared GitHub sounds remain available to all organizations. New metadata is discovered through the store's authenticated list API and written to the existing PostgreSQL tool-instance store (`media-assets` / `media-assets-preview`), with optimistic revisions. Public readers use this central metadata manifest rather than listing Blob on every LIVE poll. There are no new database tables to migrate. File registration does not change an unsaved mapping draft or its revision. Assigning and publishing still use the original mapping layer.

After upload, the new file is selected for preview/assignment. If inventory registration is interrupted, **Dokončit načtení do knihovny** retries discovery without uploading the file again. **Obnovit zvuky z úložiště** rebuilds the manifest after external file changes. Only uploads under the application-owned path structure are included. A file uploaded arbitrarily in the Vercel dashboard is not automatically assigned. Raw storage URLs are public, even though editing is protected. No file deletion UI is introduced.

Blob URLs are immutable and restricted to HTTPS public Vercel Blob hosts and the expected audio pathname structure. Provider listing establishes ownership; browsers cannot submit arbitrary remote URLs as assets. Existing local paths retain their byte-checksum versioning. Blob `checksum` is a URL identity hash, not a cryptographic claim about file contents. Blob outage does not erase the GitHub catalog or the stored publication. Show Control plays remote audio directly, preserving STOP, ducking, volume and current-track continuity. HTTP range support permits progressive playback; full offline playback is not implemented.

Storage, list operations and audio delivery count against Vercel's plan limits. The implementation does not guarantee unlimited/free use; Hobby limits can stop storage access. Prepare and check files before the event, and verify PA/OBS routing on the actual device. A 128 MiB original silent WAV is transferred as 16 real SDK parts to a local HTTP provider fixture, decoded through HTTP ranges, assigned/published and resolved in a second clean browser in `scripts/media-blob-browser.mjs`. This is not a claim of a real Vercel store upload until deployed verification is recorded. The generated test file is ignored under `artifacts/`, not committed or uploaded by that test.

## Arena Show V2 · sequence effects

The existing cue selector now includes **Announcement Intro**, **Attention Chime**, **Goal Accent**, **Assist Accent**, **Score Accent**, **Home Celebration** and **Stars Fanfare**. Upload organizer-supplied audio through the existing library (or use an existing licensed asset), select the desired organization/team/match target and slot, save and publish. No PHM file or default assignment is hardcoded.

Intro precedes event/manual speech, Attention Chime precedes neutral quick messages, goal/assist/score accents follow their confirmed clauses, Stars Fanfare precedes stars, and Home Celebration is the legacy slot name used for the **favored** side in either HOME HYPE or AWAY HYPE. Match + side wins over team and organization defaults exactly as for existing cues. Manual matches have local identities; use organization defaults or local team profiles for them. Central match/team targets continue to require real, organization-owned HMS IDs.

Sequence effects always play once; their end event starts the next step. A missing file, unavailable slot or decode/play error is skipped. Keep clips short and test the complete sequence in Show Control. Unmapped slots are silent. No sound generation, file replacement, schema migration or change to existing assignments is required. Existing standalone Goal Horn/music buttons retain their mapping keys; new pads now interrupt all previous playback unless an operator explicitly enabled music ducking for speech.

## Arena Show V2.1 · organization button colors

The **Barvy tlačítek · celá organizace** grid configures the twelve Show Control sound pads independently for HOME and AWAY. Colors are optional organization defaults, independent of sound bindings. Unlock the existing organization management, edit the swatches, save the draft and publish. The same revision/conflict, authorization and Preview/Production separation apply; no new storage layer or access code is required. Locked users can inspect published colors but cannot save/publish them.

The existing schemaVersion 1 configuration accepts an additive `buttonColors` object, for example `{"goal-home":"#26764f","goal-away":"#a84442"}`. Only known HOME/AWAY pad IDs and six-digit hex colors are accepted. Omitted colors in legacy clients preserve the saved draft's colors; an explicit `{}` clears them. Sound bindings remain required and unchanged. Color publication does not create, replace or upload audio.

Show Control preserves local device choices and legacy cue-wide colors. Operators can inherit the organization's default for an individual pad or explicitly reset all local colors for that organization. Published defaults appear on a clean device at load/match selection or the existing metadata refresh; manual **Obnovit** fetches metadata without connecting to HMS. No additional continuous polling is used.
