import { useState, useEffect, useRef } from "react";
import { cn } from "@/utils/utils";
import { Link } from "react-router-dom";
import { ChevronLeft } from "lucide-react";

/**
 * Reusable in-page jump navigation bar, sticky just below the navbar.
 *
 * Render it as a direct child of the page (not inside its own wrapper): a sticky
 * element only stays pinned within its parent. Pass spacing through `className`.
 * The highlighted tab is the last section whose top has passed a third of the way
 * down the scroll area, or the last section once the page is scrolled to the end.
 *
 * @param {{ href: string, label: string }[]} items
 * @param {{ to?: string, onClick?: () => void, label: string }} [backLink]
 * @param {string} [className] - spacing from the page, e.g. "mt-8"
 */
export default function PageNav({ items = [], backLink, label = "Jump to:", className }) {
  const ids = items.map(({ href }) => href.replace("#", ""));
  const idsKey = ids.join(" ");
  const [active, setActive] = useState(ids[0] ?? "");
  const navRef = useRef(null);
  // After a tab is tapped, keep it highlighted while the jump settles.
  const holding = useRef(null);

  useEffect(() => {
    const sections = idsKey.split(" ");
    if (!sections[0]) return;
    const scroller = scrollParent(navRef.current);
    const target = scroller === document.documentElement ? window : scroller;
    let frame = 0;

    function update() {
      frame = 0;
      if (holding.current) return;
      const box = scroller === document.documentElement
        ? { top: 0, height: window.innerHeight }
        : scroller.getBoundingClientRect();
      const atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
      // At the very bottom the last section wins, even when it's too short to reach the line.
      if (atBottom) return setActive(sections[sections.length - 1]);
      const line = box.top + box.height / 3;
      let current = sections[0];
      for (const id of sections) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      setActive(current);
    }

    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    target.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      target.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
      clearTimeout(holding.current);
    };
  }, [idsKey]);

  // On phones the tabs scroll sideways: keep the highlighted one in view. Moves only
  // the tab bar (scrollIntoView would also move the page).
  useEffect(() => {
    const nav = navRef.current;
    const link = nav?.querySelector("[aria-current]");
    if (!link || nav.scrollWidth <= nav.clientWidth) return;
    const left = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
    nav.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [active]);

  function choose(id) {
    clearTimeout(holding.current);
    holding.current = setTimeout(() => (holding.current = null), 700);
    setActive(id);
  }

  if (!items.length) return null;

  return (
    <nav
      ref={navRef}
      aria-label="Page sections"
      className={cn(
        // Phones: a full-width strip pinned under the navbar, so no content shows above it.
        // From sm: a floating pill.
        "sticky top-0 z-10 -mx-4 mb-8 flex items-center gap-0.5 overflow-x-auto border-b border-line/80 bg-white/95 px-3 py-1.5 scrollbar-none backdrop-blur-xl",
        "sm:top-3 sm:mx-0 sm:w-fit sm:max-w-full sm:rounded-full sm:border sm:bg-white/95 sm:px-1.5 sm:shadow-sm sm:shadow-slate-900/5",
        className,
      )}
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
            onClick={() => choose(id)}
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

/** The nearest scrolling ancestor; the app scrolls inside its layout, not the window. */
function scrollParent(el) {
  for (let node = el?.parentElement; node; node = node.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(node).overflowY)) return node;
  }
  return document.documentElement;
}
