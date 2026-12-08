import Link from "next/link";
import type { Badge } from "@/lib/badges";

/** How many badge icons fit on the Home badges card; the rest become "+N". */
export const HOME_BADGES_SHOWN = 6;

/**
 * The badges card on Home (design A): won badges as shiny medals that pop in
 * (newest first), the badge you are closest to with its progress, and a
 * "See all" link. Tapping it opens all badges on My Page.
 */
export function HomeBadges({
  badges,
  titles,
  href,
  label,
  heading,
  seeAll,
}: {
  badges: Badge[];
  /** Translated badge names, same order as `badges` (shown on hover and read by screen readers). */
  titles: string[];
  href: string;
  label: string;
  /** "Badges · 3 earned" */
  heading: string;
  seeAll: string;
}) {
  if (badges.length === 0) return null;
  const shown = badges.slice(0, HOME_BADGES_SHOWN);
  const more = badges.length - shown.length;
  return (
    <div
      className="gzd-rise rounded-2xl bg-[#FFF9DB] p-3 ring-1 ring-[#FFE066]"
      style={{ animationDelay: "120ms" }}
      data-testid="home-badges-card"
    >
      <div className="flex items-center justify-between gap-2 text-sm font-bold text-ink">
        <span>🏅 {heading}</span>
        <Link
          href={href}
          className="text-xs font-semibold text-indigo hover:underline"
        >
          {seeAll} →
        </Link>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Link
          href={href}
          className="flex min-w-0 items-center gap-1.5 rounded-full transition active:scale-[0.97]"
          aria-label={`${label}: ${titles.join(", ")}`}
          data-testid="home-badges"
        >
          {shown.map((b, i) => (
            <span
              key={b.id}
              title={titles[i]}
              className={`gzd-medal flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-base shadow-sm ring-2 ring-white ${b.tone}`}
              style={{ animationDelay: `${300 + i * 110}ms` }}
              data-badge={b.id}
              aria-hidden
            >
              {b.emoji}
              {b.level && (
                <span className="absolute bottom-0 rounded-full bg-white px-1 text-[8px] font-bold leading-3 text-ink">
                  {b.level}
                </span>
              )}
            </span>
          ))}
          {more > 0 && (
            <span
              className="rounded-full bg-[#FFE066] px-1.5 text-xs font-bold leading-5 text-[#5C3B00]"
              aria-hidden
              data-testid="home-badges-more"
            >
              +{more}
            </span>
          )}
        </Link>
      </div>
    </div>
  );
}
