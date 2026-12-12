import raw from "../../data/dramas.json";
import { WATCH_STATES } from "./types.ts";
import type { Drama, Episode, WatchState } from "./types.ts";

const dramas = validate(raw as unknown);

export function useDramas(): Drama[] {
  return dramas;
}

function validate(input: unknown): Drama[] {
  if (!Array.isArray(input)) {
    throw new Error("data/dramas.json: expected top-level array");
  }
  const seenSlugs = new Set<string>();
  for (const [i, drama] of input.entries()) {
    const slug = (drama as Drama).slug;
    const where = `drama #${i} (slug=${slug ?? "<missing>"})`;
    if (!slug || typeof slug !== "string") {
      throw new Error(`${where}: missing or non-string slug`);
    }
    if (seenSlugs.has(slug)) {
      throw new Error(`${where}: duplicate slug`);
    }
    seenSlugs.add(slug);
    if (!isWatchState((drama as Drama).state)) {
      throw new Error(
        `${where}: state is "${String((drama as Drama).state)}"; expected one of ${WATCH_STATES.join(" | ")}`,
      );
    }
    const episodes = (drama as Drama).episodes;
    if (!Array.isArray(episodes) || episodes.length === 0) {
      throw new Error(`${where}: episodes must be a non-empty array`);
    }
    const seenIndexes = new Set<number>();
    for (const [j, ep] of episodes.entries()) {
      const epWhere = `${where} / episode[${j}] (index=${(ep as Episode).index ?? "<missing>"})`;
      const index = (ep as Episode).index;
      if (!Number.isInteger(index) || index < 1) {
        throw new Error(`${epWhere}: index must be a positive integer`);
      }
      if (seenIndexes.has(index)) {
        throw new Error(`${epWhere}: duplicate episode index within drama`);
      }
      seenIndexes.add(index);
      if (!isWatchState((ep as Episode).state)) {
        throw new Error(
          `${epWhere}: state is "${String((ep as Episode).state)}"; expected one of ${WATCH_STATES.join(" | ")}`,
        );
      }
    }
  }
  return input as Drama[];
}

function isWatchState(v: unknown): v is WatchState {
  return typeof v === "string" && (WATCH_STATES as readonly string[]).includes(v);
}
