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

async function fetchCueList(videoId: string): Promise<Cue[]> {
  for (const lang of LANG_CANDIDATES) {
    try {
      const url = `https://www.youtube.com/api/timedtext?v=${encodeURIComponent(videoId)}&lang=${lang}&fmt=json3`;
      const resp = await fetch(url);
      if (!resp.ok) continue;
      const text = await resp.text();
      if (!text) continue;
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
      if (cues.length > 0) return cues;
    } catch {
      /* try next candidate */
    }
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
