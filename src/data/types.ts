export type WatchState = "unwatched" | "watching" | "watched";

export const WATCH_STATES: readonly WatchState[] = [
  "unwatched",
  "watching",
  "watched",
];

export type SourceKind = "video" | "playlist";

export type Episode = {
  index: number;
  videoId: string;
  title: string;
  duration: number;
  state: WatchState;
  resumeSeconds?: number;
};

export type Drama = {
  slug: string;
  source: SourceKind;
  title: string;
  titleEn?: string;
  description: string;
  poster: string;
  channel: string;
  state: WatchState;
  episodes: Episode[];
  subtitleOffset: number;
  updatedAt?: string;
};

export type LookupResult = {
  simplified: string;
  pinyin: string;
  gloss: string[];
  hsk: number | null;
};
