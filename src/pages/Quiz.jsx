import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { loginState } from "@/lib/routing";
import { track } from "@/lib/usageEvents";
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
import {
  askedFor,
  availableQuestions,
  catches,
  examplesFor,
  livabilityWeightsFrom,
  reasons,
  rentPremium,
  stretchPick,
  topMatches,
} from "@/lib/cityMatch";
import { cn } from "@/utils/utils";

const ADVANCE_MS = 220; // long enough to see the choice land
const COUNT_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];

/** Segments filled up to the current step. */
function Progress({ current, total }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex flex-1 gap-1.5" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors", i < current ? "bg-ink" : "bg-slate-200")} />
        ))}
      </div>
      <span className="text-xs tabular-nums text-slate-500">
        {current} of {total}
      </span>
    </div>
  );
}

/** One big tappable answer: white with a line border, ink when chosen. */
function Choice({ selected, onClick, label, sub }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "rounded-3xl border px-5 py-5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2",
        selected ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-slate-400",
      )}
    >
      <span className="block text-base font-medium">{label}</span>
      {sub ? <span className={cn("mt-0.5 block text-sm", selected ? "text-white/70" : "text-slate-500")}>{sub}</span> : null}
    </button>
  );
}

function Question({ step, total, title, note, children, onBack, footer }) {
  return (
    <div className="mx-auto max-w-2xl pt-6">
      <Progress current={step} total={total} />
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

function MatchTile({ city, answers, onSelect }) {
  const [why] = reasons(city, answers, 1, { standout: true }).concat(reasons(city, answers, 1));
  return (
    <Link
      to={`/cities/${city.slug}`}
      onClick={onSelect}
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
        {why ? <p className="mt-0.5 truncate text-sm text-slate-500">{why}</p> : null}
      </div>
    </Link>
  );
}

/** The note under a question: what it costs, or the range people are choosing within. */
function noteFor(question, cities, premiums) {
  if (question.trade) {
    const premium = premiums[question.trade];
    if (!premium) return null;
    const who = question.trade === "safety" ? "safest" : "cleanest-air";
    return `In our cities, the ${who} third has median rent about ${fmtMoney(premium)} a month higher than the rest.`;
  }
  if (question.key === "budget") {
    const rents = cities.map((c) => Number(c.medianRent)).filter((n) => n > 0);
    if (rents.length < 2) return null;
    const round = (n) => Math.round(n / 100) * 100;
    return `Median rent across our cities runs from ${fmtMoney(round(Math.min(...rents)))} to ${fmtMoney(round(Math.max(...rents)))} a month. That’s what current renters pay; a new lease usually costs more, so leave some room.`;
  }
  return null;
}

export default function Quiz() {
  usePageTitle("City Match");
  const { setWeights, signedIn } = useLivabilityWeights();
  const { data: cities, loading, error: loadError } = useApiResource(fetchAllCities, [], { initial: [] });

  const questions = useMemo(() => availableQuestions(cities), [cities]);
  const [step, setStep] = useState(0); // 0..questions.length-1, then results
  const [answers, setAnswers] = useState({});
  const [saveError, setSaveError] = useState("");

  const onResults = step >= questions.length;
  const premiums = useMemo(() => ({ safety: rentPremium(cities, "safety"), air: rentPremium(cities, "air") }), [cities]);
  const examples = useMemo(() => {
    const out = {};
    for (const q of questions) for (const o of q.options) out[`${q.key}.${o.key}`] = examplesFor(cities, q.key, o.key);
    return out;
  }, [cities, questions]);
  const matches = useMemo(() => (onResults ? topMatches(cities, answers) : []), [onResults, cities, answers]);
  const stretch = useMemo(() => (onResults ? stretchPick(cities, answers, matches) : null), [onResults, cities, answers, matches]);

  // One answer per question: a quick double tap mustn't skip the next one.
  const advancing = useRef(false);
  function choose(key, value) {
    if (advancing.current) return;
    advancing.current = true;
    const next = { ...answers, [key]: value };
    if (step === 0) track("city_match_started");
    setAnswers(next);
    setTimeout(() => {
      advancing.current = false;
      setStep((s) => s + 1);
      if (step + 1 >= questions.length) savePriorities(next);
    }, ADVANCE_MS);
  }

  async function savePriorities(final) {
    setSaveError("");
    try {
      await setWeights(livabilityWeightsFrom(final));
    } catch {
      setSaveError("Your matches are below, but we couldn’t save your priorities. Try again from your account.");
    }
  }

  // Once per finished run (starting over and finishing again counts again).
  const matchCount = matches.length;
  useEffect(() => {
    if (onResults && questions.length > 0) track("city_match_completed", { results: matchCount });
  }, [onResults, questions.length, matchCount]);
  const selected = (city, rank) => () => track("recommendation_selected", { city: city.slug, rank });

  function startOver() {
    setAnswers({});
    setStep(0);
  }

  const compareLink =
    matches.length >= 2 ? `/compare?${matches.slice(0, 3).map((c, i) => `${["a", "b", "c"][i]}=${c.slug}`).join("&")}` : null;
  const [best, ...others] = matches;
  const question = questions[step];
  const asked = askedFor(answers, questions);
  const lower = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  const bestCatches = best ? catches(best, answers).map(lower) : [];

  return (
    <div className="animate-in fade-in duration-300">
      {!onResults && (
        <PageHero
          title="City Match"
          description={`${COUNT_WORDS[questions.length] ?? questions.length} quick questions about what you want. We’ll suggest cities that fit, and tell you the catch with each one.`}
        />
      )}

      {question && (
        <Question
          key={question.key}
          step={step + 1}
          total={questions.length}
          title={question.title}
          note={noteFor(question, cities, premiums)}
          onBack={step > 0 ? () => setStep(step - 1) : null}
          footer={
            question.trade ? (
              <button
                type="button"
                onClick={() => choose(question.key, "none")}
                className="text-sm text-slate-500 underline-offset-4 hover:text-ink hover:underline"
              >
                No preference
              </button>
            ) : null
          }
        >
          <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label={question.title}>
            {question.options.map((opt) => {
              const like = examples[`${question.key}.${opt.key}`] ?? [];
              return (
                <Choice
                  key={opt.key}
                  selected={answers[question.key] === opt.key}
                  onClick={() => choose(question.key, opt.key)}
                  label={opt.label}
                  sub={like.length ? `Like ${like.join(" and ")}` : opt.sub}
                />
              );
            })}
          </div>
        </Question>
      )}

      {onResults && (
        <div>
          <PageHero
            title="Your matches"
            description={asked.length ? `Picked for: ${asked.join(" · ")}.` : "Cities that fit what you chose, best fit first."}
          />
          <ErrorMessage message={saveError || (loadError ? "We couldn’t load the cities. Try refreshing the page." : "")} className="mb-6" />

          {loading ? (
            <div className="aspect-[16/9] animate-pulse rounded-3xl bg-sky-wash/70" aria-busy="true" />
          ) : !best ? (
            <p className="rounded-2xl bg-canvas px-5 py-6 text-[15px] text-slate-600">
              We don’t have enough city data to match you yet. Try again in a little while.
            </p>
          ) : (
            <>
              <Link
                to={`/cities/${best.slug}`}
                onClick={selected(best, 1)}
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
                  <ul className="mt-5 space-y-1.5 text-[15px] text-slate-700">
                    {reasons(best, answers).map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                  {bestCatches.length ? (
                    <p className="mt-3 text-[15px] text-slate-500">
                      {bestCatches.length > 1 ? "The catches" : "The catch"}: {bestCatches.join("; ")}
                    </p>
                  ) : null}
                  <span className="mt-6 inline-flex items-center gap-1.5 font-medium text-ink">
                    See {best.name} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>

              {others.length > 0 && (
                <div className="mt-16">
                  <h2 className="text-2xl font-semibold text-ink">Also worth a look</h2>
                  <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
                    {others.map((city, i) => (
                      <li key={city.slug}>
                        <MatchTile city={city} answers={answers} onSelect={selected(city, i + 2)} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {stretch && (
                <p className="mt-12 max-w-2xl text-[15px] text-slate-600">
                  If you can stretch on rent,{" "}
                  <Link
                    to={`/cities/${stretch.city.slug}`}
                    onClick={selected(stretch.city, matches.length + 1)}
                    className="font-medium text-ink underline underline-offset-4">
                    {stretch.city.name}
                  </Link>{" "}
                  fits you even better. Its median rent is about {fmtMoney(stretch.over)} over your budget.
                </p>
              )}
            </>
          )}

          <p className="mt-12 max-w-2xl text-sm text-slate-500">
            Your two trade-offs also set your livability priorities, so “Your fit” across the site follows them.{" "}
            <Link to={signedIn ? "/account#priorities" : "/login"} state={signedIn ? undefined : loginState({ pathname: "/quiz" })} className="underline underline-offset-4 hover:text-ink">
              {signedIn ? "Fine-tune them in your account" : "Sign in"}
            </Link>
            {signedIn ? "." : " to keep them on every device; for now they’re saved in this browser."}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-6">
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
