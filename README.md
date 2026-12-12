# cdramas

Personal catalog of Chinese dramas on YouTube, with click-to-define
subtitles. Private-by-practice, deploys to GitHub Pages.

## Dev

Requires Node 22+.

```bash
nvm use
npm install
npm run dev
```

The site works without the sheet backend — it reads
`data/dramas.json` committed to the repo. For writes (mark watched,
resume position, subtitle offset), you need the sync layer configured.

Set `VITE_SHEETS_URL` in `.env.local` (git-ignored) pointing at the
Apps Script web app URL — see [scripts/apps-script/SETUP.md](./scripts/apps-script/SETUP.md)
for how to stand up the backend.

## Data

- `data/dramas.json` — the watch queue, written daily by
  [`scripts/sync-sheet.mjs`](./scripts/sync-sheet.mjs) from the
  owner's Google Sheet. Committed initially as `[]`.
- `data/cedict.json` — dictionary used by click-to-define. Build
  with `node scripts/build-dict.mjs`.
- `data/hsk.json` — HSK level annotations. Build with
  `node scripts/build-hsk.mjs`.

Details in [data/README.md](./data/README.md).

## Deployment

Two GitHub Actions workflows:

- `.github/workflows/sync.yml` — daily cron (06:00 UTC); reads the
  sheet, enriches new YouTube links, writes
  `data/dramas.json`, commits + pushes. Also runs on manual dispatch.
- `.github/workflows/deploy.yml` — on push to `main`, builds + deploys
  to GitHub Pages.

Both workflows need these GH Actions secrets configured:

- `VITE_SHEETS_URL` — Apps Script web-app URL
- `YOUTUBE_API_KEY` — YouTube Data API v3 key
- `SHEETS_PASSWORD` — raw write password (hashed server-side; this
  value is only used by the sync pipeline to stamp `processed_at`
  back on the sheet)

See [scripts/apps-script/SETUP.md](./scripts/apps-script/SETUP.md) for
the one-time backend setup.

## Design tokens

`src/design-tokens.dark.css` + `src/design-tokens.ts` are copied from
`timolung.github.io` with provenance comments. Re-sync by hand when
the canonical tokens change — the Lung Family design-tokens
capability is copy-first by design.

## Governance

See [CLAUDE.md](./CLAUDE.md) — three principles (modularity, single
purpose, KISS) with concrete rules. New features that violate them
get rejected, not reshaped.

## License

MIT (code). CC-CEDICT data is CC BY-SA 4.0 — see
[data/README.md](./data/README.md) for attribution.
