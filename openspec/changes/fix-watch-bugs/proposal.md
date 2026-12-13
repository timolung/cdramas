# Proposal

## Why

Three bugs in the shipped v1 that block normal use. Each is a gap
between the implementation and the already-written spec, not a new
capability, so this change carries no spec deltas.

- **Write password keeps re-prompting.** The modal never remembers
  the password reliably — the owner retypes it on every write
  attempt. Breaks the `drama-sheet-sync` "Password caching" contract.
- **Overlay controls are unreachable (two sides of the same bug).**
  (a) After play, the overlay fades and never comes back because
  its mousemove listener sits on a div the iframe captures from.
  (b) While the overlay IS visible, its full-`inset-0` positioning
  with `pointer-events: auto` blocks every click in the player
  area — including YouTube's own play button. Both parts of the
  spec's "Overlay appears" and "no previous" scenarios require a
  working overlay that *also* lets the underlying player handle
  its own clicks. Fix the listener AND anchor the overlay to a
  top strip only. Fold the subtitle-offset control into the same
  strip so our custom chrome is a single surface.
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
- `src/watch/Overlay.tsx` — anchor to the top strip of the
  player (`inset-x-0 top-0` so clicks in the player center pass
  through), listen on `document` for mousemove, fold subtitle
  offset into the overlay, re-layout as `[Prev] [Watched +
  Offset] [Next]`.
- `src/ui/Layout.tsx` + `src/watch/Watch.tsx` — on the `/watch/`
  route, make the nav bar fixed + auto-hide on idle (same
  reveal-on-mousemove behavior as the overlay), break the watch
  route out of the `max-w-5xl` wrapper so the video fills viewport
  width, and drop the title / episode-title / offset strip below
  the video (YT already shows drama metadata on the player).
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
