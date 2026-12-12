// Pure transition functions over a Drama. Each returns a new Drama
// plus flags reporting whether drama-level and episode-level state
// changed, so callers can decide whether a sheet write is needed.
//
// The three transitions:
//   play(drama, index)          : unwatched -> watching (first play)
//   markWatched(drama, index)   : watching  -> watched; drama -> watched
//                                  when every episode is watched
//   unmarkWatched(drama, index) : watched   -> watching; drama -> watching

import type { Drama, Episode, WatchState } from "../data/types.ts";

export type Transition = {
  drama: Drama;
  dramaStateChanged: boolean;
  episodeStateChanged: boolean;
};

function patchEpisode(
  drama: Drama,
  index: number,
  patch: Partial<Episode>,
): { drama: Drama; episodeStateChanged: boolean } {
  let changed = false;
  const episodes = drama.episodes.map((ep) => {
    if (ep.index !== index) return ep;
    const next = { ...ep, ...patch };
    if (next.state !== ep.state) changed = true;
    return next;
  });
  return { drama: { ...drama, episodes }, episodeStateChanged: changed };
}

function deriveDramaState(episodes: Episode[]): WatchState {
  if (episodes.every((e) => e.state === "watched")) return "watched";
  if (episodes.some((e) => e.state !== "unwatched")) return "watching";
  return "unwatched";
}

function finalize(
  original: Drama,
  nextEpisodes: Episode[],
  episodeStateChanged: boolean,
): Transition {
  const nextDramaState = deriveDramaState(nextEpisodes);
  const dramaStateChanged = nextDramaState !== original.state;
  return {
    drama: { ...original, episodes: nextEpisodes, state: nextDramaState },
    dramaStateChanged,
    episodeStateChanged,
  };
}

export function play(drama: Drama, episodeIndex: number): Transition {
  const ep = drama.episodes.find((e) => e.index === episodeIndex);
  if (!ep) return { drama, dramaStateChanged: false, episodeStateChanged: false };
  if (ep.state !== "unwatched") {
    return { drama, dramaStateChanged: false, episodeStateChanged: false };
  }
  const { drama: next, episodeStateChanged } = patchEpisode(drama, episodeIndex, {
    state: "watching",
  });
  return finalize(drama, next.episodes, episodeStateChanged);
}

export function markWatched(drama: Drama, episodeIndex: number): Transition {
  const ep = drama.episodes.find((e) => e.index === episodeIndex);
  if (!ep || ep.state === "watched") {
    return { drama, dramaStateChanged: false, episodeStateChanged: false };
  }
  const { drama: next, episodeStateChanged } = patchEpisode(drama, episodeIndex, {
    state: "watched",
  });
  return finalize(drama, next.episodes, episodeStateChanged);
}

export function unmarkWatched(drama: Drama, episodeIndex: number): Transition {
  const ep = drama.episodes.find((e) => e.index === episodeIndex);
  if (!ep || ep.state !== "watched") {
    return { drama, dramaStateChanged: false, episodeStateChanged: false };
  }
  const { drama: next, episodeStateChanged } = patchEpisode(drama, episodeIndex, {
    state: "watching",
  });
  return finalize(drama, next.episodes, episodeStateChanged);
}

export function setResume(
  drama: Drama,
  episodeIndex: number,
  resumeSeconds: number,
): Drama {
  const episodes = drama.episodes.map((ep) =>
    ep.index === episodeIndex
      ? { ...ep, resumeSeconds: Math.max(0, Math.floor(resumeSeconds)) }
      : ep,
  );
  return { ...drama, episodes };
}

export function episodesSnapshot(drama: Drama): Record<
  number,
  { state: WatchState; resume?: number }
> {
  const out: Record<number, { state: WatchState; resume?: number }> = {};
  for (const ep of drama.episodes) {
    out[ep.index] =
      ep.resumeSeconds != null && ep.resumeSeconds > 0
        ? { state: ep.state, resume: ep.resumeSeconds }
        : { state: ep.state };
  }
  return out;
}
