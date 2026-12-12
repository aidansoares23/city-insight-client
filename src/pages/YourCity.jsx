import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageHero from "@/components/layout/PageHero";
import PageSection from "@/components/layout/PageSection";
import CityImage from "@/components/city/CityImage";
import AskLocals from "@/components/reviews/AskLocals";
import ErrorMessage from "@/components/ui/ErrorMessage";
import { Loading } from "@/components/ui/Loading";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useApiResource } from "@/hooks/useApiResource";
import { fetchAllCities } from "@/lib/cities";
import { matchCities } from "@/lib/browse";
import { formatMiles } from "@/lib/nearby";
import { fetchQuestions } from "@/lib/questions";
import { usePersonal } from "@/auth/personal";
import {
  fetchMonthlyClimate,
  thisMonth,
  getaways,
  inSeason,
  monthWords,
} from "@/lib/yourCity";

/** Pick a home city: a search box with a short list of matches. */
function CityPicker({ cities, onPick, signed }) {
  const [query, setQuery] = useState("");
  const matches = useMemo(() => (query.trim() ? matchCities(cities, query).slice(0, 6) : []), [cities, query]);
  return (
    <div className="max-w-md">
      <label htmlFor="your-city-search" className="text-sm font-medium text-slate-700">
        Where do you live?
      </label>
      <input
        id="your-city-search"
        className="mt-2 h-12 w-full rounded-full border border-line bg-white px-5 text-[15px] text-ink outline-none focus:border-[hsl(var(--ring))] focus:ring-4 focus:ring-sky-wash"
        placeholder="Start typing a city"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoComplete="off"
      />
      {matches.length > 0 && (
        <ul className="mt-2 overflow-hidden rounded-2xl border border-line bg-white">
          {matches.map((c) => (
            <li key={c.slug}>
              <button type="button" onClick={() => onPick(c.slug)} className="block w-full px-5 py-3 text-left text-[15px] text-ink hover:bg-canvas">
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-slate-500">{signed ? "Saved to your account." : "Saved in this browser. Sign in to keep it everywhere."}</p>
    </div>
  );
}

function ThisMonth({ info, cityName }) {
  return (
    <div className="max-w-3xl">
      <p className="text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
        {info.words} in {cityName} this {info.month}.
      </p>
      <p className="mt-3 text-[17px] leading-relaxed text-slate-600">
        Highs usually around {info.high}°, lows near {info.low}°, {info.rainy} in the month. {info.nextLine} {info.niceLine}
      </p>
      <p className="mt-3 text-xs text-slate-500">Typical weather from NOAA's 1991–2020 climate normals, not a forecast.</p>
    </div>
  );
}

function GetawayCard({ g }) {
  return (
    <Link to={`/cities/${g.city.slug}`} className="group block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-4">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-sky-wash">
        <CityImage slug={g.city.slug} name={g.city.name} className="tile-photo" />
      </div>
      <div className="px-1 pt-3">
        <h3 className="truncate text-lg font-semibold tracking-tight text-ink decoration-sky-soft decoration-2 underline-offset-4 group-hover:underline">
          {g.city.name}
        </h3>
        <p className="text-sm text-slate-600">
          {monthWords(g.row)} · {formatMiles(g.miles)}
        </p>
        <p className="mt-1 text-sm leading-snug text-slate-500">{g.reason}</p>
        {g.matches?.length > 0 && (
          <p className="mt-1 text-sm font-medium leading-snug text-sky-deep">{g.matches.map((m) => m.text).join(" · ")}</p>
        )}
      </div>
    </Link>
  );
}

export default function YourCity() {
  usePageTitle("Your city");
  const { homeCity: slug, setHomeCity, interests, signedIn } = usePersonal();
  const monthIndex = new Date().getMonth();

  const citiesRes = useApiResource(fetchAllCities, [], { initial: [] });
  const climateRes = useApiResource(fetchMonthlyClimate, [], { initial: {} });
  const questionsRes = useApiResource(() => fetchQuestions(slug), [slug], { enabled: Boolean(slug), initial: [] });

  const cities = useMemo(() => citiesRes.data ?? [], [citiesRes.data]);
  const home = cities.find((c) => c.slug === slug) ?? null;
  const monthly = useMemo(() => climateRes.data ?? {}, [climateRes.data]);
  const info = home ? thisMonth(monthly[home.slug], monthIndex) : null;
  const trips = useMemo(
    () => (home ? getaways({ home, cities, monthly, monthIndex, interests }) : []),
    [home, cities, monthly, monthIndex, interests],
  );
  const farther = home ? inSeason(home.lat, home.lng, monthIndex) : [];
  const waiting = (questionsRes.data ?? []).filter((q) => !q.answers?.length).length;

  function pick(next) {
    setHomeCity(next).catch(() => {});
  }

  if (citiesRes.loading) return <Loading variant="page" />;
  if (citiesRes.error) return <ErrorMessage message="Could not load the city list. Please refresh to try again." />;

  if (!home) {
    return (
      <div className="space-y-10">
        <PageHero
          title="Your city"
          description="Already settled? Tell us where, and this page shows what the weather's doing this month, good day trips right now, and questions from people thinking of moving there."
        />
        <CityPicker cities={cities} onPick={pick} signed={signedIn} />
      </div>
    );
  }

  return (
    <div className="space-y-16">
      <PageHero
        title={home.name}
        description="Your city this month."
        actions={
          <button type="button" onClick={() => pick(null)} className="text-sm font-medium text-slate-500 underline-offset-4 hover:text-ink hover:underline">
            Change
          </button>
        }
        nav={[
          { href: "#this-month", label: "This month" },
          { href: "#getaways", label: "Day trips" },
          { href: "#questions", label: waiting ? `Questions (${waiting})` : "Questions" },
        ]}
      />

      <section id="this-month" aria-label="This month" className="scroll-mt-24">
        <div className="grid items-center gap-8 lg:grid-cols-[1fr_minmax(0,420px)]">
          {info ? <ThisMonth info={info} cityName={home.name} /> : <p className="text-slate-600">No weather records for {home.name} yet.</p>}
          <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-sky-wash">
            <CityImage slug={home.slug} name={home.name} size="large" className="h-full w-full object-cover" eager />
          </div>
        </div>
      </section>

      <PageSection
        id="getaways"
        title="Day trips this month"
        subtitle={`Places within about 150 miles where ${info?.month ?? "this month"}'s weather is at its best${interests.length ? ", leaning toward what you like" : ""}.`}
        aside={
          <Link to="/account#interests" className="text-sm font-medium text-slate-500 underline-offset-4 hover:text-ink hover:underline">
            {interests.length ? "Edit interests" : "Pick interests"}
          </Link>
        }
      >
        {trips.length ? (
          <div className="grid grid-cols-2 gap-x-5 gap-y-8 lg:grid-cols-3">
            {trips.map((g) => (
              <GetawayCard key={g.city.slug} g={g} />
            ))}
          </div>
        ) : (
          <p className="text-slate-600">No cities we cover are within a day trip of {home.name}.</p>
        )}
        {farther.length > 0 && (
          <p className="mt-8 text-sm text-slate-600">
            Farther out:{" "}
            {farther.map((p, i) => (
              <span key={p.name}>
                {i > 0 && " · "}
                {p.kind}: <span className="font-medium text-ink">{p.short ?? p.name}</span>{" "}
                <span className="tabular-nums">{formatMiles(p.miles)}</span>
              </span>
            ))}
          </p>
        )}
      </PageSection>

      <PageSection
        id="questions"
        title={`Questions about ${home.name}`}
        subtitle="From people thinking of moving here. Answer what you know; one good sentence helps."
      >
        {questionsRes.loading ? (
          <Loading />
        ) : questionsRes.error ? (
          <ErrorMessage message="Couldn't load questions." />
        ) : questionsRes.data?.length ? (
          <AskLocals
            slug={home.slug}
            cityName={home.name}
            questions={questionsRes.data}
            onQuestionsChange={questionsRes.setData}
            showAsk={false}
          />
        ) : (
          <p className="max-w-2xl text-slate-600">
            Nobody has asked about {home.name} yet. Questions people ask on the{" "}
            <Link to={`/cities/${home.slug}#ask-a-local`} className="font-medium text-sky-deep underline-offset-4 hover:underline">
              city page
            </Link>{" "}
            show up here for you to answer.
          </p>
        )}
      </PageSection>
    </div>
  );
}
