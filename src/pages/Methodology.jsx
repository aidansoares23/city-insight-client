// src/pages/Methodology.jsx
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import PageHero from "@/components/layout/PageHero";
import LivabilityBreakdown from "@/components/city/LivabilityBreakdown";
import PhotoCredits from "@/components/city/PhotoCredits";
import { Button } from "@/components/ui/Button.jsx";
import { usePageTitle } from "@/hooks/usePageTitle";
import PageSection from "@/components/layout/PageSection";

// ─── Content ───────────────────────────────────────────────────────────────

/** The five livability signals. Weights are the balanced priorities 9/6/3/2/3 (server: computeLivabilityFromNorms, v6). */
const SIGNALS = [
  { name: "What residents say", weight: 39, color: "#223446", detail: "The average overall rating from reviews, scored on the 1–10 scale itself (a 10 earns all the points). Reviews earn this weight as they come in: one review counts for about 7% of the score, five for about 20%, and it takes dozens to reach the full 39%, with public data carrying the rest. So a single review nudges a score rather than deciding it." },
  { name: "Safety", weight: 26, color: "#40576d", detail: "The crime-based safety score (0–10)." },
  { name: "Rent", weight: 13, color: "#7fb2d3", detail: "Half the median rent itself, half rent as a share of what locals earn. Lower earns more points." },
  { name: "Climate", weight: 13, color: "#9cc5e1", detail: "Comfortable days a year: a high of 60–89°F and no real rain. More earns more points." },
  { name: "Air quality", weight: 9, color: "#b0d6ee", detail: "Air quality index. Cleaner air earns more points." },
];

const SOURCES = [
  {
    name: "U.S. Census Bureau",
    gives: "Population, median rent and median household and family income (ACS 5-year estimates, tables B01003, B25064, B19013 and B19113).",
    href: "https://www.census.gov/programs-surveys/acs",
  },
  {
    name: "FBI Crime Data Explorer",
    gives: "Violent and property crime rates per 100,000 residents, the latest three years reported.",
    href: "https://cde.ucr.cjis.gov/",
  },
  {
    name: "OpenAQ",
    gives: "Fine-particle (PM2.5) readings from nearby stations, converted to AQI.",
    href: "https://openaq.org/",
  },
  {
    name: "NOAA U.S. Climate Normals",
    gives: "Climate: summer highs, winter lows, and comfortable, hot and rainy days, the 1991–2020 averages from the nearest weather station (a few cities average two nearby stations). Comfortable days count toward livability; the rest describe the weather on city pages and in City Match.",
    href: "https://www.ncei.noaa.gov/products/land-based-station/us-climate-normals",
  },
  {
    name: "EPA National Walkability Index",
    gives: "How walkable each city is, shown on city pages and used by City Match: the index (1–20) averaged over the city’s Census block groups, weighted by population. It measures street layout, transit and nearby shops and jobs. Not used in the livability score.",
    href: "https://www.epa.gov/smartgrowth/smart-location-mapping",
  },
  {
    name: "OpenStreetMap",
    gives: "Things to do (attractions, restaurants, outdoors and nightlife) and the place counts City Match uses, © OpenStreetMap contributors (ODbL). Not used in the livability score.",
    href: "https://www.openstreetmap.org/copyright",
  },
  {
    name: "Claude (Anthropic)",
    gives: "The short overview on each city page, written from that city’s numbers and reviews. Not used in any score.",
    href: "https://www.anthropic.com/claude",
  },
  {
    name: "People like you",
    gives: "Signed-in residents rate safety, affordability, walkability and cleanliness from 1 to 10. One review per person per city.",
  },
];

// ─── Pieces ────────────────────────────────────────────────────────────────

/** Calm page section: anchor, heading, optional intro, content. */

/** A short titled statement for "the short version". */
function Fact({ title, children }) {
  return (
    <div className="border-t border-line pt-4">
      <h3 className="font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600">{children}</p>
    </div>
  );
}

/** One metric definition, with the exact math tucked into an expandable "How it’s calculated". */
function Metric({ name, scale, children, math }) {
  return (
    <div className="border-t border-line py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-lg font-semibold text-ink">{name}</h3>
        <span className="text-sm text-slate-500">{scale}</span>
      </div>
      <p className="mt-1.5 max-w-3xl text-[15px] leading-relaxed text-slate-600">{children}</p>
      {math ? (
        <details className="group mt-3">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-sm font-medium text-sky-deep hover:text-ink [&::-webkit-details-marker]:hidden">
            How it’s calculated
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-3 max-w-3xl rounded-2xl bg-canvas px-5 py-4 text-sm leading-relaxed text-slate-600">
            {math}
          </div>
        </details>
      ) : null}
    </div>
  );
}

/** Monospace formula lines. */
function Formula({ children }) {
  return (
    <pre className="mt-3 overflow-x-auto rounded-xl border border-line bg-white px-4 py-3 font-mono text-xs leading-relaxed text-slate-700">
      {children}
    </pre>
  );
}

/** One bar split into the weighted signals, plus a legend. */
function WeightStrip() {
  return (
    <div>
      <div
        className="flex h-4 overflow-hidden rounded-full"
        role="img"
        aria-label="Livability weights: residents 39%, safety 26%, rent 13%, climate 13%, air quality 9%"
      >
        {SIGNALS.map((s) => (
          <div key={s.name} style={{ width: `${s.weight}%`, backgroundColor: s.color }} />
        ))}
      </div>
      <dl className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-5">
        {SIGNALS.map((s) => (
          <div key={s.name}>
            <dt className="flex items-center gap-2 text-sm font-medium text-ink">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} aria-hidden="true" />
              {s.name}
            </dt>
            <dd className="mt-1 text-3xl font-semibold tabular-nums text-ink">{s.weight}%</dd>
            <dd className="mt-1 text-sm leading-relaxed text-slate-500">{s.detail}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────

/** How City Insight's numbers are made: sources, the livability blend, and every metric's definition. */
export default function Methodology() {
  usePageTitle("How It Works");

  return (
    <div className="animate-in fade-in duration-300">
      <PageHero
        title="How it works"
        description="Every number on City Insight comes from public data or from people who live there. Here’s where each one comes from and how it’s put together."
        nav={[
          { href: "#glance", label: "The short version" },
          { href: "#scores", label: "Livability" },
          { href: "#city-match", label: "City Match" },
          { href: "#calculator", label: "Try it" },
          { href: "#metrics", label: "Each number" },
          { href: "#sources", label: "Sources" },
          { href: "#photo-credits", label: "Photo credits" },
        ]}
        navLabel=""
      />

      <div className="space-y-20">
        <PageSection id="glance" title="The short version">
          <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
            <Fact title="Two kinds of information">
              Measured numbers (rent, crime, air, weather, population) from public datasets, next to ratings from
              residents. City pages show both side by side so you can see where they agree.
            </Fact>
            <Fact title="One livability score">
              The two are blended into a single 0–100 score. The public numbers compare each city with the
              others we cover, so the score means “better or worse than the rest,” not “good or bad” in
              absolute terms.
            </Fact>
            <Fact title="How fresh it is">
              Resident ratings and livability update the moment a review is added, edited or removed. Public
              data is refreshed in batches; each city page shows when it was last updated.
            </Fact>
            <Fact title="When something’s missing">
              We show N/A instead of guessing. In livability, a city with no air-quality reading is scored
              as average for air, so a gap in the data can’t make it look better than its neighbors. A city
              with no reviews yet is scored on public data alone, with the review weight spread across the rest.
            </Fact>
          </div>
        </PageSection>

        <PageSection
          id="scores"
          title="How the livability score works"
          subtitle="Five signals, each scored 0–100, then blended with these weights. Each is scored on a fixed scale, not against the other cities, so a city’s score moves only when its own data does. The resident rating uses its own 1–10 scale."
        >
          <WeightStrip />
          <p className="mt-8 max-w-2xl text-[15px] leading-relaxed text-slate-600">
            <span className="font-semibold text-ink">Your fit.</span> These weights are our balanced take.
            If you set your own priorities (in City Match or your account), we use the same five signals with
            your weights instead, and show that as “Your fit.” The balanced score is always shown alongside it.
          </p>
          <p className="mt-6 max-w-2xl rounded-2xl bg-sky-wash/60 px-5 py-4 text-sm leading-relaxed text-slate-700">
            <span className="font-semibold text-ink">Keep in mind:</span> these are point-in-time estimates.
            Crime data lags by at least a year and Census data by up to five, and reviews come from whoever
            chose to write one. Use City Insight as a starting point, not a final verdict.
          </p>
        </PageSection>

        <PageSection
          id="city-match"
          title="How City Match works"
          subtitle="City Match asks what you want, not just what you’d avoid, and it never changes the livability score."
        >
          <div className="max-w-2xl space-y-4 text-[15px] leading-relaxed text-slate-600">
            <p>
              Six questions: where you are in life, a rent budget (against each city’s median rent), what a good
              weekend looks like (up to two), the weather you’d pick, how an ordinary day should feel, and anything
              that rules a city out: the bottom quarter on safety or air quality, the most car-dependent quarter, or
              summer highs of 95°F or more. A city that fails one is left out, unless that would leave fewer than
              five; then it moves down the list instead. Weekend
              and pace answers use counts of places around each city’s center from OpenStreetMap: restaurants,
              bars, museums and theaters, parks and playgrounds, nearby peaks and trails, and the closest major
              university. Counting within a fixed distance of the center measures what’s near the middle of town,
              not how big the city is. The beach answer uses miles to the open Pacific; warm weather aims for summer
              highs in the upper 80s rather than the hottest city. “No preference” leaves that part out.
            </p>
            <p>
              Cities are compared by where they rank among all our cities rather than on a best-to-worst scale, so one
              unusual city can’t bunch the rest together. You get a best fit, a nearly-as-good city that costs less
              when there is one, and the best fit somewhere else in the state, then more to consider (at most two from
              any one region, unless the next city from that region is clearly the better fit). Each says why it fits and one thing worth knowing. You can change any answer on the
              results without starting over.
            </p>
          </div>
        </PageSection>

        <PageSection
          id="calculator"
          title="Try it yourself"
          subtitle="Move the sliders to see how each signal moves the score. It uses the same math and fixed scales as the real scores."
        >
          <LivabilityBreakdown />
        </PageSection>

        <PageSection id="metrics" title="What each number means">
          <div className="border-b border-line">
            <Metric
              name="Safety"
              scale="0–10, higher is safer"
              math={
                <>
                  <p>
                    From the FBI’s monthly crime rates per 100,000 residents. We average the three most recent
                    years each police department reported (currently 2023–2025), counting only the months it
                    actually reported, annualize them, and weight violent crime three times as heavily as
                    property crime. Departments with under six months of reports keep their previous score. An
                    index of 0 scores 10; an index of 2,500 or more scores 0.
                  </p>
                  <Formula>
                    {`annualViolent  = avg monthly violent rate × 12
annualProperty = avg monthly property rate × 12
crimeIndex     = (annualViolent × 3 + annualProperty) / 4
safety         = clamp(10 − crimeIndex / 2500 × 10, 0, 10)`}
                  </Formula>
                  <p className="mt-3 text-xs text-slate-500">
                    For scale: the U.S. average (about 380 violent and 2,000 property crimes per 100k) scores
                    about 6.9. Stored to one decimal.
                  </p>
                </>
              }
            >
              How much crime is reported, adjusted for population.
            </Metric>

            <Metric name="Median rent" scale="$ per month">
              The Census median gross rent: half of rentals cost more, half cost less. In livability it counts
              twice over: once as rent, and once as a share of the city’s median family income. We use family
              income because household income counts students and roommates as separate low-income households,
              which makes college towns like San Luis Obispo look far less affordable than they are.
            </Metric>

            <Metric
              name="Affordability (measured)"
              scale="0–10, higher is cheaper"
              math={
                <>
                  <p>A fixed scale from median rent, the same for every city:</p>
                  <Formula>{`affordability = clamp((1 − medianRent / 3500) × 10, 0, 10)`}</Formula>
                  <p className="mt-3 text-xs text-slate-500">$1,750 a month scores 5; $3,500 or more scores 0.</p>
                </>
              }
            >
              Rent turned into a score so it can sit next to what residents say about affordability on city
              pages.
            </Metric>

            <Metric name="Air quality" scale="AQI, lower is better">
              Fine-particle pollution (PM2.5) from the nearest monitoring stations, on the standard AQI scale.
              0–50 is good, 51–100 moderate, and above 100 starts to affect sensitive groups.
            </Metric>

            <Metric
              name="Comfortable days"
              scale="days a year, more is milder"
              math={
                <>
                  <p>
                    From NOAA’s 1991–2020 monthly climate normals at the nearest weather station with a full
                    record. Each month’s days with a high of 60–89°F are reduced by that month’s share of rainy
                    days (0.10 in or more), then the months are added up.
                  </p>
                  <Formula>{`comfortable = Σ months (days 60–89°F) × (1 − rainy days ÷ days in month)`}</Formula>
                  <p className="mt-3">
                    A few cities with no station of their own, or whose nearest station sits in a different
                    climate (on a pier, up in the foothills), use a nearby station or the average of two.
                  </p>
                </>
              }
            >
              How many days a year are pleasant to be outside: neither hot nor rainy. The coast scores highest,
              the Central Valley lowest. Hot days (90°F or more) and summer highs are shown on city pages too.
            </Metric>

            <Metric name="Walkability" scale="1–20, higher is more walkable">
              The EPA’s National Walkability Index, averaged over the city’s neighborhoods and weighted by
              population. Above 15 is very walkable, 10.5–15 walkable in places, below that mostly
              car-dependent. It measures street layout, transit and nearby shops and jobs, not how nice the
              downtown is, so treat it as a rough guide. Not part of the livability score.
            </Metric>

            <Metric name="Population" scale="residents">
              The Census 5-year estimate. Handy for context when comparing a small town with a big city.
            </Metric>

            <Metric
              name="Resident ratings"
              scale="1–10"
              math={
                <p>
                  Each review rates four categories with whole numbers from 1 to 10. Its overall score is the
                  average of the four, rounded. A city’s averages are recalculated on every new, edited or
                  deleted review. Written comments can be up to 800 characters, and the optional questions (a spot
                  most people miss, what surprised you, who it suits) up to 300 each. Answers don’t change any score.
                </p>
              }
            >
              Safety, affordability, walkability and cleanliness, as rated by signed-in residents. Each person
              gets one review per city; writing again replaces the old one.
            </Metric>
          </div>
        </PageSection>

        <PageSection id="sources" title="Where the data comes from">
          <ul className="divide-y divide-line border-y border-line">
            {SOURCES.map((source) => (
              <li key={source.name} className="grid gap-1 py-4 sm:grid-cols-[14rem_1fr] sm:gap-6">
                <span className="font-medium text-ink">
                  {source.href ? (
                    <a href={source.href} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      {source.name}
                    </a>
                  ) : (
                    source.name
                  )}
                </span>
                <span className="text-[15px] leading-relaxed text-slate-600">{source.gives}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-2xl text-sm leading-relaxed text-slate-500">
            <span className="font-medium text-ink">Signing in:</span> we use Google sign-in, which shares your
            name, email address and profile photo with us. We never see your Google password.{" "}
            <Link
              to="/privacy" target="_blank" rel="noopener noreferrer"
              className="text-ink underline decoration-sky-soft decoration-2 underline-offset-4 hover:decoration-ink"
            >
              Privacy policy
            </Link>
          </p>
        </PageSection>

        <PhotoCredits />

        <div className="flex flex-col items-center gap-4 rounded-3xl bg-canvas px-6 py-12 text-center">
          <p className="text-lg text-slate-600">That’s everything. Go have a look around.</p>
          <Button asChild variant="primary" size="lg">
            <Link to="/cities">Explore cities</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
