import { useCallback, useEffect, useRef, useState } from "react";

type Props = {
  onPrev: () => void;
  onNext: () => void;
  onToggleWatched: () => void;
  hasPrev: boolean;
  hasNext: boolean;
  isWatched: boolean;
};

const IDLE_MS = 1200;

export function Overlay({
  onPrev,
  onNext,
  onToggleWatched,
  hasPrev,
  hasNext,
  isWatched,
}: Props) {
  const [visible, setVisible] = useState(true);
  const timerRef = useRef<number | null>(null);

  const bump = useCallback(() => {
    setVisible(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setVisible(false), IDLE_MS);
  }, []);

  useEffect(() => {
    bump();
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [bump]);

  return (
    <div
      onMouseMove={bump}
      onPointerMove={bump}
      className="absolute inset-0 z-10 flex items-end justify-between gap-3 p-4 transition-opacity duration-[var(--duration-base)]"
      style={{ opacity: visible ? 1 : 0, pointerEvents: visible ? "auto" : "none" }}
    >
      <button
        type="button"
        onClick={onPrev}
        disabled={!hasPrev}
        className="rounded-md border border-border bg-bg/70 px-3 py-2 text-sm text-text backdrop-blur hover:border-border-hover disabled:opacity-30"
      >
        Prev
      </button>
      <button
        type="button"
        onClick={onToggleWatched}
        className={
          "rounded-md border px-3 py-2 text-sm backdrop-blur " +
          (isWatched
            ? "border-accent-border bg-accent-bg text-accent-fg"
            : "border-border bg-bg/70 text-text hover:border-border-hover")
        }
      >
        {isWatched ? "Watched" : "Mark watched"}
      </button>
      <button
        type="button"
        onClick={onNext}
        disabled={!hasNext}
        className="rounded-md border border-border bg-bg/70 px-3 py-2 text-sm text-text backdrop-blur hover:border-border-hover disabled:opacity-30"
      >
        Next
      </button>
    </div>
  );
}
