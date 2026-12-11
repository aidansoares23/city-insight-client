import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft } from "lucide-react";

/**
 * Reusable in-page jump navigation bar.
 * Sticky below the navbar, with active-section highlighting via IntersectionObserver.
 *
 * @param {{ href: string, label: string }[]} items
 * @param {{ to?: string, onClick?: () => void, label: string }} [backLink]
 */
export default function PageNav({ items = [], backLink, label = "Jump to:" }) {
  const [active, setActive] = useState(
    () => items[0]?.href?.replace("#", "") ?? "",
  );

  useEffect(() => {
    if (!items.length) return;

    const ids = items.map(({ href }) => href.replace("#", ""));

    const observer = new IntersectionObserver(
      (entries) => {
        // Pick the topmost intersecting entry
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length) setActive(visible[0].target.id);
      },
      { rootMargin: "-15% 0px -70% 0px", threshold: 0 },
    );

    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [items]);

  if (!items.length) return null;

  return (
    <nav
      aria-label="Page sections"
      className="sticky top-3 z-10 mb-8 flex w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-line/80 bg-white/85 px-1.5 py-1.5 shadow-sm shadow-slate-900/5 scrollbar-none backdrop-blur-xl"
    >
      {backLink && (
        <>
          {backLink.to ? (
            <Link
              to={backLink.to}
              className="group mr-1 inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <ChevronLeft className="h-3.5 w-3.5 transition group-hover:-translate-x-0.5" />
              {backLink.label}
            </Link>
          ) : (
            <button
              type="button"
              onClick={backLink.onClick}
              className="group mr-1 inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <ChevronLeft className="h-3.5 w-3.5 transition group-hover:-translate-x-0.5" />
              {backLink.label}
            </button>
          )}
          <div className="mx-0.5 h-4 w-px shrink-0 bg-slate-200" />
        </>
      )}
      {label ? (
        <span className="ml-2 mr-1 shrink-0 text-xs font-medium text-slate-500 select-none">
          {label}
        </span>
      ) : null}
      {items.map(({ href, label }) => {
        const id = href.replace("#", "");
        const isActive = active === id;
        return (
          <a
            key={href}
            href={href}
            aria-current={isActive ? "location" : undefined}
            className={[
              "shrink-0 rounded-full px-3 py-2 text-[13px] sm:py-1.5 font-medium transition-colors duration-150",
              isActive
                ? "bg-ink text-white"
                : "text-slate-600 hover:bg-canvas hover:text-ink",
            ].join(" ")}
          >
            {label}
          </a>
        );
      })}
    </nav>
  );
}
