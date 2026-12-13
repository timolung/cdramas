# Proposal

## Why

The owner watches Chinese dramas on YouTube as comprehensible input,
wants (a) a single place to see what's unwatched and currently
watching, (b) a frictionless "watch next" flow across devices, and
(c) click-a-word definitions on top of the subtitles so unknown
words don't break immersion. A hand-curated static catalog (the
prior draft of this spec) solved (a) partially but forced the owner
to transcribe everything by hand, which they will not actually do.
The real workflow is: paste YouTube links into a Google Sheet,
watch, click a button when done. That means the site is driven by
that sheet, enriched automatically, and writes a minimal amount of
state back. Everything else is UI on top.

## What Changes

- Scaffold `~/Documents/gh-pages/cdramas/` on the family stack
  (Vite 6 + React 19 + TypeScript + Tailwind v4 + `react-router-dom`
  HashRouter). Deploy to GitHub Pages at
  `https://timolung.github.io/cdramas/`.
- Adopt the Lung Family design tokens (dark variant) via copy-first
  distribution — the [[design-tokens]] capability owned by
  `timolung.github.io`.
- Introduce a **watch queue** as the content model: a drama is a
  YouTube resource (single video or playlist), with episodes derived
  from playlist items (or one episode = the single video). Drama-
  level and episode-level state: `unwatched` / `watching` /
  `watched`. Watched dramas are removed from the catalog by the
  next daily GH Action run.
- Introduce a **Google Sheet as source of truth** for the watchlist.
  Owner pastes YouTube links there; app-side writes (watched flips,
  resume position, subtitle offset) flow back via a password-gated
  Apps Script endpoint — mirroring the pattern used by
  `~/Documents/chinese/`'s sync layer.
- Introduce a **daily GitHub Action** that: reads the Sheet, enriches
  new links via YouTube Data API v3 (title, description, thumbnail,
  duration, channel, playlist expansion), dedups against entries
  already processed, removes entries marked watched, and commits the
  resulting `data/dramas.json` back to the repo.
- Introduce a **watch screen** with an embedded YouTube player, a
  hover-revealed overlay (prev / next / mark-watched), per-episode
  resume position (written back to the Sheet), and an interactive
  subtitle layer rendered on top of the player (because native YT
  captions are not tappable) with a ±seconds offset control.
- Introduce **click-to-define**: subtitle tokens are tappable; the
  popover shows pinyin + simplified from CEDICT plus an HSK level
  annotation. No flashcards, no SRS, no starring, no known/unknown
  tracking — strictly reference lookup.
- Routes: `/` home (unwatched + watching grid), `/continue` continue-
  watching, `/watch/:slug/:episode` watch screen.

**Out of scope for v1** (deferred):

- Adding new YouTube links from the UI (owner edits the sheet).
- Any export of vocab to `chinese/`'s SRS deck.
- Mobile-native shell / PWA install / offline-first.
- Multi-user support (private-by-practice, public URL, no auth on
  reads).
- Browse-by-status / wishlist / search routes.
- Rating / review system.
- Downloading subtitles the owner has edited locally (we use YT's
  caption tracks as-is; the only authored input is the ±seconds
  offset).

## Capabilities

### New Capabilities

- `drama-queue`: Owns the watch-queue content model (drama + episode
  shape derived from YouTube, watch-state state machine
  `unwatched`/`watching`/`watched`, home + continue-watching
  surfaces, removal-on-watched contract).
- `drama-sheet-sync`: Owns the pipeline (Google Sheet as source of
  truth, YouTube Data API enrichment, daily GitHub Action, dedup +
  removal rules, Apps Script write-back endpoint with password
  gate).
- `drama-watch`: Owns the watch surface (embedded YouTube player,
  hover-revealed overlay controls, prev / next / mark-watched,
  subtitle overlay, ±seconds subtitle offset, resume position
  tracking per episode).
- `drama-lookup`: Owns click-to-define lookup (CEDICT + HSK level
  data, lookup contract reusable by `drama-watch`'s subtitle overlay
  or any future feature that needs the same resolver).

### Modified Capabilities

<!-- None. No existing specs in this project. The `design-tokens`
capability is owned by `timolung.github.io` and consumed here via
copy-first distribution; no delta required in this repo. -->

## Impact

- **Code (this repo)**:
  - Full Vite + React + TS + Tailwind v4 scaffold (already in
    place from the prior task 1.x / 2.x work).
  - `src/App.tsx` with HashRouter + routes `/`, `/continue`,
    `/watch/:slug/:episode`, `*` → `/`.
  - `src/ui/Layout.tsx` — sticky header with nav (Home, Continue).
  - `src/data/types.ts` — rewritten for the new model (Drama,
    Episode, WatchState, resume position, subtitle offset).
  - `src/data/useDramas.ts` — loads `data/dramas.json` committed by
    the Action; validates referential integrity and enum values at
    import time.
  - `src/data/useSync.ts`, `src/data/sync.ts` — patterned on
    `~/Documents/chinese/src/data/sync.ts`. Public reads, password-
    gated writes, localStorage password cache.
  - `src/data/useLookup.ts` — merges `data/cedict.json` +
    `data/hsk.json` into a tap-ready lookup hook.
  - `src/watch/` — watch screen + overlay + subtitle layer, kept
    isolated as a feature folder (per CLAUDE.md modularity rule).
  - `src/home/`, `src/continue/` — thin route folders; each a route
    component + any route-specific presentation.
  - `src/ui/` — shared primitives (poster tile, overlay button,
    password modal copied in spirit from `chinese`).
  - `scripts/sync-sheet.mjs` — Node script run by the daily GH Action
    that reads the Sheet, enriches via YouTube Data API, prunes
    watched, commits `data/dramas.json`. Secrets from env.
  - `scripts/apps-script/Code.gs` + `scripts/apps-script/SETUP.md`
    — Apps Script backend and one-time setup doc, mirroring
    `~/Documents/chinese/scripts/apps-script/`.
  - `.github/workflows/sync.yml` — daily cron, runs
    `scripts/sync-sheet.mjs`, commits + pushes if the JSON changed.
  - `.github/workflows/deploy.yml` — standard GH Pages deploy (fires
    on push to main; sync workflow's commits trigger it).
  - `data/dramas.json` — pipeline output. Initially `[]`; populated
    on first GH Action run.
  - `data/cedict.json` — bundled dictionary (trimmed; same source
    used by `chinese/`).
  - `data/hsk.json` — HSK level annotations (trimmed from
    `~/Documents/chinese/data/vocab.json`).

- **Dependencies**:
  - Runtime: `react`, `react-dom`, `react-router-dom` (already in
    place).
  - Add: `react-youtube` (or the vanilla YT iframe API wrapper) for
    programmatic play / timestamp control. Evaluate during
    implementation; prefer the vanilla iframe API if the glue is
    short.
  - Dev/scripts: `googleapis` (YouTube Data API) in the sync script.
    Opt for lean HTTP (no SDK) if quota is predictable and the API
    surface is small — decide during implementation.

- **External services**:
  - Google Sheet (private, owner-owned) — the watchlist.
  - Apps Script web app bound to the Sheet (public URL; writes
    gated by SHA-256 password).
  - YouTube Data API v3 (free quota tier).

- **Secrets**:
  - `YOUTUBE_API_KEY` — GH Actions secret.
  - `SHEETS_URL` — GH Actions secret; also owner's local `.env.local`.
  - `SHEETS_PASSWORD` — GH Actions secret (read if the sync script
    ever needs to write; for v1 it only reads the public endpoint
    without password).
  - None committed.

- **Other repos** (not changed here):
  - `timolung.github.io`: follow-up change (its own openspec root)
    adds the cdramas card to `src/sites.ts`.
  - `chinese`: untouched.

- **Breaking changes**: none — new repo, no existing users.

- **Prerequisite status**: Scaffold + tokens tasks (1.0–3.1 in the
  previous task list) already landed on disk. The already-done
  work is still aligned with this revision.
