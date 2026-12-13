# Proposal

## Why

Three bugs in the shipped v1 that block normal use. Each is a gap
between the implementation and the already-written spec, not a new
capability, so this change carries no spec deltas.

- **Write password keeps re-prompting.** The modal never remembers
  the password reliably — the owner retypes it on every write
  attempt. Breaks the `drama-sheet-sync` "Password caching" contract.
- **Overlay controls vanish after clicking play.** Prev / next /
  mark-watched disappear and never come back without a page reload.
  Breaks the `drama-watch` "Overlay appears" contract.
- **`b.getCurrentTime is not a function` crash on load.** The watch
  screen sometimes throws during the YouTube player's startup
  window, before `onReady` has fired. The generic ErrorBoundary then
  surfaces a misleading "fix your data file" message.
- **Auto-captions never load.** `useCaptions.ts` requests the
  manual-caption track only (no `kind=asr`). Videos whose only
  Chinese captions are YouTube's auto-generated ASR track render
  with no subtitle overlay. The `drama-watch` "No captions
  available" fallback masks this as "YouTube has nothing", but for
  most cdramas YouTube does have an ASR track — we're just not
  asking for it.

## What Changes

- `src/data/useWritePassword.ts` — cache the password in
  `localStorage` **immediately when the modal is submitted**, not
  only after the subsequent network write succeeds. Clear + re-prompt
  behavior on 401 stays as-is.
- `src/watch/Overlay.tsx` — stop relying on the overlay div's own
  pointer listener. Listen to `mousemove` on a wrapper that sits
  outside the YouTube iframe's event-capture region (or on
  `document` while Watch is mounted), so pointer motion during
  playback re-reveals the overlay every time.
- `src/watch/useYouTubePlayer.ts` — track a `ready` state flipped
  true inside the YT `onReady` event. Gate `play`, `pause`,
  `getCurrentTime`, `loadVideoById` behind `ready` so pre-ready
  calls return 0 / no-op rather than throwing.
- `src/ui/ErrorBoundary.tsx` — generalize the error message. The
  current copy ("Fix the record in `data/dramas.json`") is only
  accurate for `useDramas` load-time validation errors; use a
  neutral message and let the thrown message carry the detail.
- `src/watch/useCaptions.ts` — after the manual-track fetch for
  each candidate language returns no cues, retry the same language
  with `&kind=asr` to pull YouTube's auto-generated track. Preserve
  the "no cues anywhere → empty array" fallback.

## Capabilities

### New Capabilities

<!-- None. Bug fixes only. -->

### Modified Capabilities

<!-- None. The existing specs already describe the correct
behavior; this change aligns the implementation with them. Change
declares `skip_specs: true` in `.openspec.yaml`. -->

## Impact

- **Code (this repo)**:
  - `src/data/useWritePassword.ts` — immediate cache on submit
  - `src/watch/Overlay.tsx` — wrapper-scoped mousemove listener
  - `src/watch/useYouTubePlayer.ts` — add `ready` gate
  - `src/ui/ErrorBoundary.tsx` — generic error copy
  - `src/watch/useCaptions.ts` — ASR fallback per language
- **Dependencies**: none new.
- **External services**: none.
- **Breaking changes**: none.
- **Verification**: each fix is verified against the owner-reported
  symptom. Where live verification requires a deployed site, the
  box stays unchecked until the owner confirms on the live URL.
