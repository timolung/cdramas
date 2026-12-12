# Project rules for this repo

Three principles govern every change here. A change that violates any
one of them gets rejected — not reshaped, rejected — until it's
rewritten to fit.

## 1. Modularity

**New features must not break existing code.** Isolate by folder so
one feature can be added, changed, or deleted without touching
another's files.

- **New files first.** A new feature lives in `src/<feature>/` and
  (if it has a route) `src/routes/<Feature>.tsx`. Prefer creating
  new files over editing existing ones.
- **Additive edits only** to shared code (`src/data/*`, `src/ui/*`).
  Export new helpers; never change existing signatures or rename
  existing exports. If you'd break an existing caller, make a new
  function instead.
- **No cross-feature imports.** Sibling folders under `src/<feature>/`
  do not import each other. They may both depend on `src/data/*`
  and `src/ui/*`, but `src/<a>/` must not import from `src/<b>/`.
- **Shared data goes through hooks.** Data access flows through
  `src/data/useDramas.ts` and `src/data/useVocab.ts`. A new feature
  needing drama or vocab data calls those hooks — it does not
  re-read the JSON files directly.
- **Static JSON schema is stable.** `data/dramas.json` and
  `data/vocab.json` shapes are declared in `src/data/types.ts`. A
  feature that wants a new field surfaces the request before
  editing; don't ad-hoc add fields.

If you catch yourself editing a file in another feature's folder to
make your feature work, stop. Look for a hook in `src/data/*` or a
UI primitive in `src/ui/*` that can bridge instead.

## 2. Single purpose

**Every module does one thing.** When a file starts describing
multiple concerns, split it before shipping.

- **One route, one file.** `src/routes/<Name>.tsx` renders one
  route and composes UI primitives + hooks. It doesn't own data
  loading rules, status-vocabulary logic, or vocab aggregation —
  those live in their respective modules.
- **Data hooks return data, not UI.** `src/data/*` modules load,
  validate, and return typed values. They do not import from
  `react-router-dom` or render anything.
- **UI primitives under `src/ui/*` are presentational.** They take
  props and render; they don't fetch or mutate.
- **Types live with their owner.** `src/data/types.ts` owns the
  catalog + vocab record shapes. Route components don't redefine
  them inline; they import.
- **Mixing concerns in one module is the signal to split**, not to
  add a comment explaining why you didn't.

## 3. KISS (keep it stupid simple)

**Pick the boring, obvious option.** The site is a personal
catalog, not a product.

- **Static JSON over a backend.** Content lives in `data/*.json`,
  edited by hand. No write backend, no sync layer, no IDB, no
  service worker — unless a real need outgrows hand-editing.
- **HashRouter over SPA-fallback hacks.** GitHub Pages serves
  static files; the `#/` prefix is the price of not needing a
  `404.html` trick or per-route HTML emit.
- **No premature abstraction.** Three similar lines is better than
  a new helper. Build the helper on the fourth caller, not the
  second.
- **No new dependencies without justification.** The runtime set
  (`react`, `react-dom`, `react-router-dom`) is complete for v1.
  Any addition needs a one-sentence reason in the PR / commit and
  survives the modularity + single-purpose checks.
- **Load-time validation over defensive runtime checks.**
  `useDramas` + `useVocab` throw at import time on bad data; the
  top-level `ErrorBoundary` surfaces the message. No scattered
  null-guards downstream.
- **Design tokens are copied, not imported.** Follow the family
  `design-tokens` capability's copy-first distribution with a
  provenance comment. Don't invent a bundler alias or a shared
  package in this repo.

## Costs

- **No paid APIs.** Zero recurring cost is a hard constraint across
  the family sites.
- **No Claude API spend from scripts** unless the owner explicitly
  approves. v1 has no scripts that need it.

## Style

- No emoji in code or commits unless the owner asks.
- Terse responses; no trailing summaries.
- No comments that restate what the code does. Comment only when
  the *why* isn't obvious from the code.
