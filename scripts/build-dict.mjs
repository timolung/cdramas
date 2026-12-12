#!/usr/bin/env node
// Builds data/cedict.json from CC-CEDICT (MDBG).
//
// Run: `node scripts/build-dict.mjs`
// Writes committed output; not run at app runtime. Re-run when CC-CEDICT
// updates (roughly monthly upstream). CC-CEDICT is CC BY-SA 4.0;
// attribution lives in data/README.md.

import { createWriteStream, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createGunzip } from "node:zlib";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";

const SRC = "https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz";
const CACHE = "/tmp/cedict_1_0_ts_utf-8_mdbg.txt";
const OUT = "data/cedict.json";

async function main() {
  try {
    readFileSync(CACHE);
    console.log(`using cached ${CACHE}`);
  } catch {
    console.log(`fetching ${SRC}`);
    const resp = await fetch(SRC);
    if (!resp.ok) throw new Error(`${resp.status} ${resp.statusText}`);
    mkdirSync("/tmp", { recursive: true });
    await pipeline(
      Readable.fromWeb(resp.body),
      createGunzip(),
      createWriteStream(CACHE),
    );
    console.log(`wrote ${CACHE}`);
  }

  const lines = readFileSync(CACHE, "utf8").split("\n");
  // Keep one entry per simplified key — the first-seen wins; CC-CEDICT
  // orders by frequency-ish so this is "good enough." Gloss is capped at
  // 3 items to hold the file under 5 MB. Entries whose only gloss is
  // "variant of X" or "see X" get dropped: they're noise for a click-to-
  // define surface.
  const dict = {};
  let parsed = 0;
  let dropped = 0;
  for (const line of lines) {
    if (!line || line.startsWith("#")) continue;
    const m = line.match(/^(\S+)\s+(\S+)\s+\[([^\]]+)\]\s+\/(.+)\/\s*$/);
    if (!m) continue;
    const [, , simp, pinyinRaw, glossesRaw] = m;
    if (dict[simp]) continue;
    const rawGloss = glossesRaw.split("/").filter(Boolean);
    const gloss = rawGloss
      .filter((g) => !/^(variant of|see |old variant of|erroneous variant of)/.test(g))
      // Strip CC-CEDICT classifier parentheticals: "...(CL:份[fen4])".
      .map((g) => g.replace(/\s*\(CL:[^)]+\)\s*/g, "").trim())
      .filter(Boolean)
      .slice(0, 2);
    if (gloss.length === 0) {
      dropped++;
      continue;
    }
    dict[simp] = { pinyin: numericToTonemark(pinyinRaw), gloss };
    parsed++;
  }
  writeFileSync(OUT, JSON.stringify(dict));
  const sizeMB = (JSON.stringify(dict).length / 1024 / 1024).toFixed(2);
  console.log(`kept ${parsed} entries (dropped ${dropped} noise-only), ${Object.keys(dict).length} simplified keys → ${OUT} (${sizeMB} MB)`);
}

// CC-CEDICT uses numeric tone marks (ma1 / ma2 / ma3 / ma4 / ma5).
// Convert to tone marks (mā / má / mǎ / mà / ma) for display.
const TONE_MAP = {
  a: "āáǎàa", e: "ēéěèe", i: "īíǐìi", o: "ōóǒòo", u: "ūúǔùu",
  ü: "ǖǘǚǜü", A: "ĀÁǍÀA", E: "ĒÉĚÈE", I: "ĪÍǏÌI", O: "ŌÓǑÒO",
  U: "ŪÚǓÙU", Ü: "ǕǗǙǛÜ",
};
function numericToTonemark(s) {
  // Replace "u:" with "ü", then tokenize by syllable.
  s = s.replaceAll("u:", "ü").replaceAll("U:", "Ü");
  return s
    .split(" ")
    .map((syl) => {
      const tone = Number(syl.at(-1));
      if (!Number.isInteger(tone) || tone < 1 || tone > 5) return syl;
      const letters = syl.slice(0, -1);
      // Vowel priority: a > e > o > i/u (last of i/u if both).
      const target = pickToneVowel(letters);
      if (!target) return letters;
      const replaced = letters.replace(target.letter, TONE_MAP[target.letter][tone - 1]);
      return replaced;
    })
    .join(" ");
}
function pickToneVowel(s) {
  for (const v of ["a", "A", "e", "E", "o", "O"]) {
    const i = s.indexOf(v);
    if (i !== -1) return { letter: v, pos: i };
  }
  // Fall back to last i/u/ü.
  for (let i = s.length - 1; i >= 0; i--) {
    if ("iuüIUÜ".includes(s[i])) return { letter: s[i], pos: i };
  }
  return null;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
