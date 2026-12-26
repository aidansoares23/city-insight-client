import { useEffect, useRef } from "react";
import { setBarTitle, useBarTitle } from "@/state/barTitle";
import { cn } from "@/utils/utils";

/** The app scrolls inside the box around #main, not the window (see Layout). */
const scroller = () => document.getElementById("main")?.parentElement ?? null;

/**
 * Put this right after a page's heading. Once the heading scrolls away above, the top bar
 * shows `title`, so you always know which city you're looking at.
 */
export function BarTitle({ title }) {
  const ref = useRef(null);
  useEffect(() => {
    // The tall bottom margin counts everything below the screen as "in view", so this also
    // fires when a link jumps straight past the heading.
    const observer = new IntersectionObserver(
      ([entry]) => setBarTitle(entry.isIntersecting ? null : title),
      { root: scroller(), rootMargin: "0px 0px 100000px 0px" },
    );
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      setBarTitle(null);
    };
  }, [title]);
  return <div ref={ref} aria-hidden="true" />;
}

function backToTop() {
  const smooth = !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  scroller()?.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
  // The button goes away at the top, so hand keyboard focus to the page.
  document.getElementById("main")?.focus({ preventScroll: true });
}

/** The top bar's side of it: the current title, which takes you back to the top. */
export function BarTitleButton({ className }) {
  const title = useBarTitle();
  if (!title) return null;
  return (
    <button
      type="button"
      onClick={backToTop}
      aria-label={`${title}, back to top`}
      className={cn(
        "h-11 min-w-0 truncate rounded-xl text-left text-[19px] font-semibold tracking-[-0.02em] text-ink",
        "outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]",
        "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-200",
        className,
      )}
    >
      {title}
    </button>
  );
}
