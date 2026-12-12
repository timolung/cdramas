import { useEffect, useRef } from "react";
import { PLAYER_STATE } from "./useYouTubePlayer.ts";

// Persists the current episode's resume timestamp to the sheet via the
// provided writer, at most once per THROTTLE_MS while playing, plus
// once on pause and once on visibility-hidden. Rounds to whole seconds.

const THROTTLE_MS = 15_000;

type Args = {
  state: number;
  getCurrentTime: () => number;
  write: (seconds: number) => void;
};

export function useResume({ state, getCurrentTime, write }: Args): void {
  const lastWriteRef = useRef(0);
  const lastValueRef = useRef(-1);

  // Called from several spots. Debounced by time-since-last-write; the
  // de-dupe against lastValueRef prevents writes when the player is
  // paused and the owner clicks pause again.
  function flush(force: boolean) {
    const seconds = Math.floor(getCurrentTime());
    if (seconds <= 0) return;
    if (!force && Date.now() - lastWriteRef.current < THROTTLE_MS) return;
    if (seconds === lastValueRef.current) return;
    lastWriteRef.current = Date.now();
    lastValueRef.current = seconds;
    write(seconds);
  }

  // Throttled interval while playing.
  useEffect(() => {
    if (state !== PLAYER_STATE.PLAYING) return;
    const id = window.setInterval(() => flush(false), 5_000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Force-flush on pause / ended transitions.
  useEffect(() => {
    if (state === PLAYER_STATE.PAUSED || state === PLAYER_STATE.ENDED) {
      flush(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Force-flush when the tab goes hidden.
  useEffect(() => {
    function onVis() {
      if (document.visibilityState === "hidden") flush(true);
    }
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
