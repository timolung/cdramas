import { useCallback } from "react";
import { useWrite } from "./PasswordProvider.tsx";
import { writeWatchlist } from "./sync.ts";
import type { WatchState } from "./types.ts";

// High-level write helpers. Each wraps `writeWatchlist` behind the
// password gate; callers never see the password or the sheet URL.
//
// Per-episode state + resume live together in a single `episodes_json`
// map on the sheet: `{<episodeIndex>: {state, resume?}}`. The three
// per-episode helpers (`writeEpisodeState`, `writeResume`,
// `writeEpisodesSnapshot`) all serialize to that column.

export type EpisodeSnapshot = { state: WatchState; resume?: number };
export type EpisodesMap = Record<number, EpisodeSnapshot>;

function encodeEpisodes(map: EpisodesMap): string {
  return JSON.stringify(map);
}

export function useSync() {
  const withPassword = useWrite();

  const writeDramaState = useCallback(
    (slug: string, state: WatchState) =>
      withPassword((pw) => writeWatchlist({ slug, state }, pw)),
    [withPassword],
  );

  // Episode-level writes always ship the drama's full episode map, so
  // the server can treat `episodes_json` as a replace-not-merge value.
  // The caller supplies the current map with the applicable mutation
  // already applied; keeping the merge in-app avoids race conditions
  // with the sheet schema.
  const writeEpisodesSnapshot = useCallback(
    (slug: string, episodes: EpisodesMap) =>
      withPassword((pw) =>
        writeWatchlist({ slug, episodes_json: encodeEpisodes(episodes) }, pw),
      ),
    [withPassword],
  );

  const writeSubtitleOffset = useCallback(
    (slug: string, seconds: number) =>
      withPassword((pw) =>
        writeWatchlist({ slug, subtitle_offset: seconds }, pw),
      ),
    [withPassword],
  );

  return { writeDramaState, writeEpisodesSnapshot, writeSubtitleOffset };
}
