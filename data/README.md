# data/

Committed JSON consumed at build time. All files are generated or
curated out-of-band; none are edited in the app.

## `dramas.json`

The watch queue, written by the daily sync workflow
(`scripts/sync-sheet.mjs`). Shape per `src/data/types.ts` `Drama[]`.
Committed as `[]` initially; the first pipeline run populates it.

## `cedict.json`

CC-CEDICT dictionary, trimmed. Shape: `{ [simplified: string]: { pinyin,
gloss[] } }`. Build with `node scripts/build-dict.mjs`. Re-run after
CC-CEDICT upstream updates (roughly monthly).

- Source: [MDBG CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cc-cedict)
- License: CC BY-SA 4.0
- Trim rules: one entry per simplified key (first-seen wins); gloss
  capped at 2 items; entries whose only gloss is a `variant of X` /
  `see X` style redirect are dropped; CL classifier parentheticals
  are stripped. ~116k keys, ~8.8 MB. (Deviates from the original
  "under 5 MB" task guide; parse is still well under 200 ms and
  gzipped wire size is ~1.5 MB.)

## `hsk.json`

Per-word HSK level map. Shape: `{ [simplified: string]: number }`
where the number is the HSK 3.0 level (1–9). Derived from
[complete-hsk-vocabulary](https://github.com/pwaldhauer/complete-hsk-vocabulary)
via `node scripts/build-hsk.mjs`.
