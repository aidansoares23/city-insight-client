import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { regionBlurb, regionFacts, regionTab } from "@/lib/browse";
import { cn } from "@/utils/utils";

const NAVBAR_HEIGHT = 64;
const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Scrolls a row sideways (never the page) so its active item isn't hidden off an edge. */
function useActiveInView(scroller, items, active) {
  useEffect(() => {
    const el = scroller.current;
    const item = items.current.get(active);
    if (!el || !item) return;
    const pad = 32;
    const left = item.offsetLeft - pad;
    const right = item.offsetLeft + item.offsetWidth + pad - el.clientWidth;
    const target = el.scrollLeft > left ? left : el.scrollLeft < right ? right : null;
    if (target != null)
      el.scrollTo({
        left: target,
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
  }, [scroller, items, active]);
}

/** True once the element has scrolled up under the navbar. */
function useScrolledPast(ref) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => setPast(!entry.isIntersecting && entry.boundingClientRect.top < NAVBAR_HEIGHT),
      { rootMargin: `-${NAVBAR_HEIGHT}px 0px 0px 0px` },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return past;
}

const setRef = (ref, key) => (node) => (node ? ref.current.set(key, node) : ref.current.delete(key));

/**
 * Region navigation. In the page: the regions as large chips, each with its
 * city count, the main way into Explore. Once they scroll away, a small
 * floating pill of the same regions fades in under the navbar, so you can
 * change region from anywhere.
 */
export function RegionPicker({ regions, counts, total, active, onChange }) {
  const picker = useRef(null);
  const pillScroller = useRef(null);
  const pillItems = useRef(new Map());
  const floating = useScrolledPast(picker);
  useActiveInView(pillScroller, pillItems, active);

  const items = [
    { value: "", label: "All regions", short: "All", count: total },
    ...regions.map((r) => ({ value: r, label: r, short: regionTab(r), count: counts.get(r) ?? 0 })),
  ];

  return (
    <>
      {/* One sideways row on phones (bleeding to the panel's edges), wrapped from sm up. */}
      <div
        ref={picker}
        role="group"
        aria-label="Region"
        className="-mx-5 flex gap-2 overflow-x-auto px-5 scrollbar-none sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
      >
        {items.map(({ value, label, count }) => (
          <button
            key={label}
            type="button"
            onClick={() => onChange(value)}
            aria-pressed={active === value}
            className={cn(
              "inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm transition sm:text-[15px]",
              active === value
                ? "border-ink bg-ink text-white"
                : "border-line bg-white text-ink hover:border-slate-300 hover:shadow-sm",
            )}
          >
            {label}
            <span className={cn("text-xs tabular-nums", active === value ? "text-white/60" : "text-slate-500")}>
              {count}
            </span>
          </button>
        ))}
      </div>

      {/* The floating pill: hidden (and out of the tab order) until the chips scroll away. */}
      <div
        inert={!floating}
        className={cn(
          "fixed inset-x-0 top-[76px] z-40 flex justify-center px-4 transition duration-300 ease-out motion-reduce:transition-none",
          floating ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0",
        )}
      >
        <div
          ref={pillScroller}
          role="group"
          aria-label="Region"
          className="flex max-w-full gap-0.5 overflow-x-auto rounded-full border border-line/80 bg-white/90 p-1 shadow-lg shadow-slate-900/10 backdrop-blur-xl scrollbar-none"
        >
          {items.map(({ value, short }) => (
            <button
              key={short}
              ref={setRef(pillItems, value)}
              type="button"
              onClick={() => onChange(value)}
              aria-pressed={active === value}
              className={cn(
                "shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] transition-colors",
                active === value ? "bg-ink text-white" : "text-slate-600 hover:bg-slate-100 hover:text-ink",
              )}
            >
              {short}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

function SeeAll({ count, onClick, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-line px-4 text-sm font-medium text-ink transition-colors hover:border-slate-300 hover:bg-canvas",
        className,
      )}
    >
      See all {count}
      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </button>
  );
}

/**
 * One region on the overview: its name, where it is, a facts line, then a
 * preview of its cities (passed as children) and a way into the rest. As
 * search results (`compact`), just a smaller name over the matches: the
 * facts would describe the matches, not the region.
 */
export function RegionChapter({ region, cities, shown, onOpen, compact = false, children }) {
  const hidden = cities.length - shown;
  const id = `region-${region.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  const blurb = regionBlurb(region);
  return (
    <section aria-labelledby={id}>
      <div className={compact ? "mb-4" : "mb-6"}>
        <div className="flex items-center justify-between gap-6">
          <h2
            id={id}
            className={cn("font-semibold tracking-tight text-ink", compact ? "text-xl" : "text-2xl sm:text-[1.75rem]")}
          >
            <button
              type="button"
              onClick={onOpen}
              className="text-left underline-offset-[6px] decoration-sky-soft decoration-2 hover:underline"
            >
              {region}
            </button>
          </h2>
          {hidden > 0 && <SeeAll count={cities.length} onClick={onOpen} className="hidden sm:inline-flex" />}
        </div>
        {!compact && (
          <>
            {blurb && <p className="mt-1.5 max-w-2xl text-pretty text-slate-600">{blurb}</p>}
            <p className="mt-1.5 text-sm text-slate-500 tabular-nums">{regionFacts(cities)}</p>
          </>
        )}
      </div>
      {children}
      {hidden > 0 && <SeeAll count={cities.length} onClick={onOpen} className="mt-6 w-full sm:hidden" />}
    </section>
  );
}

/** The header of a single region's page: bigger name, where it is, its facts. */
export function RegionIntro({ region, cities }) {
  const blurb = regionBlurb(region);
  return (
    <header className="mb-8">
      <h2 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{region}</h2>
      {blurb && <p className="mt-2 max-w-2xl text-pretty text-lg leading-relaxed text-slate-600">{blurb}</p>}
      <p className="mt-2 text-sm text-slate-500 tabular-nums">{regionFacts(cities)}</p>
    </header>
  );
}

/** Previous / next region at the bottom of a region, for touring the state in order. */
export function RegionPager({ regions, region, onChange }) {
  const i = regions.indexOf(region);
  const prev = i > 0 ? regions[i - 1] : null;
  const next = i >= 0 && i < regions.length - 1 ? regions[i + 1] : null;
  if (!prev && !next) return null;
  const link = (target, dir) => (
    <button
      type="button"
      onClick={() => onChange(target)}
      className={cn("group flex flex-col gap-1", dir === "next" ? "items-end text-right" : "items-start text-left")}
    >
      <span className="eyebrow">{dir === "next" ? "Next region" : "Previous region"}</span>
      <span className="inline-flex items-center gap-1.5 text-lg font-semibold text-ink">
        {dir === "prev" && (
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none" />
        )}
        <span className="underline-offset-4 decoration-sky-soft decoration-2 group-hover:underline">{target}</span>
        {dir === "next" && (
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
        )}
      </span>
    </button>
  );
  return (
    <nav aria-label="More regions" className="mt-16 flex justify-between gap-6 border-t border-line pt-6">
      {prev ? link(prev, "prev") : <span />}
      {next ? link(next, "next") : <span />}
    </nav>
  );
}
