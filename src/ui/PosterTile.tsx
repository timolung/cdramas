import { useState } from "react";

type Props = {
  poster: string;
  title: string;
  alt?: string;
};

export function PosterTile({ poster, title, alt }: Props) {
  const [failed, setFailed] = useState(false);
  const initial = title.slice(0, 1);

  return (
    <div
      className="group aspect-video overflow-hidden rounded-md border border-border bg-surface transition-[transform,border-color,box-shadow] duration-[var(--duration-base)] ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-border-hover hover:shadow-[var(--shadow-md)]"
    >
      {!failed && poster ? (
        <img
          src={poster}
          alt={alt ?? title}
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center font-display text-4xl text-text-dim">
          {initial}
        </div>
      )}
    </div>
  );
}
