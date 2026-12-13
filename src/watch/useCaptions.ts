import { useEffect, useState } from "react";

// Pulls a Chinese caption track for a YouTube videoId and returns
// [{startMs, endMs, text}] + an `activeCaption(timeMs, offsetMs)`
// resolver. On any failure (network, no track, parse error) returns
// an empty cue list; the subtitle overlay renders nothing in that case
// per the drama-watch spec.
//
// YouTube's timedtext endpoint is unofficial. If it goes away this
// hook's failure mode is "no overlay" rather than a broken page.

export type Cue = { startMs: number; endMs: number; text: string };

const LANG_CANDIDATES = ["zh-Hans", "zh-CN", "zh"];

async function fetchOneTrack(
  videoId: string,
  lang: string,
  asr: boolean,
): Promise<Cue[]> {
  try {
    const url =
      `https://www.youtube.com/api/timedtext?v=${encodeURIComponent(videoId)}` +
      `&lang=${lang}&fmt=json3${asr ? "&kind=asr" : ""}`;
    const resp = await fetch(url);
    if (!resp.ok) return [];
    const text = await resp.text();
    if (!text) return [];
    const parsed = JSON.parse(text) as {
      events?: {
        tStartMs: number;
        dDurationMs?: number;
        segs?: { utf8: string }[];
      }[];
    };
    const events = parsed.events ?? [];
    const cues: Cue[] = [];
    for (const ev of events) {
      if (!ev.segs) continue;
      const line = ev.segs.map((s) => s.utf8).join("").replace(/\n/g, " ").trim();
      if (!line) continue;
      cues.push({
        startMs: ev.tStartMs,
        endMs: ev.tStartMs + (ev.dDurationMs ?? 0),
        text: line,
      });
    }
    return cues;
  } catch {
    return [];
  }
}

// For each candidate language, try the manual-caption track first; fall back
// to YouTube's auto-generated (ASR) track with `&kind=asr`. Most cdrama
// uploads only have the ASR track, so without this fallback the subtitle
// overlay renders nothing.
async function fetchCueList(videoId: string): Promise<Cue[]> {
  for (const lang of LANG_CANDIDATES) {
    const manual = await fetchOneTrack(videoId, lang, false);
    if (manual.length > 0) return manual;
    const asr = await fetchOneTrack(videoId, lang, true);
    if (asr.length > 0) return asr;
  }
  return [];
}

export function useCaptions(videoId: string): {
  cues: Cue[];
  activeCaption: (timeMs: number, offsetMs: number) => Cue | null;
} {
  const [cues, setCues] = useState<Cue[]>([]);

  useEffect(() => {
    let cancelled = false;
    setCues([]);
    fetchCueList(videoId).then((next) => {
      if (!cancelled) setCues(next);
    });
    return () => {
      cancelled = true;
    };
  }, [videoId]);

  function activeCaption(timeMs: number, offsetMs: number): Cue | null {
    const t = timeMs - offsetMs;
    for (const cue of cues) {
      if (t >= cue.startMs && t <= cue.endMs) return cue;
    }
    return null;
  }

  return { cues, activeCaption };
}
