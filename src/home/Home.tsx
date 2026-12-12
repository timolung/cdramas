import { Link } from "react-router-dom";
import { PosterTile } from "../ui/PosterTile.tsx";
import { useDramas } from "../data/useDramas.ts";
import type { Drama, Episode } from "../data/types.ts";

function firstPlayable(drama: Drama): Episode {
  return (
    drama.episodes.find((e) => e.state !== "watched") ?? drama.episodes[0]
  );
}

export function Home() {
  const dramas = useDramas().filter((d) => d.state !== "watched");

  if (dramas.length === 0) {
    return (
      <p className="py-24 text-center text-text-muted">
        No dramas yet. Add one to the sheet and run the sync workflow.
      </p>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {dramas.map((drama) => {
        const ep = firstPlayable(drama);
        return (
          <li key={drama.slug}>
            <Link
              to={`/watch/${encodeURIComponent(drama.slug)}/${ep.index}`}
              className="block"
            >
              <PosterTile poster={drama.poster} title={drama.title} />
              <div className="mt-2 flex items-start justify-between gap-2">
                <div>
                  <h2 className="zh text-base font-medium leading-snug text-text">
                    {drama.title}
                  </h2>
                  {drama.titleEn ? (
                    <p className="text-sm text-text-muted">{drama.titleEn}</p>
                  ) : null}
                </div>
                {drama.state === "watching" ? (
                  <span className="shrink-0 rounded-sm bg-accent-bg px-1.5 py-0.5 text-xs text-accent-fg">
                    watching
                  </span>
                ) : null}
              </div>
              {drama.description ? (
                <p className="mt-1 line-clamp-2 text-sm text-text-dim">
                  {drama.description}
                </p>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
