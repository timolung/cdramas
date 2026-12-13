# Tasks

## 1. Fix password caching

- [ ] 1.1 In `src/data/useWritePassword.ts`, cache the password via
      `setCachedPassword(pw)` in the `onSubmit` branch of the modal
      flow (immediately after the user enters it), not only after
      the subsequent network write returns ok. Keep the
      `clearCachedPassword()` + re-prompt flow on
      `WriteUnauthorizedError`. Verify by: open the deployed site,
      trigger a write, enter the password once, reload the page,
      trigger another write — modal MUST NOT reappear.

## 2. Fix overlay disappearance

- [ ] 2.1 In `src/watch/Overlay.tsx`, remove the `onMouseMove` /
      `onPointerMove` handlers from the overlay div. Add a
      component-scoped effect that attaches a `mousemove` listener
      to the window (or to the player wrapper via a ref passed
      down from `Watch.tsx`). Each mousemove `bump`s the visibility
      timer. Clean up on unmount. Verify by: load the deployed
      watch screen, click play, wait past the idle interval,
      wiggle the mouse — overlay MUST re-appear every time the
      cursor moves.

## 3. Fix getCurrentTime crash + generic error copy

- [x] 3.1 In `src/watch/useYouTubePlayer.ts`, add a `const [ready,
      setReady] = useState(false)`. Flip it true inside the
      player's `onReady` event. Gate all four exposed controls
      (`play`, `pause`, `getCurrentTime`, `loadVideoById`) behind
      `ready` — return `0` / no-op if not ready. Include the
      `ready` flag in the hook's return so callers can also guard.
      Verify by: open the deployed site, navigate directly to a
      watch URL (cold load), observe no console error for
      `getCurrentTime is not a function`, and confirm playback
      starts normally.

- [x] 3.2 In `src/ui/ErrorBoundary.tsx`, replace the current
      "Fix the record in `data/dramas.json`" copy with a neutral
      message like "Something went wrong rendering the site. The
      error below may help." Keep the `<pre>` that shows the
      thrown message verbatim. Verify by: force a thrown error in
      a non-`useDramas` code path (e.g., temporarily break a
      route) and confirm the fallback no longer blames the data
      file.

- [ ] 3.3 In `src/watch/useCaptions.ts`, extend `fetchCueList`
      so that after each `LANG_CANDIDATES` entry fails to return
      cues via the manual track, retry the same lang with the
      `kind=asr` parameter (YouTube's auto-generated track
      selector). Preserve the "no cues anywhere → return `[]`"
      contract. Order: try each lang manual-first, then auto.
      Verify by: load the deployed site on a video that has
      only auto-captions (no manually uploaded track), confirm
      the subtitle overlay surfaces lines and tapping a Chinese
      token opens the definition popover.

## 4. Integration verification

- [ ] 4.1 Run `npm run typecheck` and `npm run build` with no
      errors. Push the fixes, let the deploy workflow complete,
      load the live URL. Verify in one sitting:
      a) password prompts once per device,
      b) overlay re-appears on every mouse move during playback,
      c) cold-loading a watch URL doesn't crash,
      d) any contrived rendering error shows the generic copy,
      e) a video with only auto-captions surfaces subtitles and
         tap-to-define works on them.
