#!/usr/bin/env node
// Builds data/hsk.json from complete-hsk-vocabulary.
//
// Run: `node scripts/build-hsk.mjs`
// Writes committed output; not run at app runtime.

import { readFileSync, writeFileSync } from "node:fs";

const SRC = process.env.HSK_SRC
  || "/Users/timo/Documents/complete-hsk-vocabulary/complete.min.json";
const OUT = "data/hsk.json";

const words = JSON.parse(readFileSync(SRC, "utf8"));
const out = {};
let withLevel = 0;
for (const w of words) {
  const levels = (w.l || [])
    .filter((l) => /^n[1-9]$/.test(l))
    .map((l) => Number(l.slice(1)));
  if (levels.length === 0) continue;
  // Lowest new-HSK level the word appears at.
  const min = Math.min(...levels);
  if (out[w.s] === undefined || min < out[w.s]) {
    out[w.s] = min;
    withLevel++;
  }
}
writeFileSync(OUT, JSON.stringify(out));
const sizeKB = (JSON.stringify(out).length / 1024).toFixed(1);
console.log(`wrote ${Object.keys(out).length} entries (${withLevel} contributions) → ${OUT} (${sizeKB} KB)`);
