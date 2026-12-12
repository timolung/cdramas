import { useState } from "react";
import { useLookup } from "../lookup/useLookup.ts";
import type { Segment } from "../lookup/tokenize.ts";
import type { LookupResult } from "../data/types.ts";

type Props = {
  line: string;
};

type Popover = {
  token: string;
  result: LookupResult | null;
};

export function SubtitleOverlay({ line }: Props) {
  const { lookup, tokenize } = useLookup();
  const [popover, setPopover] = useState<Popover | null>(null);

  const segs: Segment[] = tokenize(line);

  function onTokenTap(token: string) {
    setPopover({ token, result: lookup(token) });
  }

  return (
    <>
      <div
        className="pointer-events-auto absolute inset-x-0 bottom-20 z-20 flex flex-wrap justify-center gap-y-1 px-6 text-center"
        onClick={(e) => {
          // Clicks on the backdrop (not on a token) dismiss the popover.
          if (e.target === e.currentTarget) setPopover(null);
        }}
      >
        <div className="rounded-md bg-bg/80 px-3 py-2 backdrop-blur">
          {segs.map((seg, i) =>
            seg.kind === "token" ? (
              <button
                key={i}
                type="button"
                onClick={() => onTokenTap(seg.text)}
                className="zh inline-block text-xl text-text transition-colors duration-[var(--duration-fast)] hover:text-accent"
              >
                {seg.text}
              </button>
            ) : (
              <span key={i} className="zh inline-block text-xl text-text">
                {seg.text}
              </span>
            ),
          )}
        </div>
      </div>
      {popover ? (
        <div className="pointer-events-auto absolute inset-x-0 bottom-40 z-30 flex justify-center px-6">
          <div className="min-w-[14rem] max-w-sm rounded-md border border-border bg-surface p-3 text-left shadow-[var(--shadow-md)]">
            <div className="flex items-baseline justify-between gap-3">
              <span className="zh text-2xl text-text">{popover.token}</span>
              <button
                type="button"
                onClick={() => setPopover(null)}
                className="text-sm text-text-dim hover:text-text"
                aria-label="Close"
              >
                close
              </button>
            </div>
            {popover.result ? (
              <>
                <p className="mt-1 text-sm text-text-muted">
                  {popover.result.pinyin}
                  {popover.result.hsk !== null ? (
                    <span className="ml-2 rounded-sm bg-accent-bg px-1 py-0.5 text-xs text-accent-fg">
                      HSK {popover.result.hsk}
                    </span>
                  ) : null}
                </p>
                <ul className="mt-2 list-inside list-disc text-sm text-text">
                  {popover.result.gloss.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-2 text-sm text-text-dim">no definition found</p>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
