import cedictRaw from "../../data/cedict.json";
import hskRaw from "../../data/hsk.json";
import type { LookupResult } from "../data/types.ts";
import { tokenize } from "./tokenize.ts";
import type { Segment } from "./tokenize.ts";

type CedictEntry = { pinyin: string; gloss: string[] };

if (!cedictRaw || typeof cedictRaw !== "object") {
  throw new Error("data/cedict.json: missing or malformed");
}
if (!hskRaw || typeof hskRaw !== "object") {
  throw new Error("data/hsk.json: missing or malformed");
}

const cedict = cedictRaw as Record<string, CedictEntry>;
const hsk = hskRaw as Record<string, number>;
const dictKeyset = new Set(Object.keys(cedict));

function lookup(token: string): LookupResult | null {
  const entry = cedict[token];
  if (!entry) return null;
  const level = hsk[token];
  return {
    simplified: token,
    pinyin: entry.pinyin,
    gloss: entry.gloss,
    hsk: typeof level === "number" ? level : null,
  };
}

function tokenizeLine(line: string): Segment[] {
  return tokenize(line, dictKeyset);
}

// Stable module-level shape; the hook returns references to the same
// functions on every render. Callers can destructure in render.
export function useLookup(): {
  lookup: (token: string) => LookupResult | null;
  tokenize: (line: string) => Segment[];
} {
  return { lookup, tokenize: tokenizeLine };
}
