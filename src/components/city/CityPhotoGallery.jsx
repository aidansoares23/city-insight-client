import { useState, useEffect, useCallback, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getCityPhotos } from "@/lib/city-photos";
import { Button } from "@/components/ui/Button.jsx";
import { PhotoCredit } from "@/components/city/CityImage";

const AUTO_SCROLL_MS = 4000;
/**
 * How far below the screen the gallery is when its photos start downloading. Keep it under
 * about 500px: on a phone the gallery starts that close, until the sections above it load.
 */
const LOAD_AHEAD = "300px";

/**
 * A city's photos as a slideshow. The slides are stacked in one spot, so the browser can't
 * lazy-load the hidden ones: only slides already shown, the current one and the next are
 * rendered, and each photo downloads when it's about to be needed.
 */
export default function CityPhotoGallery({ slug }) {
  const photos = getCityPhotos(slug);
  // `seen` slides stay rendered so they can fade out.
  const [{ index, seen }, setSlide] = useState({ index: 0, seen: [0] });
  const frameRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [near, setNear] = useState(false);
  const [paused, setPaused] = useState(false);
  // Once someone picks a photo themselves, the slideshow stops for good. It never
  // starts for people who ask for reduced motion.
  const [stopped, setStopped] = useState(() =>
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches),
  );

  const goTo = useCallback(
    (pick) =>
      setSlide((s) => {
        const next = pick(s.index);
        return { index: next, seen: s.seen.includes(next) ? s.seen : [...s.seen, next] };
      }),
    [],
  );
  const step = useCallback(
    (by) => goTo((i) => (i + by + photos.length) % photos.length),
    [goTo, photos.length],
  );
  const choose = (change) => {
    setStopped(true);
    change();
  };

  // Photos wait until the visitor scrolls near. Browsers start `loading="lazy"` images thousands
  // of pixels early on slow connections, where they held up the banner. Pages scroll inside
  // Layout's own box, which scrollMargin covers (rootMargin doesn't); a browser without it
  // loads them once the gallery is on screen.
  useEffect(() => {
    if (!frameRef.current) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { scrollMargin: LOAD_AHEAD },
    );
    observer.observe(frameRef.current);
    return () => observer.disconnect();
  }, []);

  // Advance only while on screen: otherwise every photo would be "seen" (and download)
  // before the visitor scrolls down to the gallery.
  useEffect(() => {
    if (!frameRef.current) return undefined;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(frameRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || paused || stopped || photos.length <= 1) return;
    const id = setInterval(() => step(1), AUTO_SCROLL_MS);
    return () => clearInterval(id);
  }, [visible, paused, stopped, step, photos.length]);

  // CityDetail only renders the gallery for cities that have photos.
  if (!photos.length) return null;

  const nextIndex = (index + 1) % photos.length;
  const isRendered = (i) => near && (i === index || i === nextIndex || seen.includes(i));

  return (
    <div>
      <div
        ref={frameRef}
        className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-ink sm:aspect-[16/9]"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        {photos.map(({ src }, i) => isRendered(i) && (
          <div
            key={src}
            className="absolute inset-0 transition-opacity duration-700"
            style={{ opacity: i === index ? 1 : 0 }}
          >
            <img
              src={src}
              alt=""
              className="absolute inset-0 h-full w-full object-cover scale-110 blur-2xl"
              decoding="async"
            />
            <div className="absolute inset-0 bg-black/30" />
            <img
              src={src}
              alt=""
              className="absolute inset-0 h-full w-full object-contain"
              decoding="async"
            />
          </div>
        ))}

        {/* Prev / Next */}
        {photos.length > 1 ? (
          <>
            <div className="absolute left-3 top-1/2 -translate-y-1/2">
              <Button
                size="icon-sm"
                variant="secondary"
                className="h-10 w-10 bg-white/80 shadow-sm hover:bg-white sm:h-8 sm:w-8"
                onClick={() => choose(() => step(-1))}
                aria-label="Previous photo"
              >
                <ChevronLeft />
              </Button>
            </div>
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <Button
                size="icon-sm"
                variant="secondary"
                className="h-10 w-10 bg-white/80 shadow-sm hover:bg-white sm:h-8 sm:w-8"
                onClick={() => choose(() => step(1))}
                aria-label="Next photo"
              >
                <ChevronRight />
              </Button>
            </div>
          </>
        ) : null}

        {/* Dot indicators */}
        {photos.length > 1 ? (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 items-center">
            {photos.map((_, i) => (
              <button
                key={i}
                className={[
                  "h-1.5 rounded-full transition-all duration-300",
                  i === index ? "w-5 bg-white" : "w-1.5 bg-white/50",
                ].join(" ")}
                type="button"
                onClick={() => choose(() => goTo(() => i))}
                aria-label={`Go to photo ${i + 1}`}
                aria-current={i === index ? "true" : undefined}
              />
            ))}
          </div>
        ) : null}
      </div>
      <PhotoCredit credit={photos[index]?.credit} className="mt-2 text-right" />
    </div>
  );
}
