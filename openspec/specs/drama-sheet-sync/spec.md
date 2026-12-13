# drama-sheet-sync Specification

## Purpose

The sheet-sync pipeline makes a private Google Sheet the single
source of truth for the cdramas watchlist, enriches new YouTube
links daily into committed catalog data, prunes watched entries,
and lets the UI write a small set of state (watched flips, resume
position, subtitle offset) back to the sheet without writing to the
repo at runtime.

## Requirements

### Requirement: Google Sheet is source of truth

The system SHALL treat a private Google Sheet owned by the owner as
the authoritative watchlist. The sheet SHALL define an explicit
header schema with at least: `url`, `state`, `slug`, `processed_at`,
`subtitle_offset`, `episodes_json`, `updated_at`. The pipeline and the
Apps Script backend MUST read and write using those column names.

#### Scenario: Owner adds a link

- **WHEN** the owner pastes a YouTube URL into the sheet with no
  state
- **THEN** the pipeline treats it as a new entry to enrich on its
  next run

#### Scenario: Sheet schema drift

- **WHEN** a required header is missing or renamed
- **THEN** the pipeline fails loudly with an error identifying the
  missing column rather than silently skipping rows

### Requirement: URL support: single video and playlist

The pipeline SHALL accept both single-video URLs and playlist URLs.
A single-video URL expands to a one-episode drama whose slug derives
from the videoId. A playlist URL expands to a drama whose episodes
are the playlist's items in playlist order.

#### Scenario: Single video

- **WHEN** a row's `url` resolves to a single video
- **THEN** the resulting drama has `source: "video"` and one
  episode

#### Scenario: Playlist

- **WHEN** a row's `url` resolves to a playlist with N items
- **THEN** the resulting drama has `source: "playlist"` and N
  episodes indexed 1..N in playlist order

### Requirement: YouTube Data API enrichment

The pipeline SHALL use YouTube Data API v3 to resolve titles,
descriptions, poster thumbnails, durations, and channel references
for each video it processes. The API key SHALL be read from a
GitHub Actions secret and MUST NOT be committed to the repo.

#### Scenario: Enrichment succeeds

- **WHEN** the pipeline processes a new YouTube URL and the API
  responds successfully
- **THEN** the resulting record carries the enriched title,
  description, thumbnail URL, duration, and channel reference

#### Scenario: Enrichment fails for one URL

- **WHEN** the pipeline hits an API error or an unresolvable URL on
  a single row
- **THEN** the pipeline logs the failing row, skips it, and
  continues processing other rows rather than aborting the run

### Requirement: Dedup against already-processed rows

The pipeline SHALL skip rows whose `processed_at` is set and whose
`url` resolves to the same drama slug already present in
`data/dramas.json`. New enrichments SHALL stamp `processed_at` and
`slug` on the source row so subsequent runs skip them.

#### Scenario: Re-run with no new rows

- **WHEN** the pipeline runs and every sheet row has a
  `processed_at` and a slug present in `data/dramas.json`
- **THEN** the pipeline writes no changes and emits a no-op signal
  to its workflow

#### Scenario: Mixed new + existing

- **WHEN** some rows are already processed and others are new
- **THEN** the pipeline processes only the new rows and leaves
  existing entries in `data/dramas.json` untouched

### Requirement: Removal of watched dramas

The pipeline SHALL remove from `data/dramas.json` any drama whose
sheet row has `state` equal to `watched`. The removal SHALL happen
on the next pipeline run after the state is flipped, whether the
flip came from the UI or a direct sheet edit.

#### Scenario: Flip then run

- **WHEN** a drama's sheet row is set to `state: "watched"` and the
  pipeline later runs
- **THEN** that drama is absent from the committed `data/dramas.json`
  on that run

#### Scenario: Flip reversal before run

- **WHEN** a drama is flipped to `watched` and then back to
  `watching` before the next pipeline run
- **THEN** the drama remains in `data/dramas.json` after that run

### Requirement: Daily GitHub Action

The pipeline SHALL be invoked by a GitHub Actions workflow on a
once-per-day cron schedule and SHALL also be invokable manually via
`workflow_dispatch`. The workflow SHALL commit changes to
`data/dramas.json` only when the content differs from what is
currently committed.

#### Scenario: Cron run

- **WHEN** the scheduled cron fires
- **THEN** the pipeline runs end-to-end, and if `data/dramas.json`
  changed it is committed and pushed to `main`, triggering a deploy

#### Scenario: No changes

- **WHEN** a run produces a byte-identical `data/dramas.json`
- **THEN** no commit is created and no deploy fires

### Requirement: Apps Script write-back endpoint

The system SHALL expose an Apps Script web app, bound to the sheet,
that mirrors `~/Documents/chinese/scripts/apps-script/Code.gs`'s
pattern: public GET reads, password-gated POST writes. The password
SHALL be stored server-side as a SHA-256 hash in Apps Script
properties. Writes SHALL be rate-limited by a short lockout on
repeated password failures.

#### Scenario: Read action

- **WHEN** the site issues `GET <url>?action=watchlist`
- **THEN** the endpoint returns the sheet's content as a JSON
  envelope `{ok: true, data: ...}` without requiring a password

#### Scenario: Unauthorized write

- **WHEN** the site issues a POST with no password or a wrong
  password
- **THEN** the endpoint returns `{ok: false, error: "unauthorized"}`
  and the write is not applied

#### Scenario: Repeated failures

- **WHEN** the endpoint receives several consecutive bad-password
  POSTs within a short window
- **THEN** it responds with `{ok: false, error: "locked out"}` for
  a cool-down window before accepting another password attempt

### Requirement: UI writes limited to state flips

The UI SHALL write back to the sheet only the following fields on
POST:

- episode `state` flips
- drama `state` flips
- per-episode state and resume updates, serialized into the
  `episodes_json` column
- per-drama `subtitle_offset` in seconds

Adding, editing, or deleting rows from the UI is explicitly not
supported in v1.

#### Scenario: Mark watched

- **WHEN** the owner marks an episode watched
- **THEN** the UI POSTs that episode's new state and (if the drama
  is now fully watched) the drama's new state

#### Scenario: Seek during playback

- **WHEN** the player's current time advances during normal playback
- **THEN** the UI persists `resumeSeconds` to the sheet at most once
  per a throttled interval to avoid write amplification

#### Scenario: Add-link attempt

- **WHEN** the UI attempts to add a new YouTube URL
- **THEN** no such code path exists; adding a link happens only in
  the sheet directly

### Requirement: Password caching

The UI SHALL prompt for the write password once per device, cache
it in `localStorage`, and auto-retry failed writes once if the
server rejects the cached password (after re-prompting). The raw
password SHALL NEVER leave the owner's browser except in the POST
body to the Apps Script endpoint over HTTPS.

#### Scenario: First write on a device

- **WHEN** the owner takes any write action and no cached password
  is present
- **THEN** the UI prompts for the password, caches it on success,
  and proceeds with the write

#### Scenario: Server-side password rotation

- **WHEN** the owner rotates the password server-side and the UI's
  cached password becomes invalid
- **THEN** the next write receives an unauthorized response; the UI
  re-prompts and retries once with the new password
