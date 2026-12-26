import { cn } from "@/utils/utils";

/**
 * Reusable page-header section with a large title, optional description,
 * inline actions and an optional right-aligned aside.
 */
export default function PageHero({
  title,
  description,
  aside,
  asideFooter,
  /** JSX rendered inline with the title (e.g. Favorite + Compare buttons). */
  actions,
  className = "",
}) {
  return (
    <div className={cn("pb-4", className)}>
      {/* Title row: name + inline actions left, score/aside right */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <h1 className="text-3xl font-semibold text-ink sm:text-4xl">{title}</h1>
          {actions ? (
            <div className="flex shrink-0 items-center gap-2">{actions}</div>
          ) : null}
        </div>

        {aside ? (
          <div className="shrink-0 sm:text-right">
            {aside}
            {asideFooter ? (
              <div className="mt-1.5 text-xs text-slate-500">{asideFooter}</div>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Description — full width, tighter */}
      {description ? (
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-slate-500 sm:text-lg">
          {description}
        </p>
      ) : null}
    </div>
  );
}
