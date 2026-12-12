import { useMemo, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { useDramas } from "../data/useDramas.ts";
import { useSync } from "../data/useSync.ts";
import type { Drama } from "../data/types.ts";
import { Overlay } from "./Overlay.tsx";
import { SubtitleOverlay } from "./SubtitleOverlay.tsx";
import { OffsetControl } from "./OffsetControl.tsx";
import { useYouTubePlayer, PLAYER_STATE } from "./useYouTubePlayer.ts";
import { useCaptions } from "./useCaptions.ts";
import { useResume } from "./useResume.ts";
import {
  episodesSnapshot,
  markWatched,
  play,
  setResume,
  unmarkWatched,
} from "./state.ts";

export function Watch() {
  const { slug, episode } = useParams();
  const dramas = useDramas();
  const sync = useSync();
  const navigate = useNavigate();

  const episodeIndex = Number(episode);
  const initial = useMemo(
    () => dramas.find((d) => d.slug === slug) ?? null,
    [dramas, slug],
  );

  const [drama, setDrama] = useState<Drama | null>(initial);

  // Local, optimistic view of the drama that layers UI mutations on top
  // of the committed build-time data. Writes to the sheet are
  // fire-and-forget; errors would surface via the password modal.
  const current = drama ?? initial;
  const ep = current?.episodes.find((e) => e.index === episodeIndex) ?? null;

  const containerRef = useRef<HTMLDivElement>(null);
  const { state, controls } = useYouTubePlayer(containerRef, {
    videoId: ep?.videoId ?? "",
    startSeconds: ep?.resumeSeconds,
  });

  const { activeCaption } = useCaptions(ep?.videoId ?? "");

  // Always pass a non-null drama to mutation helpers; rendered only
  // when `ep` exists.
  const latestDrama = current;

  useResume({
    state,
    getCurrentTime: controls.getCurrentTime,
    write: (seconds) => {
      if (!latestDrama || !ep) return;
      const next = setResume(latestDrama, ep.index, seconds);
      setDrama(next);
      sync.writeEpisodesSnapshot(next.slug, episodesSnapshot(next));
    },
  });

  // On first play, transition unwatched → watching.
  if (
    state === PLAYER_STATE.PLAYING &&
    latestDrama &&
    ep &&
    ep.state === "unwatched"
  ) {
    const t = play(latestDrama, ep.index);
    if (t.episodeStateChanged) {
      setDrama(t.drama);
      sync.writeEpisodesSnapshot(t.drama.slug, episodesSnapshot(t.drama));
      if (t.dramaStateChanged) {
        sync.writeDramaState(t.drama.slug, t.drama.state);
      }
    }
  }

  if (!initial || !ep) {
    return <Navigate to="/" replace />;
  }

  function onToggleWatched() {
    if (!latestDrama || !ep) return;
    const t =
      ep.state === "watched"
        ? unmarkWatched(latestDrama, ep.index)
        : markWatched(latestDrama, ep.index);
    if (!t.episodeStateChanged) return;
    setDrama(t.drama);
    sync.writeEpisodesSnapshot(t.drama.slug, episodesSnapshot(t.drama));
    if (t.dramaStateChanged) {
      sync.writeDramaState(t.drama.slug, t.drama.state);
      if (t.drama.state === "watched") {
        navigate("/", { replace: true });
      }
    }
  }

  function onNext() {
    if (!latestDrama || !ep) return;
    const t = markWatched(latestDrama, ep.index);
    setDrama(t.drama);
    if (t.episodeStateChanged) {
      sync.writeEpisodesSnapshot(t.drama.slug, episodesSnapshot(t.drama));
    }
    if (t.dramaStateChanged) {
      sync.writeDramaState(t.drama.slug, t.drama.state);
    }
    const nextEp = t.drama.episodes.find((e) => e.index === ep.index + 1);
    if (nextEp) {
      navigate(`/watch/${encodeURIComponent(t.drama.slug)}/${nextEp.index}`);
    } else {
      navigate("/", { replace: true });
    }
  }

  function onPrev() {
    if (!latestDrama || !ep) return;
    const prevEp = latestDrama.episodes.find((e) => e.index === ep.index - 1);
    if (!prevEp) return;
    navigate(`/watch/${encodeURIComponent(latestDrama.slug)}/${prevEp.index}`);
  }

  function onCommitOffset(seconds: number) {
    if (!latestDrama) return;
    const next = { ...latestDrama, subtitleOffset: seconds };
    setDrama(next);
    sync.writeSubtitleOffset(next.slug, seconds);
  }

  function onChangeOffset(seconds: number) {
    if (!latestDrama) return;
    setDrama({ ...latestDrama, subtitleOffset: seconds });
  }

  const hasPrev = ep.index > 1;
  const hasNext = latestDrama!.episodes.some((e) => e.index === ep.index + 1);
  const offset = latestDrama!.subtitleOffset ?? 0;
  const timeMs = Math.floor(controls.getCurrentTime() * 1000);
  const line = activeCaption(timeMs, offset * 1000)?.text ?? "";

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-video overflow-hidden rounded-lg border border-border bg-black">
        <div ref={containerRef} className="h-full w-full" />
        {line ? <SubtitleOverlay line={line} /> : null}
        <Overlay
          onPrev={onPrev}
          onNext={onNext}
          onToggleWatched={onToggleWatched}
          hasPrev={hasPrev}
          hasNext={hasNext}
          isWatched={ep.state === "watched"}
        />
      </div>
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="zh truncate font-display text-xl text-text">
            {latestDrama!.title}
            <span className="ml-2 text-text-muted">
              · Episode {ep.index}
            </span>
          </h1>
          {ep.title ? (
            <p className="truncate text-sm text-text-dim">{ep.title}</p>
          ) : null}
        </div>
        <OffsetControl
          value={offset}
          onChange={onChangeOffset}
          onCommit={onCommitOffset}
        />
      </div>
    </div>
  );
}
