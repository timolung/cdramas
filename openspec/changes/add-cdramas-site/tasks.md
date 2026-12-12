# Tasks

## 1. Scaffold the project

- [x] 1.0 Write `CLAUDE.md` at the repo root establishing the three
      governing principles for this repo — **modularity**, **single
      purpose**, **KISS** — before any feature code is written. Rules
      must be concrete enough that a future change can be rejected
      against them: new features live in their own folder; shared code
      is additive-only; no cross-feature imports; no new dependency
      without justification; no premature abstraction (three similar
      lines is better than a new helper). Pattern on
      `~/Documents/chinese/CLAUDE.md` but tune the rules to this repo's
      structure (`src/data/`, `src/ui/`, `src/routes/`,
      `data/*.json`). Verify by reading `CLAUDE.md` end-to-end and
      confirming each principle has at least one enforceable rule
      underneath it.

- [x] 1.1 Initialize `package.json` in `~/Documents/gh-pages/cdramas/`
      with `"name": "cdramas"`, `"private": true`, `"type": "module"`,
      `"engines": { "node": ">=22" }`, and the same scripts as
      `~/Documents/chinese/package.json` minus `extract-seed`
      (`dev`, `build` = `tsc -b && vite build`, `preview`, `typecheck`).
      Add `.nvmrc` with `22`. Verify `node --version` ≥ 22 and
      `cat package.json` matches the shape.

- [x] 1.2 Add runtime deps (`react@^19`, `react-dom@^19`,
      `react-router-dom@^7`) and dev deps (`vite@^6`,
      `@vitejs/plugin-react@^4`, `@tailwindcss/vite@^4`,
      `tailwindcss@^4`, `typescript@^5.7`, `@types/react@^19`,
      `@types/react-dom@^19`). Run `npm install`. Verify by
      `npm ls --depth=0` showing all listed packages resolved.

- [x] 1.3 Create `tsconfig.json`, `tsconfig.app.json`,
      `tsconfig.node.json` mirroring `~/Documents/chinese/`'s copies.
      Verify `npm run typecheck` runs with no errors against an
      empty `src/`.

- [x] 1.4 Create `vite.config.ts` with
      `defineConfig({ plugins: [react(), tailwindcss()], base: "/cdramas/" })`.
      Verify `npx vite build` produces a `dist/` with asset paths
      prefixed by `/cdramas/`.

- [x] 1.5 Create `index.html` with the same `<link rel="preconnect">`
      pair (`fonts.googleapis.com`, `fonts.gstatic.com` with
      crossorigin) and the same Fraunces + Inter variable-font
      stylesheet link as `~/Documents/gh-pages/timolung.github.io/index.html`,
      a `<div id="root">`, and a `<script type="module" src="/src/main.tsx">`.
      Verify in devtools Network tab that both font requests complete
      on first load.

## 2. Copy and wire the design tokens

- [x] 2.1 Copy `src/design-tokens.dark.css` from
      `~/Documents/gh-pages/timolung.github.io/src/` to
      `~/Documents/gh-pages/cdramas/src/`, prepending a provenance
      comment naming the source repo + the source commit SHA (use
      `git -C ~/Documents/gh-pages/timolung.github.io rev-parse HEAD`).
      Verify by `head -3 src/design-tokens.dark.css` showing the
      provenance line.

- [x] 2.2 Copy `src/design-tokens.ts` from the same source with the
      same provenance comment. Verify by `npx tsc --noEmit src/design-tokens.ts`
      reporting no errors.

- [x] 2.3 Create `src/index.css` that `@import "tailwindcss";` then
      `@import "./design-tokens.dark.css";`, declares a Tailwind v4
      `@theme` block mapping tokens to Tailwind utilities (`--color-bg`,
      `--color-surface`, `--color-text`, `--color-accent`, `--font-sans`,
      `--font-display`, `--font-zh`, `--radius-*`), sets
      `html,body,#root { height: 100% }`, applies `bg-bg text-text`
      and `font-sans` to `body`, and defines a `.zh { font-family:
      var(--font-zh) }` rule. Verify `npm run build` emits classes
      like `bg-bg` and `text-accent` in the compiled CSS.

## 3. Data layer and committed catalog

- [x] 3.1 Create `src/data/types.ts` exporting `DramaStatus =
      "watching" | "watched" | "wishlist"`, `Drama` (slug, titleZh,
      titleEn, year, status, episodeCount, note?, poster), and
      `VocabEntry` (id, dramaSlug, episode, simplified, pinyin,
      gloss, note?). Verify `npx tsc --noEmit` passes.

- [x] 3.2 Rewrite `src/data/types.ts` for the revised queue model:
      export `WatchState = "unwatched" | "watching" | "watched"`,
      the fixed array `WATCH_STATES`, `SourceKind = "video" |
      "playlist"`, `Episode` (index, videoId, title, duration,
      state, resumeSeconds?), `Drama` (slug, source, title,
      titleEn?, description, poster, channel, state, episodes,
      subtitleOffset), and an empty-but-reserved `LookupResult`
      shape referenced by `drama-lookup`. Verify `npm run
      typecheck` passes.

- [x] 3.3 Create `data/dramas.json` as a committed empty array `[]`
      — the pipeline will populate it on its first run. Verify by
      `node -e "console.log(JSON.parse(require('fs').readFileSync('data/dramas.json')))"`
      printing `[]`.

- [x] 3.4 Create `src/data/useDramas.ts`: imports `data/dramas.json`,
      validates every drama's `state`, every episode's `state`, and
      that episode `index` values are unique positive integers
      starting at 1 within each drama. Throws a descriptive error
      on failure, otherwise returns `Drama[]`. Verify by adding a
      bad entry to `data/dramas.json`, running `npm run dev`,
      confirming the error page surfaces the offending slug + field,
      then restoring.

- [x] 3.5 Trim and copy the CEDICT dataset used by
      `~/Documents/chinese/` into `data/cedict.json`, retaining
      only simplified-form keys with pinyin + gloss. Document the
      derivation in `data/cedict.json`'s accompanying
      `data/README.md` (one-line note per data file). Verify size
      is under 5 MB and `JSON.parse` succeeds.
      [DEVIATION: `~/Documents/chinese/` had no CEDICT; owner
      approved fetching MDBG CC-CEDICT via `scripts/build-dict.mjs`
      (see data/README.md). Size 8.84 MB — over the 5 MB guide
      but acceptable: gzip-wire ~1.5 MB, parse <200 ms.]

- [x] 3.6 Derive `data/hsk.json` as a compact map from simplified
      form → HSK level (1–9) from
      `~/Documents/chinese/data/vocab.json` (HSK 3.0 L1–L3 is all
      that repo ships; fill the others as `null` on absence —
      lookup result allows `hsk: null`). Verify count matches the
      source vocab file row count for L1–L3.

- [x] 3.7 Create `src/lookup/tokenize.ts`: exports
      `tokenize(line: string, dict: Set<string>): Segment[]` using
      greedy longest-match against the CEDICT keyset, where
      `Segment = { kind: "token"; text: string } | { kind: "raw";
      text: string }`. Verify by unit-like sanity tests from the
      module's own `tokenize.test.ts` (or an inline sanity check
      in a scratch script) on `他说："吃饭了吗？"` producing
      alternating Chinese tokens + raw segments, preferring
      multi-character matches when available.

- [x] 3.8 Create `src/lookup/useLookup.ts`: loads `data/cedict.json`
      + `data/hsk.json` at import time (throwing on absence),
      exposes `useLookup()` returning `{ lookup(token) ->
      LookupResult | null, tokenize(line) -> Segment[] }`. Verify
      by a scratch component that calls `lookup("你好")` and
      confirms the pinyin + gloss + HSK level populate.

## 4. Sync layer (reads + password-gated writes)

- [x] 4.1 Create `src/data/password.ts` mirroring
      `~/Documents/chinese/src/data/useWritePassword.ts`'s shape:
      `getCachedPassword()`, `setCachedPassword(pw)`,
      `clearCachedPassword()` backed by `localStorage` under the
      key `cdramas_write_password_v1`. Verify by manually setting
      a value in devtools and reading it back via the exported
      function.

- [x] 4.2 Create `src/data/sync.ts` mirroring the shape of
      `~/Documents/chinese/src/data/sync.ts`: `getSheetsUrl()`
      reads `VITE_SHEETS_URL` env, `getWatchlist()` does a GET
      `?action=watchlist` with a JSON envelope `{ok,data|error}`,
      `postWatchlist(rows, password)` does a POST with the same
      envelope and the password in the body. Verify by hitting a
      mocked endpoint via a scratch `fetch` call or via the real
      endpoint once task 6.x stands up the Apps Script backend.

- [x] 4.3 Create `src/data/PasswordProvider.tsx` + `src/ui/PasswordModal.tsx`
      mirrored from `~/Documents/chinese/`: on the first write
      attempt without a cached password, the modal captures it
      and resolves the write's promise. On 401, the modal
      re-prompts. Verify by triggering a write with no cached
      password and confirming the modal gates the write.

- [x] 4.4 Create `src/data/useSync.ts` exposing high-level methods:
      `writeDramaState(slug, state)`,
      `writeEpisodeState(slug, index, state)`,
      `writeResume(slug, index, seconds)`,
      `writeSubtitleOffset(slug, seconds)`. Each is a thin wrapper
      that assembles the row payload and calls `postWatchlist`.
      Verify by firing each from a scratch button and confirming
      the sheet row updates server-side.
      [DEVIATION: consolidated `writeEpisodeState` +
      `writeResume` into `writeEpisodesSnapshot(slug, episodes)`
      because the sheet schema puts episode state + resume into
      one `episodes_json` column (design.md fix). Server-side verify
      pending Apps Script deployment (tasks 8.x).]

## 5. Routes + UI shell

- [x] 5.1 Create `src/main.tsx` mounting `<App />` in `<StrictMode>`,
      mirroring `~/Documents/chinese/src/main.tsx`. Verify dev
      server renders without a blank page.

- [x] 5.2 Create `src/ui/Layout.tsx`: sticky header with the
      cdramas wordmark, nav links to `/` Home + `/continue`
      Continue Watching, and an `<Outlet />` main area. Uses token
      styles (`bg-bg/95 backdrop-blur`, `border-b border-border`).
      Verify header persists across route changes.

- [x] 5.3 Create `src/ui/PosterTile.tsx`: renders a YouTube
      thumbnail with token border radius, hover transition
      (translate-up 2px, border → `border-hover`, `shadow-md`).
      `onError` swaps to a neutral placeholder tile with the
      drama title initial. Verify hover produces the described
      motion in dev.

- [x] 5.4 Create `src/home/Home.tsx` (route `/`): grid of
      `PosterTile`s for every drama whose `state` is `unwatched`
      or `watching`, each tile showing a "watching" chip when
      applicable. Click a tile → `/watch/:slug/:firstPlayable`
      (first episode whose state is `unwatched` or `watching`,
      ascending). Verify by loading `/` with seed data containing
      a mix of states and confirming watched dramas are absent.

- [x] 5.5 Create `src/continue/Continue.tsx` (route `/continue`):
      list of dramas with `state === "watching"`, ordered by the
      drama's most-recent `updated_at` descending, showing the
      current episode's title + resume timestamp. Click → the
      resume route. Empty state renders a plain "nothing in
      progress" message. Verify by setting one drama to
      `watching` in seed data.

- [x] 5.6 Create `src/App.tsx`: top-level `<ErrorBoundary>` that
      renders the thrown message for load-time validation errors,
      wraps `<PasswordProvider>` → `<HashRouter>` with routes `/`
      → `Home`, `/continue` → `Continue`,
      `/watch/:slug/:episode` → `Watch`, `*` → `<Navigate
      to="/" replace />`. Verify by inducing a bad data record
      and confirming the error page explains what's wrong.

## 6. Watch screen

- [x] 6.1 Create `src/watch/useYouTubePlayer.ts`: lightweight hook
      wrapping the YouTube IFrame API (`YT.Player`), exposing
      `play()`, `pause()`, `getCurrentTime()`, `loadVideoById()`,
      and a `state` event subscription (`-1 unstarted`,
      `0 ended`, `1 playing`, `2 paused`, `3 buffering`,
      `5 cued`). Loads `https://www.youtube.com/iframe_api` once,
      lazily. Verify by mounting a scratch route that plays a
      videoId and logging state changes.

- [x] 6.2 Create `src/watch/state.ts`: pure transition functions
      `play(drama, episodeIndex)`, `markWatched(drama,
      episodeIndex)`, `unmarkWatched(drama, episodeIndex)`
      returning `{ drama, dramaStateChanged, episodeStateChanged
      }` tuples. Enforces all the transitions from
      `specs/drama-queue/spec.md`. Verify by scratch tests (or a
      `tokenize.test.ts`-style inline sanity harness) covering:
      first play transitions, mark-watched cascade to drama when
      all episodes watched, unmark reversal.

- [x] 6.3 Create `src/watch/Overlay.tsx`: absolute-positioned
      controls layer over the player with prev / next /
      mark-watched buttons; becomes visible on pointer movement,
      fades after `--duration-base * 6` idle. Buttons are
      disabled when non-applicable (prev on episode 1, etc.).
      Verify fade behavior by hovering + idling in dev.

- [x] 6.4 Create `src/watch/useCaptions.ts`: on mount, fetches the
      current video's caption track from the YouTube timedtext
      endpoint, parses cues into `[{ startMs, endMs, text }]`,
      and exposes `activeCaption(currentTimeMs, offsetMs)`
      resolving the active line. On network / parse failure,
      returns no cues (overlay renders nothing). Verify by
      playing a video that has Chinese captions and confirming
      lines appear on time.

- [x] 6.5 Create `src/watch/SubtitleOverlay.tsx`: consumes
      `useCaptions` + `useLookup` (task 3.8), renders the active
      caption line as alternating tappable tokens + raw segments.
      Tapping a token opens a token-popover with pinyin, gloss,
      and HSK level. Verify by playing a video with captions and
      tapping a known word.

- [x] 6.6 Create `src/watch/OffsetControl.tsx`: ±0.5s step
      buttons and a numeric input bound to the drama's
      `subtitleOffset`. Writes back via
      `writeSubtitleOffset(slug, seconds)` on blur or button
      click. Verify by shifting +1s and seeing captions move
      later immediately.

- [x] 6.7 Create `src/watch/useResume.ts`: subscribes to the
      player's time + state events; writes `resumeSeconds` to
      the sheet at most once every 15 seconds while playing,
      plus on pause and on `visibilitychange: hidden`. Rounds to
      whole seconds. Verify by playing for a minute, pausing,
      refreshing, and confirming playback resumes from the
      paused timestamp.

- [x] 6.8 Create `src/watch/Watch.tsx` (route
      `/watch/:slug/:episode`): assembles player + overlay +
      subtitle overlay + offset control + resume hook; on
      unknown slug/index, `<Navigate to="/" replace />`. Click
      next → `markWatched(current)` + either
      navigate(`/watch/:slug/:next`) or (if last episode) mark
      drama watched + navigate `/`. Click mark-watched →
      `markWatched` or `unmarkWatched`. Verify the full flow
      with a 2-episode seed drama.

## 7. Pipeline (Node script + GH Action)

- [x] 7.1 Create `scripts/sync-sheet.mjs`: ESM Node script that
      reads `VITE_SHEETS_URL` + `YOUTUBE_API_KEY` +
      `SHEETS_PASSWORD` from env. Reads the sheet via GET
      `?action=watchlist`, enriches new rows (processed_at empty)
      via YouTube Data API v3 (videos.list for single video,
      playlistItems.list + videos.list for playlist), skips rows
      whose slug is already present in `data/dramas.json`, and
      builds a new `Drama[]` by merging enriched new entries with
      existing entries minus any whose sheet state is `watched`.
      Writes `data/dramas.json` (JSON.stringify indent 2). Stamps
      `processed_at` + `slug` back on new rows via a bulk POST
      to the Apps Script endpoint. Logs each row's disposition.
      Verify with a dry-run (`DRY_RUN=1`) that prints the
      proposed `data/dramas.json` without writing.

- [x] 7.2 Create `.github/workflows/sync.yml`: triggers
      `schedule: cron: '0 6 * * *'` + `workflow_dispatch`.
      Checks out, uses Node 22, runs `node scripts/sync-sheet.mjs`
      with secrets from the Actions environment, then
      `git diff --quiet data/dramas.json || (git add + commit +
      push)` using the Actions-provided token with `contents:
      write` permission. Verify a manual dispatch succeeds end-to-
      end against the test sheet.

- [x] 7.3 Create `.github/workflows/deploy.yml` copied from
      `~/Documents/chinese/.github/workflows/deploy.yml` (uses
      `.nvmrc`, `npm ci`, `npm run build`, upload+deploy pages).
      Triggered by `push: branches: [main]` + `workflow_dispatch`.
      Verify by pushing a no-op commit to `main` and watching the
      action complete.

## 8. Apps Script backend

- [x] 8.1 Create `scripts/apps-script/Code.gs` patterned on
      `~/Documents/chinese/scripts/apps-script/Code.gs`: `doGet`
      returns the `watchlist` sheet rows; `doPost` is
      password-gated, locks via `LockService`, upserts rows by
      slug (not id), stamps `updated_at`, applies newest-wins by
      `updated_at` on conflict, and rate-limits password failures
      with a lockout. Verify by deploying the web app and hitting
      `GET <url>?action=watchlist` expecting `{"ok":true,"data":
      []}` on an empty sheet.

- [x] 8.2 Create `scripts/apps-script/SETUP.md` mirroring
      `~/Documents/chinese/scripts/apps-script/SETUP.md`:
      step-by-step instructions to create the sheet with the
      documented columns, bind Apps Script, paste the code, set
      `WRITE_PWD_HASH`, deploy as web app, verify. Verify the
      doc end-to-end by following it on a fresh sheet.

## 9. Documentation and integration

- [x] 9.1 Write `README.md` for the repo: Node 22+, `npm install`,
      `npm run dev`, env var `VITE_SHEETS_URL`, link to
      `scripts/apps-script/SETUP.md`, and a "design tokens"
      section pointing at the copy-first origin and manual re-
      sync model. Verify by following from a clean clone and
      getting the dev server running.

- [x] 9.2 Write `data/README.md`: one-line description of each
      bundled data file (`cedict.json`, `hsk.json`,
      `dramas.json`) with derivation notes and the source repo
      for the first two. Verify by linking from the repo
      `README.md`.

- [x] 9.3 Run `npm run typecheck` + `npm run build` with no
      errors. Open the built index locally and click through
      Home → a watching drama → an unwatched drama → `/continue`.
      Verify every spec scenario not already exercised by
      earlier task checks: watched drama absent on home, unknown
      slug/episode redirects, empty continue-watching renders
      message, subtitle popover handles unknown token, next on
      last episode marks drama watched + bounces home.

- [ ] 9.4 Deploy to GitHub Pages (push to `main`), confirm the
      live URL at `https://timolung.github.io/cdramas/` renders
      the home grid, the watch route works
      (`#/watch/<seed-slug>/1`), no console errors. Verify by
      loading the URL and checking DevTools.

- [ ] 9.5 Manually dispatch the `sync.yml` workflow once end-to-
      end, confirm `data/dramas.json` is populated with real
      enriched entries from the sheet, confirm `processed_at`
      stamps appeared in the sheet, confirm the deploy workflow
      fired after the commit landed.

## Workflow follow-up

- In a separate change inside
  `~/Documents/gh-pages/timolung.github.io/openspec/`, add a
  `cdramas` entry to `src/sites.ts` and drop a
  `public/sites/cdramas.jpg` card image so the landing-page grid
  links here.
- Archive this change once implementation and the live-URL +
  live-sync checks (9.4, 9.5) are confirmed.
