# Design

## Context

See `proposal.md` for motivation. Relevant constraints shaping the
approach:

- The sibling `~/Documents/chinese/` repo already uses this exact
  pattern of sheet + Apps Script + password-gated writes for its
  SRS progress. Its `src/data/sync.ts` and `scripts/apps-script/`
  are the reference implementations we mirror.
- The Lung Family `design-tokens` capability (dark variant) is
  already copied into `src/design-tokens.dark.css` +
  `src/design-tokens.ts` with provenance.
- The repo is governed by `CLAUDE.md`: modularity, single purpose,
  KISS. The scope expansion in this revision is exactly the case
  those principles are meant to constrain — every new surface
  (sync, watch, lookup, GH Action) is its own module and its own
  folder.
- Zero recurring cost. YouTube Data API free quota (10,000 units/
  day) is more than enough for a once-per-day cron over a small
  personal watchlist; playlistItems + videos list calls cost
  1 unit each. Apps Script is free. GH Actions free tier covers a
  daily cron easily.
- Private-by-practice: the Sheet is private; the Apps Script URL is
  public but writes are password-gated; the site is public URL but
  nobody is told it exists.

## Goals / Non-Goals

**Goals:**

- One editing loop: paste a YouTube link into the sheet; the next
  day it shows up in the UI. Click "next" or "watched" to clear it.
- Watch friction = zero: no auth, no manual data entry, no
  subtitle download, no dictionary install.
- State lives in two places only — the sheet (source of truth) and
  `data/dramas.json` (build-time cache). No IndexedDB, no runtime
  database.
- Visual + architectural coherence with `~/Documents/chinese/`: same
  sync pattern, same tokens, same mental model.
- Every new capability lives in its own folder under `src/` so
  features can be added or removed without touching siblings.

**Non-Goals:**

- Adding new links from the UI.
- Any flashcard / SRS / spaced-review UI. `drama-lookup` is pure
  reference.
- Multi-user support.
- Offline / PWA.
- Mobile-native shell.
- Writing arbitrary fields back to the sheet. Only the four fields
  listed in `drama-sheet-sync` are writable from the UI.

## Decisions

### 1. Sheet schema + drama id derivation

**Decision:** The sheet has a single `watchlist` tab with these
columns (header row 1):

| col | header | notes |
|---|---|---|
| A | `url` | YouTube URL (video or playlist); owner input |
| B | `state` | `unwatched` / `watching` / `watched`; defaults blank → treated as `unwatched` |
| C | `slug` | pipeline-stamped; derived from videoId or playlistId |
| D | `processed_at` | pipeline-stamped ISO timestamp |
| E | `subtitle_offset` | number (seconds); default 0 |
| F | `episodes_json` | compact JSON `{<episodeIndex>: {state, resume?}}`; each episode carries its own `WatchState` and an optional resume timestamp in seconds |
| G | `updated_at` | updated by Apps Script on every write |

Slug derivation: for a single video, `v-<videoId>`. For a playlist,
`pl-<playlistId>`. Stable, idempotent, and visually distinguishes
the two source kinds in the sheet.

Episode state lives entirely in `episodes_json`, not in its own
column: per-episode `WatchState` + optional `resumeSeconds` encoded
as `{"1": {"state": "watching", "resume": 342}, "2": {"state":
"watched"}}`. Missing keys default to `unwatched` with no resume.

**Why:** Mirrors `chinese`'s `progress` sheet idea (id-keyed rows,
updated_at for newest-wins) but adds the fields unique to this
site. Keeping everything in one tab beats splitting dramas and
episodes — episode-level state lives in `resume_json` + inferred
from drama `state` + the pipeline's enumeration order.

**Alternative considered:** separate `dramas` and `episodes` tabs.
Rejected — the UI already serializes episode state into
`resume_json` (sparse) and the drama-level `state` is enough to
drive dedup and removal. One tab is simpler for the owner to edit.

### 2. State machine lives in TypeScript, not in the sheet

**Decision:** The three states (`unwatched`/`watching`/`watched`)
are tracked at both drama level (the sheet's `state` column) and
episode level (inferred from `resume_json` plus the drama-level
state). The TypeScript state machine (`src/watch/state.ts`) is the
only module that enforces transitions; UI components call named
transition functions (`play(episode)`, `markWatched(episode)`,
`unmarkWatched(episode)`), never mutate state directly.

**Why:** Single-purpose rule — state transitions are their own
module, not scattered across routes. Testable in isolation with
plain function unit tests (deferred to a follow-up; v1 is personal
software).

**Alternative considered:** encode transitions as redux-y reducers
or Zustand slices. Rejected for v1 — a tiny `useReducer` + a bare
transition module is less rope.

### 3. Resume-position write is throttled

**Decision:** During playback, the UI emits `resumeSeconds` writes
at most once every 15 seconds while playing, plus once on pause,
once on `visibilitychange: hidden`, and once on route change.
Writes are coalesced — a drama's latest resume for each episode is
the only one sent.

**Why:** A naive "write every second" pattern explodes Apps Script
writes and hits the LockService serialization badly. 15s is well
below the "I had to close the tab and come back" use case and
cheap for the sheet.

### 4. Pipeline is a plain Node script, not a TypeScript module

**Decision:** `scripts/sync-sheet.mjs` is an ESM Node script using
`fetch` directly against the YouTube Data API v3 REST surface (no
SDK) and against the Apps Script public GET URL for the sheet
read. No `.ts`; no bundler step. GH Actions runs it under Node 22.

**Why:** Matches `~/Documents/chinese/scripts/`'s own `.mjs`
convention; keeps the pipeline free of the app's TS/JSX
infrastructure (single-purpose); avoids an SDK dependency the
sheet reader doesn't need. The script reads from the Apps Script
public endpoint — it does not need the password since it only
reads.

**Alternative considered:** `googleapis` SDK. Rejected — the API
surface we use is three endpoints, all simple GETs; raw `fetch`
is lighter.

### 5. Pipeline write path: commit to the repo, not the Apps Script

**Decision:** The pipeline writes `data/dramas.json` by committing
+ pushing to `main` via the Actions-provided `GITHUB_TOKEN`. It
does NOT write back to the sheet.

**Why:** The sheet is owner input; adding pipeline writes to it
risks fighting the owner over the `processed_at` and `slug`
columns on concurrent edits. Easier: pipeline stamps the sheet
*only* via a separate low-frequency write pass at the end of the
run, using the same Apps Script password endpoint. Wait — simpler
still: pipeline stamps `processed_at` + `slug` back to the sheet
once per processed row, via a POST to the Apps Script endpoint
with the password supplied as a GH Actions secret. That's a one-
shot bulk upsert per run.

**Why not have the Apps Script do everything:** Apps Script
quotas (6 min/run) are tighter than GH Actions (60 min default on
free tier), and YouTube API calls are easier to manage from Node.

### 6. YouTube player: use the vanilla iframe API

**Decision:** Embed the player via the YouTube IFrame Player API
directly (`<iframe>` + the `YT.Player` wrapper loaded from
`https://www.youtube.com/iframe_api`). Encapsulate behind a
`src/watch/useYouTubePlayer.ts` hook that exposes `play`, `pause`,
`getCurrentTime`, `loadVideoById`, and the state-change event.

**Why:** `react-youtube` and friends are thin wrappers around the
same API. Owning the hook is less rope and avoids a new dependency
that could churn. One file to read vs. a package to audit.

### 7. Subtitle acquisition: use the video's own caption track at render time

**Decision:** When the watch screen mounts, resolve the video's
default Chinese caption track via the YouTube public timedtext
endpoint (`https://www.youtube.com/api/timedtext?v=...&lang=zh-Hans`
or `zh-CN` or `zh`). Parse the XML / JSON3 response into an array
of `{ startMs, endMs, text }` cues at load time. The pipeline does
NOT prefetch captions.

**Why:** Captions change if YouTube updates them; caching in the
repo means stale captions. Fetching on watch-screen mount keeps
captions fresh and avoids a pipeline permission concern. Offline
is not a goal.

**Trade-off:** YouTube's timedtext endpoint is unofficial. If it
closes, fallback is to render no overlay (the spec allows this)
and push the owner toward YouTube's native captions. Not worth
preemptively designing around.

### 8. Subtitle tokenization: client-side longest-match against CEDICT

**Decision:** `drama-lookup` ships two artifacts:

- `data/cedict.json` — compact map keyed by simplified form,
  trimmed to entries with a pinyin + gloss. Imported eagerly.
- `data/hsk.json` — map from simplified form to HSK level, derived
  from `~/Documents/chinese/data/vocab.json`.

Tokenization is a greedy longest-match pass over a caption line
using the CEDICT keys as the vocabulary. Non-CEDICT characters
pass through as raw string segments.

**Why:** A nodejieba-grade segmenter is overkill for subtitle lines
(usually short, mostly composed of dictionary words). Longest-match
against the dictionary is deterministic, cheap, and good enough.

**Alternative considered:** Load `nodejieba` via a WASM wrapper.
Rejected — adds weight and v1 is personal software.

### 9. Three capabilities, three feature folders, one shared data layer

**Decision:** Feature folders under `src/`:

- `src/home/` — `/` route only
- `src/continue/` — `/continue` route only
- `src/watch/` — `/watch/:slug/:episode` + player + overlay +
  subtitle layer + state machine
- `src/lookup/` — tokenization + lookup (no routes of its own)

Shared code:

- `src/data/types.ts` — type definitions
- `src/data/useDramas.ts` — loads committed `data/dramas.json`,
  validates referential integrity + state enums at import time
- `src/data/sync.ts`, `src/data/useSync.ts` — mirror of
  `~/Documents/chinese/src/data/sync.ts` for password-gated writes
- `src/data/password.ts`, `src/data/PasswordProvider.tsx` — password
  cache + prompt modal, mirrored from `chinese`
- `src/ui/` — shared primitives (poster tile, overlay button,
  password modal, chip, etc.)

Enforces the CLAUDE.md rule: no cross-feature imports; features
depend on `src/data/*` and `src/ui/*` only.

### 10. Validation at load time; fail loudly

**Decision:** `useDramas` throws on import-time load if:

- any drama's `state` is outside the three values
- any episode's `state` is outside the three values
- any episode index is not a positive integer or is non-unique
  within its drama

A top-level `ErrorBoundary` renders a human-readable error page.

**Why:** Pipeline-generated data should never be malformed, but if
it is the failure mode should be "see what's wrong at a glance",
not "half the UI silently breaks."

### 11. Deployment: two workflows, no coupling

**Decision:**

- `.github/workflows/deploy.yml` — standard GH Pages build+deploy,
  mirrors `~/Documents/chinese/`. Triggered by push to `main`.
- `.github/workflows/sync.yml` — daily cron (06:00 UTC = 01:00 CST),
  runs `scripts/sync-sheet.mjs`, commits + pushes
  `data/dramas.json` iff changed. The push triggers the deploy
  workflow.

**Why:** Separate workflows = clear single-purpose. Sync can be
run manually (`workflow_dispatch`) without touching deploy logic.

## Risks / Trade-offs

- **[YouTube timedtext endpoint is unofficial and could break]** →
  Mitigation: the spec allows rendering no overlay if captions
  can't be resolved. If / when it breaks, revisit — likely by
  turning to the official Captions API (requires OAuth) or by
  shipping captions in `data/`.
- **[Sheet schema drift silently breaks the pipeline]** →
  Mitigation: pipeline fails loudly on missing/renamed columns
  per the `drama-sheet-sync` spec. Owner catches it on the next
  cron.
- **[Password caching in localStorage is a trust-the-device model]**
  → Mitigation: it's the owner's own device; acceptable. Same
  model as `chinese`.
- **[Pipeline commits introduce noisy history]** → Mitigation:
  skip commit when the output is byte-identical to the current
  committed file.
- **[Longest-match tokenization misses a word boundary]** →
  Mitigation: popover for the unmatched span still renders with
  "no definition found"; the owner falls back to Pleco or similar.
  Not a correctness bug; a feature gap.
- **[Resume throttle write amplification under scrubbing]** →
  Mitigation: debounce on top of the 15s throttle; on `seek`
  events reset the throttle timer without flushing.
- **[YouTube API quota exhaustion from a single playlist with
  hundreds of episodes]** → Mitigation: current personal scale
  doesn't come close. If it ever does, cache playlistItems
  responses in `data/` keyed by playlistId + last-updated etag.

## Migration Plan

- No data migration. Repo is new; no users.
- Prior task progress (1.0 CLAUDE.md through 3.1 types.ts) stays
  marked done. `src/data/types.ts` will be rewritten by a new task
  to match the revised model, with the prior task's completion
  preserved for audit.
- Rollback = revert the deploy commit; GH Pages redeploys previous
  artifact.

## Open Questions

- **Whether to annotate per-token traditional forms** — deferred.
  CEDICT carries traditional variants; the spec doesn't require
  them. Add later if the owner asks.
- **Whether to pre-fetch captions during the pipeline** —
  deferred. Keep the "fetch at mount" path for v1; revisit if the
  timedtext endpoint becomes unreliable.
- **Whether to ship a `scripts/apps-script/SETUP.md`-style doc from
  day one** — yes, as a task; low cost, high payoff for the owner
  reproducing the backend setup.
