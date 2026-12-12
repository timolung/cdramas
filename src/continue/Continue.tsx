import { Link } from "react-router-dom";
import { PosterTile } from "../ui/PosterTile.tsx";
import { useDramas } from "../data/useDramas.ts";
import type { Drama, Episode } from "../data/types.ts";

function resumeEpisode(drama: Drama): Episode {
  return (
    drama.episodes.find((e) => e.state === "watching") ??
    drama.episodes.find((e) => e.state !== "watched") ??
    drama.episodes[0]
  );
}

function recencyKey(drama: Drama): string {
  return drama.updatedAt ?? "";
}

function formatSeconds(seconds: number | undefined): string {
  if (!seconds || seconds < 1) return "";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function Continue() {
  const dramas = useDramas()
    .filter((d) => d.state === "watching")
    .sort((a, b) => recencyKey(b).localeCompare(recencyKey(a)));

  if (dramas.length === 0) {
    return (
      <p className="py-24 text-center text-text-muted">
        Nothing in progress.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-4">
      {dramas.map((drama) => {
        const ep = resumeEpisode(drama);
        const ts = formatSeconds(ep.resumeSeconds);
        return (
          <li key={drama.slug}>
            <Link
              to={`/watch/${encodeURIComponent(drama.slug)}/${ep.index}`}
              className="flex gap-4 rounded-md border border-border bg-surface p-3 transition-colors duration-[var(--duration-base)] hover:border-border-hover"
            >
              <div className="w-40 shrink-0">
                <PosterTile poster={drama.poster} title={drama.title} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="zh text-base font-medium leading-snug text-text">
                  {drama.title}
                </h2>
                {drama.titleEn ? (
                  <p className="text-sm text-text-muted">{drama.titleEn}</p>
                ) : null}
                <p className="mt-1 text-sm text-text-dim">
                  Episode {ep.index}
                  {ep.title ? ` · ${ep.title}` : ""}
                  {ts ? ` · resume ${ts}` : ""}
                </p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
