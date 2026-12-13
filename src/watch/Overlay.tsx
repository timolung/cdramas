import { useCallback, useEffect, useRef, useState } from "react";
import { OffsetControl } from "./OffsetControl.tsx";

type Props = {
  onPrev: () => void;
  onNext: () => void;
  onToggleWatched: () => void;
  hasPrev: boolean;
  hasNext: boolean;
  isWatched: boolean;
  subtitleOffset: number;
  onChangeOffset: (seconds: number) => void;
  onCommitOffset: (seconds: number) => void;
};

const IDLE_MS = 1800;

export function Overlay({
  onPrev,
  onNext,
  onToggleWatched,
  hasPrev,
  hasNext,
  isWatched,
  subtitleOffset,
  onChangeOffset,
  onCommitOffset,
}: Props) {
  const [visible, setVisible] = useState(true);
  const timerRef = useRef<number | null>(null);

  const bump = useCallback(() => {
    setVisible(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setVisible(false), IDLE_MS);
  }, []);

  // Listen on document for mousemove. Events inside the YouTube iframe are
  // captured by the iframe, so a listener on the overlay div never fires
  // during playback; the document-level listener still gets every pointer
  // move that happens anywhere else on the page (including edges of the
  // iframe), which is more than enough to reveal controls when the owner
  // wants them.
  useEffect(() => {
    bump();
    const onMove = () => bump();
    document.addEventListener("mousemove", onMove);
    return () => {
      document.removeEventListener("mousemove", onMove);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [bump]);

  return (
    <div
      className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 bg-gradient-to-b from-bg/80 to-transparent p-3 transition-opacity duration-[var(--duration-base)]"
      style={{ opacity: visible ? 1 : 0, pointerEvents: visible ? "auto" : "none" }}
    >
      <button
        type="button"
        onClick={onPrev}
        disabled={!hasPrev}
        className="rounded-md border border-border bg-bg/70 px-3 py-1.5 text-sm text-text backdrop-blur hover:border-border-hover disabled:opacity-30"
      >
        Prev
      </button>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleWatched}
          className={
            "rounded-md border px-3 py-1.5 text-sm backdrop-blur " +
            (isWatched
              ? "border-accent-border bg-accent-bg text-accent-fg"
              : "border-border bg-bg/70 text-text hover:border-border-hover")
          }
        >
          {isWatched ? "Watched" : "Mark watched"}
        </button>
        <div className="rounded-md border border-border bg-bg/70 px-2 py-1 backdrop-blur">
          <OffsetControl
            value={subtitleOffset}
            onChange={onChangeOffset}
            onCommit={onCommitOffset}
          />
        </div>
      </div>
      <button
        type="button"
        onClick={onNext}
        disabled={!hasNext}
        className="rounded-md border border-border bg-bg/70 px-3 py-1.5 text-sm text-text backdrop-blur hover:border-border-hover disabled:opacity-30"
      >
        Next
      </button>
    </div>
  );
}
