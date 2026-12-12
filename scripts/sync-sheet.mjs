#!/usr/bin/env node
// Daily sync: reads the owner's watchlist sheet, enriches new rows via
// the YouTube Data API, prunes watched dramas, writes data/dramas.json,
// and stamps processed_at + slug back on new rows in the sheet.
//
// Env (set in GH Actions secrets or local .env for ad-hoc runs):
//   VITE_SHEETS_URL    public Apps Script web-app URL
//   YOUTUBE_API_KEY    YouTube Data API v3 key
//   SHEETS_PASSWORD    write password for the Apps Script endpoint
//
// Flags:
//   DRY_RUN=1          print the proposed data/dramas.json diff and skip writes

import { readFileSync, writeFileSync } from "node:fs";

const SHEETS_URL = process.env.VITE_SHEETS_URL ?? "";
const YT_KEY = process.env.YOUTUBE_API_KEY ?? "";
const PASSWORD = process.env.SHEETS_PASSWORD ?? "";
const DRY_RUN = process.env.DRY_RUN === "1";

if (!SHEETS_URL) fail("VITE_SHEETS_URL not set");
if (!YT_KEY) fail("YOUTUBE_API_KEY not set");

const OUT = "data/dramas.json";

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

async function main() {
  const sheetRows = await fetchWatchlist();
  const existing = JSON.parse(readFileSync(OUT, "utf8"));
  const bySlug = new Map(existing.map((d) => [d.slug, d]));

  // 1. Remove watched entries.
  const watchedSlugs = new Set();
  for (const row of sheetRows) {
    if (row.state === "watched" && row.slug) {
      watchedSlugs.add(row.slug);
    }
  }
  for (const slug of watchedSlugs) bySlug.delete(slug);

  // 2. Enrich new rows (no processed_at yet).
  const stamps = []; // rows to write back to the sheet with slug+processed_at
  let newCount = 0;
  let skipCount = 0;
  for (const row of sheetRows) {
    if (!row.url) continue;
    if (row.state === "watched") { skipCount++; continue; }
    if (row.processed_at && row.slug && bySlug.has(row.slug)) {
      skipCount++;
      continue;
    }
    try {
      const drama = await enrich(row);
      if (!drama) { skipCount++; continue; }
      // Preserve existing episode state + resume if we had a prior entry.
      const prior = bySlug.get(drama.slug);
      if (prior) {
        drama.state = prior.state;
        drama.subtitleOffset = prior.subtitleOffset;
        drama.episodes = drama.episodes.map((ep) => {
          const match = prior.episodes.find((e) => e.videoId === ep.videoId);
          if (!match) return ep;
          return { ...ep, state: match.state, resumeSeconds: match.resumeSeconds };
        });
      }
      bySlug.set(drama.slug, drama);
      stamps.push({
        slug: drama.slug,
        url: row.url,
        processed_at: new Date().toISOString(),
      });
      newCount++;
    } catch (err) {
      console.error(`skip row url=${row.url}: ${err.message}`);
      skipCount++;
    }
  }

  const next = [...bySlug.values()].sort((a, b) =>
    a.slug.localeCompare(b.slug),
  );
  const nextJson = JSON.stringify(next, null, 2) + "\n";
  const currentJson = readFileSync(OUT, "utf8");

  console.log(
    `summary: new=${newCount} skip=${skipCount} removed=${watchedSlugs.size} total=${next.length}`,
  );

  if (nextJson === currentJson) {
    console.log("no changes to data/dramas.json");
    return;
  }

  if (DRY_RUN) {
    console.log("DRY_RUN=1, proposed data/dramas.json:");
    console.log(nextJson);
    return;
  }

  writeFileSync(OUT, nextJson);
  console.log(`wrote ${OUT}`);

  if (stamps.length > 0 && PASSWORD) {
    await writeWatchlist(stamps);
    console.log(`stamped ${stamps.length} rows back to sheet`);
  }
}

async function fetchWatchlist() {
  const resp = await fetch(`${SHEETS_URL}?action=watchlist`, {
    redirect: "follow",
  });
  const body = await resp.json();
  if (!body.ok) throw new Error(`watchlist read: ${body.error}`);
  const data = body.data;
  // Apps Script returns an object keyed by (slug ?? url); treat values as rows.
  return Object.values(data);
}

async function writeWatchlist(rows) {
  const resp = await fetch(SHEETS_URL, {
    method: "POST",
    redirect: "follow",
    body: JSON.stringify({
      action: "watchlist",
      password: PASSWORD,
      data: rows,
    }),
  });
  const body = await resp.json();
  if (!body.ok) throw new Error(`watchlist write: ${body.error}`);
}

async function enrich(row) {
  const parsed = parseYouTubeUrl(row.url);
  if (!parsed) throw new Error("not a valid YouTube URL");

  if (parsed.kind === "video") {
    const info = await ytVideoInfo(parsed.id);
    if (!info) throw new Error("video not found");
    return {
      slug: `v-${parsed.id}`,
      source: "video",
      title: info.title,
      titleEn: undefined,
      description: info.description,
      poster: info.thumbnail,
      channel: info.channel,
      state: "unwatched",
      episodes: [
        {
          index: 1,
          videoId: parsed.id,
          title: info.title,
          duration: info.duration,
          state: "unwatched",
        },
      ],
      subtitleOffset: 0,
      updatedAt: new Date().toISOString(),
    };
  }

  // playlist
  const items = await ytPlaylistItems(parsed.id);
  if (items.length === 0) throw new Error("playlist empty or inaccessible");
  const videoInfos = await ytVideosBatch(items.map((i) => i.videoId));
  const first = videoInfos[0];
  return {
    slug: `pl-${parsed.id}`,
    source: "playlist",
    title: first?.playlistTitle ?? first?.title ?? parsed.id,
    titleEn: undefined,
    description: first?.playlistDescription ?? first?.description ?? "",
    poster: first?.thumbnail ?? "",
    channel: first?.channel ?? "",
    state: "unwatched",
    episodes: items.map((it, idx) => {
      const info = videoInfos.find((v) => v.videoId === it.videoId);
      return {
        index: idx + 1,
        videoId: it.videoId,
        title: info?.title ?? it.title,
        duration: info?.duration ?? 0,
        state: "unwatched",
      };
    }),
    subtitleOffset: 0,
    updatedAt: new Date().toISOString(),
  };
}

function parseYouTubeUrl(url) {
  try {
    const u = new URL(url);
    const list = u.searchParams.get("list");
    if (list) return { kind: "playlist", id: list };
    if (u.hostname === "youtu.be") {
      return { kind: "video", id: u.pathname.slice(1) };
    }
    const v = u.searchParams.get("v");
    if (v) return { kind: "video", id: v };
    if (u.pathname.startsWith("/shorts/")) {
      return { kind: "video", id: u.pathname.slice("/shorts/".length) };
    }
    return null;
  } catch {
    return null;
  }
}

async function ytVideoInfo(videoId) {
  const url = new URL("https://www.googleapis.com/youtube/v3/videos");
  url.searchParams.set("part", "snippet,contentDetails");
  url.searchParams.set("id", videoId);
  url.searchParams.set("key", YT_KEY);
  const resp = await fetch(url);
  const body = await resp.json();
  const item = body.items?.[0];
  if (!item) return null;
  return {
    videoId,
    title: item.snippet.title,
    description: item.snippet.description ?? "",
    thumbnail: pickThumb(item.snippet.thumbnails),
    channel: item.snippet.channelTitle,
    duration: parseDuration(item.contentDetails.duration),
  };
}

async function ytVideosBatch(videoIds) {
  const out = [];
  // 50-ID batches per API docs.
  for (let i = 0; i < videoIds.length; i += 50) {
    const batch = videoIds.slice(i, i + 50);
    const url = new URL("https://www.googleapis.com/youtube/v3/videos");
    url.searchParams.set("part", "snippet,contentDetails");
    url.searchParams.set("id", batch.join(","));
    url.searchParams.set("key", YT_KEY);
    const resp = await fetch(url);
    const body = await resp.json();
    for (const item of body.items ?? []) {
      out.push({
        videoId: item.id,
        title: item.snippet.title,
        description: item.snippet.description ?? "",
        thumbnail: pickThumb(item.snippet.thumbnails),
        channel: item.snippet.channelTitle,
        duration: parseDuration(item.contentDetails.duration),
      });
    }
  }
  return out;
}

async function ytPlaylistItems(playlistId) {
  const out = [];
  let pageToken = "";
  do {
    const url = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
    url.searchParams.set("part", "snippet,contentDetails");
    url.searchParams.set("playlistId", playlistId);
    url.searchParams.set("maxResults", "50");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    url.searchParams.set("key", YT_KEY);
    const resp = await fetch(url);
    const body = await resp.json();
    for (const item of body.items ?? []) {
      const videoId = item.contentDetails?.videoId ?? item.snippet?.resourceId?.videoId;
      if (!videoId) continue;
      out.push({ videoId, title: item.snippet?.title ?? "" });
    }
    pageToken = body.nextPageToken ?? "";
  } while (pageToken);
  return out;
}

function pickThumb(thumbs) {
  return (
    thumbs?.maxres?.url ||
    thumbs?.standard?.url ||
    thumbs?.high?.url ||
    thumbs?.medium?.url ||
    thumbs?.default?.url ||
    ""
  );
}

// ISO 8601 duration → total seconds.
function parseDuration(iso) {
  if (!iso) return 0;
  const m = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return 0;
  return (Number(m[1] ?? 0) * 3600) + (Number(m[2] ?? 0) * 60) + Number(m[3] ?? 0);
}

function fail(msg) {
  console.error(msg);
  process.exit(1);
}
