import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MapPin } from "lucide-react";
import CityCard from "@/components/city/CityCard";
import CitySearch from "@/components/city/CitySearch";
import { FLOATING_PINS } from "@/lib/floating-pins";
import { CITIES_WITH_PHOTOS } from "@/lib/city-photos";
import { fetchAllCities, prettyCityFromSlug } from "@/lib/cities";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useAiStatus } from "@/hooks/useAiStatus";
import { pickFeatured } from "@/lib/browse";

const FEATURED_COUNT = 8;

/** A few drifting city pins behind the hero (a brand motif; kept sparse). */
function FloatingCityPins() {
  return (
    <div className="pointer-events-none absolute inset-0 hidden sm:block" aria-hidden="true">
      {FLOATING_PINS.slice(0, 10).map(({ name, left, top, anim, delay, dur }) => (
        <div
          key={name}
          className="home-pin absolute flex items-center gap-1 whitespace-nowrap rounded-full border border-sky-soft bg-white/80 px-2.5 py-1 text-xs font-medium text-sky-deep select-none"
          style={{
            left,
            top,
            animationName: `homePin${anim}`,
            animationDuration: dur,
            animationTimingFunction: "ease-in-out",
            animationDelay: delay,
            animationIterationCount: "infinite",
            animationFillMode: "backwards",
          }}
        >
          <MapPin className="h-3 w-3 shrink-0" />
          {name}
        </div>
      ))}
    </div>
  );
}

/** One quiet "way in" row: title, a sentence, an arrow. */
function WayIn({ to, title, children }) {
  return (
    <Link
      to={to}
      className="group flex items-start justify-between gap-6 border-t border-line py-6 outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]"
    >
      <div>
        <h3 className="text-lg font-semibold text-ink">{title}</h3>
        <p className="mt-1 max-w-md text-[15px] leading-relaxed text-slate-500">{children}</p>
      </div>
      <span className="mt-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-ink transition-colors group-hover:border-ink group-hover:bg-ink group-hover:text-white">
        <ArrowRight className="h-4 w-4" />
      </span>
    </Link>
  );
}

export default function Home() {
  usePageTitle(null);
  const { ask } = useAiStatus();
  const [cities, setCities] = useState([]);

  useEffect(() => {
    let alive = true;
    fetchAllCities()
      .then((list) => alive && setCities(list))
      .catch(() => {}); // the page still works without the list (tiles fall back to slugs)
    return () => {
      alive = false;
    };
  }, []);

  const featured = useMemo(() => {
    const bySlug = new Map(cities.map((c) => [c.slug, c]));
    const known = cities.length ? CITIES_WITH_PHOTOS.filter((s) => bySlug.has(s)) : CITIES_WITH_PHOTOS;
    return pickFeatured(known, FEATURED_COUNT).map((slug) => {
      if (bySlug.has(slug)) return bySlug.get(slug);
      const [name, state] = prettyCityFromSlug(slug).split(", ");
      return { slug, name, state };
    });
  }, [cities]);

  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="relative z-20 -mx-4 overflow-visible px-4 pb-16 pt-10 sm:-mx-6 sm:px-6 sm:pt-16 lg:-mx-10 lg:px-10">
        <FloatingCityPins />
        <div className="relative mx-auto max-w-2xl text-center">
          <p className="home-enter-1 eyebrow">{cities.length || 100}+ California cities</p>
          <h1 className="home-enter-2 mt-4 text-4xl font-semibold leading-[1.08] text-ink sm:text-6xl">
            Find a city that
            <br />
            feels like home.
          </h1>
          <p className="home-enter-3 mx-auto mt-5 max-w-lg text-lg leading-relaxed text-slate-500">
            Real numbers on rent, safety and air, alongside what the people who live
            there actually say.
          </p>
          <CitySearch cities={cities} className="home-enter-4 mx-auto mt-8 max-w-xl text-left" />
        </div>
      </section>

      {/* Photo browse */}
      <section aria-labelledby="wander-title" className="home-enter-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 id="wander-title" className="text-2xl font-semibold text-ink">
              Have a look around
            </h2>
            <p className="mt-1 text-slate-500">A few cities to start with. New ones every day.</p>
          </div>
          <Link
            to="/cities"
            className="group hidden shrink-0 items-center gap-1 text-sm font-medium text-ink sm:inline-flex"
          >
            See all cities
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-7 sm:gap-x-5 lg:grid-cols-4">
          {featured.map((city, i) => (
            <CityCard key={city.slug} city={city} eager={i < 4} />
          ))}
        </div>

        <Link
          to="/cities"
          className="mt-8 inline-flex items-center gap-1 text-sm font-medium text-ink sm:hidden"
        >
          See all cities <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      {/* Ways in */}
      <section aria-labelledby="ways-title" className="home-enter-6 mt-20 grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h2 id="ways-title" className="text-2xl font-semibold text-ink">
            Not sure where to start?
          </h2>
          <p className="mt-2 max-w-sm text-slate-500">
            Pick whichever feels easiest. You can always wander back here.
          </p>
        </div>
        <div className="border-b border-line">
          <WayIn to="/quiz" title="Answer a few questions">
            Tell us what matters to you and City Match suggests places that fit.
          </WayIn>
          <WayIn to="/compare" title="Put two cities side by side">
            Rent, safety, air and reviews for up to four cities at once.
          </WayIn>
          {ask ? (
            <WayIn to="/ask" title="Just ask">
              “Where’s affordable and walkable near the coast?” Ask in plain words.
            </WayIn>
          ) : (
            <WayIn to="/cities" title="Browse every city">
              A picture grid of every city, with a map if you prefer.
            </WayIn>
          )}
        </div>
      </section>
    </div>
  );
}
