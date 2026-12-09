import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, GitCompareArrows, RotateCcw } from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useApiResource } from "@/hooks/useApiResource";
import { useLivabilityWeights } from "@/auth/livabilityWeights";
import PageHero from "@/components/layout/PageHero";
import { Button } from "@/components/ui/Button.jsx";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";
import CityImage from "@/components/city/CityImage";
import { fetchAllCities } from "@/lib/cities";
import { fmtMoney } from "@/lib/format";
import { PAIRS, SIZES, priorityOrder, rentPremium, strengths, topMatches, weightsFromChoices } from "@/lib/cityMatch";
import { cn } from "@/utils/utils";

const TOTAL_STEPS = PAIRS.length + 1; // the pairs, then city size
const ADVANCE_MS = 220; // long enough to see the choice land

/** Segments filled up to the current step. */
function Progress({ current }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex flex-1 gap-1.5" aria-hidden="true">
        {Array.from({ length: TOTAL_STEPS }, (_, i) => (
          <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors", i < current ? "bg-ink" : "bg-slate-200")} />
        ))}
      </div>
      <span className="text-xs tabular-nums text-slate-500">
        {current} of {TOTAL_STEPS}
      </span>
    </div>
  );
}

/** One big tappable answer: white with a line border, ink when chosen. */
function Choice({ selected, onClick, children, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "rounded-3xl border px-5 py-5 text-left text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2",
        selected ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-slate-400",
        className,
      )}
    >
      {children}
    </button>
  );
}

function Question({ step, title, note, children, onBack, footer }) {
  return (
    <div className="mx-auto max-w-2xl pt-6">
      <Progress current={step} />
      <h2 className="mt-10 text-2xl font-semibold leading-snug text-ink sm:text-3xl">{title}</h2>
      {note ? <p className="mt-2 text-[15px] text-slate-500">{note}</p> : null}
      <div className="mt-8">{children}</div>
      <div className="mt-8 flex min-h-10 items-center justify-between">
        {onBack ? (
          <Button variant="ghost" onClick={onBack}>
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back
          </Button>
        ) : (
          <span />
        )}
        {footer}
      </div>
    </div>
  );
}

function MatchTile({ city, weights }) {
  return (
    <Link
      to={`/cities/${city.slug}`}
      className="group block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-4"
    >
      <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-sky-wash">
        <CityImage slug={city.slug} name={city.name} className="tile-photo" />
      </div>
      <div className="px-1 pt-3">
        <p className="truncate font-semibold text-ink underline-offset-4 decoration-sky-soft decoration-2 group-hover:underline">
          {city.name}
          <span className="ml-1.5 text-sm font-normal text-slate-500">{city.state}</span>
        </p>
        <p className="mt-0.5 text-sm text-sky-deep">Your fit {city.fitScore}</p>
        <p className="mt-0.5 hidden truncate text-sm text-slate-500 sm:block">{strengths(city, weights)}</p>
      </div>
    </Link>
  );
}

export default function Quiz() {
  usePageTitle("City Match");
  const { setWeights, signedIn } = useLivabilityWeights();
  const { data: cities, loading, error: loadError } = useApiResource(fetchAllCities, [], { initial: [] });

  const [step, setStep] = useState(0); // 0..PAIRS.length-1: pairs; PAIRS.length: size; then results
  const [choices, setChoices] = useState({});
  const [size, setSize] = useState("any");
  const [saveError, setSaveError] = useState("");

  const onResults = step > PAIRS.length;
  const weights = useMemo(() => weightsFromChoices(choices), [choices]);
  const premiums = useMemo(
    () => ({ safety: rentPremium(cities, "safety"), air: rentPremium(cities, "air") }),
    [cities],
  );
  const matches = useMemo(() => (onResults ? topMatches(cities, weights, size) : []), [onResults, cities, weights, size]);

  // One answer per question: a quick double tap mustn't skip the next one.
  const advancing = useRef(false);
  function choose(pick) {
    if (advancing.current) return;
    advancing.current = true;
    setChoices((prev) => ({ ...prev, [step]: pick }));
    setTimeout(() => {
      advancing.current = false;
      setStep((s) => s + 1);
    }, ADVANCE_MS);
  }

  async function finish(nextSize) {
    setSize(nextSize);
    setStep(PAIRS.length + 1);
    setSaveError("");
    try {
      await setWeights(weightsFromChoices(choices));
    } catch {
      setSaveError("Your matches are below, but we couldn’t save your priorities. Try again from your account.");
    }
  }

  function startOver() {
    setChoices({});
    setSize("any");
    setStep(0);
  }

  const compareLink =
    matches.length >= 2 ? `/compare?${matches.slice(0, 3).map((c, i) => `${["a", "b", "c"][i]}=${c.slug}`).join("&")}` : null;
  const [best, ...others] = matches;
  const pair = PAIRS[step];
  const premium = pair?.cost ? premiums[pair.cost] : null;

  return (
    <div className="animate-in fade-in duration-300">
      {!onResults && (
        <PageHero
          title="City Match"
          description="Six quick choices. There are no wrong answers, only trade-offs, and we’ll suggest cities that fit."
        />
      )}

      {pair && (
        <Question
          step={step + 1}
          title="Which would you rather have?"
          note={
            premium
              ? `In our cities, the ${pair.cost === "safety" ? "safest" : "cleanest-air"} third has typical rent about ${fmtMoney(premium)} a month higher than the rest.`
              : null
          }
          onBack={step > 0 ? () => setStep(step - 1) : null}
          footer={
            <button
              type="button"
              onClick={() => choose("none")}
              className="text-sm text-slate-500 underline-offset-4 hover:text-ink hover:underline"
            >
              No preference
            </button>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Which would you rather have?">
            <Choice selected={choices[step] === "a"} onClick={() => choose("a")}>{pair.aText}</Choice>
            <Choice selected={choices[step] === "b"} onClick={() => choose("b")}>{pair.bText}</Choice>
          </div>
        </Question>
      )}

      {step === PAIRS.length && (
        <Question step={TOTAL_STEPS} title="How big a place do you want?" onBack={() => setStep(step - 1)}>
          <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="City size">
            {SIZES.map((opt) => (
              <Choice key={opt.key} selected={false} onClick={() => finish(opt.key)}>
                <span className="block text-base font-semibold">{opt.label}</span>
                <span className="mt-0.5 block text-sm font-normal text-slate-500">{opt.sub}</span>
              </Choice>
            ))}
          </div>
        </Question>
      )}

      {onResults && (
        <div>
          <PageHero title="Your matches" description="Cities that fit what you chose, best fit first." />
          <p className="-mt-2 mb-10 max-w-2xl text-[15px] text-slate-600">
            Your priorities, in order: {priorityOrder(weights).join(", ")}. Livability across the site now uses
            them as “Your fit.”{" "}
            <Link to={signedIn ? "/account#priorities" : "/login"} className="underline underline-offset-4 hover:text-ink">
              {signedIn ? "Fine-tune them in your account" : "Sign in"}
            </Link>
            {signedIn ? "." : " to keep them on every device; for now they’re saved in this browser."}
          </p>
          <ErrorMessage message={saveError || (loadError ? "We couldn’t load the cities. Try refreshing the page." : "")} className="mb-6" />

          {loading ? (
            <div className="aspect-[16/9] animate-pulse rounded-3xl bg-sky-wash/70" aria-busy="true" />
          ) : !best ? (
            <p className="rounded-2xl bg-canvas px-5 py-6 text-[15px] text-slate-600">
              No cities of that size have enough data yet. Try a different size.
            </p>
          ) : (
            <>
              <Link
                to={`/cities/${best.slug}`}
                className="group grid items-center gap-6 rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-4 md:grid-cols-2 md:gap-10"
              >
                <div className="aspect-[4/3] overflow-hidden rounded-3xl bg-sky-wash">
                  <CityImage slug={best.slug} name={best.name} eager className="tile-photo" />
                </div>
                <div>
                  <p className="eyebrow">Best fit</p>
                  <h2 className="mt-2 text-3xl font-semibold text-ink underline-offset-8 decoration-sky-soft decoration-2 group-hover:underline sm:text-4xl">
                    {best.name}
                    <span className="ml-2 text-xl font-normal text-slate-500">{best.state}</span>
                  </h2>
                  <p className="mt-3 text-lg text-sky-deep">Your fit {best.fitScore}/100</p>
                  <p className="mt-4 text-[15px] text-slate-600">
                    {[strengths(best, weights), best.medianRent != null ? `${fmtMoney(best.medianRent)}/mo typical rent` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <span className="mt-6 inline-flex items-center gap-1.5 font-medium text-ink">
                    See {best.name} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>

              {others.length > 0 && (
                <div className="mt-16">
                  <h2 className="text-2xl font-semibold text-ink">Also worth a look</h2>
                  <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
                    {others.map((city) => (
                      <li key={city.slug}>
                        <MatchTile city={city} weights={weights} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-6">
            {compareLink && (
              <Button variant="primary" asChild>
                <Link to={compareLink}>
                  <GitCompareArrows className="mr-1.5 h-4 w-4" />
                  Compare the top 3
                </Link>
              </Button>
            )}
            <Button variant="secondary" asChild>
              <Link to="/cities?sort=fit">See every city by your fit</Link>
            </Button>
            <Button variant="ghost" onClick={startOver}>
              <RotateCcw className="mr-1.5 h-4 w-4" />
              Start over
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
