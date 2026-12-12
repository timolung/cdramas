// Client for the Apps Script backend bound to the private watchlist
// sheet. Public reads; password-gated writes. Shape mirrors
// `~/Documents/gh-pages/chinese/src/data/sync.ts`.
//
// The URL is injected at build time via `VITE_SHEETS_URL`. Without it
// the site still renders — only writes are disabled. Local-only mode
// is useful for UI dev against committed `data/dramas.json`.

type Envelope<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: string };

const DEFAULT_SHEETS_URL = import.meta.env.VITE_SHEETS_URL as
  | string
  | undefined;

export function getSheetsUrl(): string {
  return DEFAULT_SHEETS_URL ?? "";
}

export function hasSheetsUrl(): boolean {
  return getSheetsUrl().length > 0;
}

export class WriteUnauthorizedError extends Error {
  constructor() {
    super("write unauthorized");
  }
}

export class WriteLockedOutError extends Error {
  constructor() {
    super("write locked out (rate limit)");
  }
}

// Shape of one watchlist row. The sync layer talks to the sheet in
// this flat form; higher-level call sites (useSync.ts) assemble it.
// `episodes_json` is a serialized map `{<index>: {state, resume?}}`.
export type WatchlistRow = {
  slug: string;
  url?: string;
  state?: string;
  subtitle_offset?: number;
  episodes_json?: string;
  updated_at?: string;
};

export async function fetchWatchlist(): Promise<Record<string, WatchlistRow>> {
  const base = getSheetsUrl();
  if (!base) throw new Error("sync URL not configured");
  const resp = await fetch(`${base}?action=watchlist`, { redirect: "follow" });
  const body = (await resp.json()) as Envelope<Record<string, WatchlistRow>>;
  if (!body.ok) throw new Error(body.error);
  return body.data;
}

export async function writeWatchlist(
  rows: WatchlistRow | WatchlistRow[],
  password: string,
): Promise<void> {
  const url = getSheetsUrl();
  if (!url) throw new Error("sync URL not configured");
  const resp = await fetch(url, {
    method: "POST",
    redirect: "follow",
    body: JSON.stringify({ action: "watchlist", password, data: rows }),
  });
  const body = (await resp.json()) as Envelope<unknown>;
  if (!body.ok) {
    if (body.code === "unauthorized") throw new WriteUnauthorizedError();
    if (body.code === "locked") throw new WriteLockedOutError();
    throw new Error(body.error);
  }
}
