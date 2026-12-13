import { useEffect, useRef, useState } from "react";

// Thin React wrapper around the YouTube IFrame Player API.
// Loads https://www.youtube.com/iframe_api once per page, then
// instantiates a YT.Player into a container div ref.
//
// Exposes play / pause / getCurrentTime / loadVideoById and a numeric
// `state` matching YT.PlayerState codes:
//   -1 unstarted, 0 ended, 1 playing, 2 paused, 3 buffering, 5 cued

// Minimal ambient types to avoid pulling @types/youtube.
type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  getCurrentTime(): number;
  loadVideoById(id: string, start?: number): void;
  destroy(): void;
};
type YTEvent = { data: number; target: YTPlayer };
type YTConstructor = new (
  el: HTMLElement,
  opts: {
    videoId: string;
    playerVars?: Record<string, number | string>;
    events?: {
      onReady?: (e: YTEvent) => void;
      onStateChange?: (e: YTEvent) => void;
    };
  },
) => YTPlayer;
type YTNamespace = { Player: YTConstructor };

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const API_SRC = "https://www.youtube.com/iframe_api";
let apiReadyPromise: Promise<YTNamespace> | null = null;

function loadApi(): Promise<YTNamespace> {
  if (apiReadyPromise) return apiReadyPromise;
  apiReadyPromise = new Promise((resolve) => {
    if (window.YT && window.YT.Player) {
      resolve(window.YT);
      return;
    }
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      if (window.YT) resolve(window.YT);
    };
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${API_SRC}"]`,
    );
    if (!existing) {
      const script = document.createElement("script");
      script.src = API_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
  });
  return apiReadyPromise;
}

type Options = {
  videoId: string;
  startSeconds?: number;
};

type Controls = {
  play: () => void;
  pause: () => void;
  getCurrentTime: () => number;
  loadVideoById: (id: string, start?: number) => void;
};

export function useYouTubePlayer(
  containerRef: React.RefObject<HTMLDivElement | null>,
  { videoId, startSeconds }: Options,
): { state: number; ready: boolean; controls: Controls } {
  const playerRef = useRef<YTPlayer | null>(null);
  const [state, setState] = useState<number>(-1);
  // The YT.Player constructor returns a wrapper object immediately, but its
  // methods (playVideo, getCurrentTime, etc.) aren't bound until the iframe
  // loads and fires onReady. Calling them before that throws
  // "b.getCurrentTime is not a function". Gate every method on `ready`.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const container = containerRef.current;
    if (!container) return;
    setReady(false);
    loadApi().then((YT) => {
      if (cancelled) return;
      playerRef.current = new YT.Player(container, {
        videoId,
        playerVars: startSeconds ? { start: Math.floor(startSeconds) } : {},
        events: {
          onReady: () => setReady(true),
          onStateChange: (e) => setState(e.data),
        },
      });
    });
    return () => {
      cancelled = true;
      setReady(false);
      try {
        playerRef.current?.destroy();
      } catch {
        /* ignore */
      }
      playerRef.current = null;
    };
    // Re-init only when videoId changes; startSeconds applied via the
    // initial playerVars (changing it later doesn't need a re-init).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);

  // Each call guards on both `ready` AND the method's existence at call
  // time, so a late render between unmount and remount can't throw.
  const safe = <R,>(fn: () => R, fallback: R): R => {
    if (!ready || !playerRef.current) return fallback;
    try {
      return fn();
    } catch {
      return fallback;
    }
  };

  const controls: Controls = {
    play: () => safe(() => playerRef.current!.playVideo(), undefined),
    pause: () => safe(() => playerRef.current!.pauseVideo(), undefined),
    getCurrentTime: () =>
      safe(() => playerRef.current!.getCurrentTime(), 0),
    loadVideoById: (id, start) =>
      safe(() => playerRef.current!.loadVideoById(id, start), undefined),
  };

  return { state, ready, controls };
}

export const PLAYER_STATE = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const;
