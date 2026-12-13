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

- [ ] 2.1 In `src/watch/Overlay.tsx`: (a) move the mousemove
      listener from the overlay div to `document` so it fires
      through the iframe's event capture, (b) anchor the overlay
      to the TOP of the player (`inset-x-0 top-0`, not `inset-0`)
      so clicks in the center of the player reach YouTube's own
      controls (play button, fullscreen, etc.), (c) fold the
      subtitle-offset control into the overlay next to the
      Mark-Watched button — the top strip is the single surface
      for our custom controls. Verify by: load the deployed watch
      screen, click the YT play button (must now work), wait past
      the idle interval, wiggle the mouse → overlay re-appears
      every time; also confirm the offset control is in the top
      strip, not under the video.

- [ ] 2.2 Make the watch route immersive. In `src/ui/Layout.tsx`,
      detect the `/watch/` pathname via `useLocation`; when there,
      render the nav bar as a fixed-position top chrome that
      fades in on document mousemove and fades out after an idle
      interval (same 1800ms the overlay uses). The video below
      must NOT reflow when the nav shows/hides. Also break the
      watch route out of the `max-w-5xl` + `px-4 py-6` wrapper so
      the video fills the viewport width. In `src/watch/Watch.tsx`,
      remove the drama-title + episode-title + separate
      `OffsetControl` block below the player (duplicate of what
      YouTube already shows; offset now lives in the overlay).
      Verify by: load deployed `/watch/:slug/:episode`, nav bar
      is hidden until mouse moves, video is wider than before,
      no title/description/offset strip under the video.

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
