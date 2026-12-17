import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { loginState } from "@/lib/routing";
import { track } from "@/lib/usageEvents";
import { ArrowLeft, ArrowRight, Check, GitCompareArrows, RotateCcw } from "lucide-react";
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
  examplesFor,
  featuredMatches,
  livabilityWeightsFrom,
  reasons,
  stretchPick,
  tradeOff,
  listOf,
} from "@/lib/cityMatch";
import { cn } from "@/utils/utils";

const ADVANCE_MS = 220; // long enough to see the choice land
const SAVE_MS = 800; // wait for answer edits to settle before saving priorities
const COUNT_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
const PICK_LABEL = { best: "Best fit", value: "Best value", other: "Somewhere different" };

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
function Choice({ selected, onClick, label, sub, disabled = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      disabled={disabled}
      className={cn(
        "relative rounded-3xl border px-5 py-5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        selected ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-slate-400",
      )}
    >
      <span className="block pr-6 text-base font-medium">{label}</span>
      {sub ? <span className={cn("mt-0.5 block text-sm", selected ? "text-white/70" : "text-slate-500")}>{sub}</span> : null}
      {selected ? <Check className="absolute right-4 top-5 h-4 w-4" aria-hidden="true" /> : null}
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
      <div className="mt-8 flex min-h-10 items-center justify-between gap-3">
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

/** "Worth knowing: …": every pick names one honest trade-off. */
function WorthKnowing({ text, className }) {
  if (!text) return null;
  return (
    <p className={cn("text-[15px] text-slate-500", className)}>
      <span className="font-medium text-slate-600">Worth knowing:</span> {text.charAt(0).toLowerCase() + text.slice(1)}
    </p>
  );
}

/** The best fit: a large photo with why it fits and what it costs. */
function BestPick({ city, answers, onSelect }) {
  return (
    <Link
      to={`/cities/${city.slug}`}
      onClick={onSelect}
      className="group grid items-center gap-6 rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-4 md:grid-cols-2 md:gap-10"
    >
      <div className="aspect-[4/3] overflow-hidden rounded-3xl bg-sky-wash">
        <CityImage slug={city.slug} name={city.name} eager className="tile-photo" />
      </div>
      <div>
        <p className="eyebrow">{PICK_LABEL.best}</p>
        <h2 className="mt-2 text-3xl font-semibold text-ink underline-offset-8 decoration-sky-soft decoration-2 group-hover:underline sm:text-4xl">
          {city.name}
          <span className="ml-2 text-xl font-normal text-slate-500">{city.state}</span>
        </h2>
        <ul className="mt-5 space-y-1.5 text-[15px] text-slate-700">
          {reasons(city, answers).map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <WorthKnowing text={tradeOff(city, answers)} className="mt-3" />
        <span className="mt-6 inline-flex items-center gap-1.5 font-medium text-ink">
          See {city.name} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}

/** A second or third pick: what makes it a different option, in a smaller card. */
function SidePick({ kind, city, answers, best, onSelect }) {
  const saves = kind === "value" ? Math.round((Number(best.medianRent) - Number(city.medianRent)) / 50) * 50 : 0;
  const lines = reasons(city, answers, 2);
  return (
    <Link
      to={`/cities/${city.slug}`}
      onClick={onSelect}
      className="group block rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-4"
    >
      <div className="aspect-[16/10] overflow-hidden rounded-3xl bg-sky-wash">
        <CityImage slug={city.slug} name={city.name} className="tile-photo" />
      </div>
      <div className="px-1 pt-4">
        <p className="eyebrow">{PICK_LABEL[kind]}</p>
        <h3 className="mt-1.5 text-xl font-semibold text-ink underline-offset-4 decoration-sky-soft decoration-2 group-hover:underline">
          {city.name}
          <span className="ml-1.5 text-base font-normal text-slate-500">{city.state}</span>
        </h3>
        <ul className="mt-2 space-y-1 text-[15px] text-slate-700">
          {saves > 0 ? <li>About {fmtMoney(saves)} a month less rent than {best.name}</li> : null}
          {lines.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <WorthKnowing text={tradeOff(city, answers)} className="mt-2" />
      </div>
    </Link>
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

/**
 * The answers, editable in place: a small menu per question, and toggles for the
 * weekend. Changing one re-ranks the cities below without starting over.
 */
function AnswerBar({ questions, answers, onChange }) {
  return (
    <section aria-labelledby="your-answers" className="rounded-3xl bg-canvas px-4 py-4 sm:px-5">
      <h2 id="your-answers" className="text-sm font-medium text-slate-600">
        Your answers <span className="font-normal text-slate-500">· change any of them</span>
      </h2>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {questions.map((q) =>
          q.multi ? (
            <div key={q.key} role="group" aria-label={q.title} className="flex flex-wrap items-center gap-1.5">
              {q.chipLabel ? <span className="pl-1 pr-0.5 text-sm text-slate-500">{q.chipLabel}</span> : null}
              {q.options.map((o) => {
                const picked = listOf(answers, q.key);
                const on = picked.includes(o.key);
                const full = !on && picked.length >= q.multi;
                return (
                  <button
                    key={o.key}
                    type="button"
                    aria-pressed={on}
                    disabled={full}
                    onClick={() => onChange(q.key, on ? picked.filter((k) => k !== o.key) : [...picked, o.key])}
                    className={cn(
                      "min-h-9 rounded-full border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] disabled:cursor-not-allowed disabled:opacity-40",
                      on ? "border-ink bg-ink text-white" : "border-line bg-white text-slate-700 hover:border-slate-400",
                    )}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <label key={q.key} className="relative">
              <span className="sr-only">{q.title}</span>
              <select
                value={answers[q.key] ?? "any"}
                onChange={(e) => onChange(q.key, e.target.value)}
                className={cn(
                  "min-h-9 cursor-pointer appearance-none rounded-full border bg-white py-1 pl-3 pr-8 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]",
                  (answers[q.key] ?? "any") === "any" ? "border-line text-slate-500" : "border-slate-400 text-ink",
                )}
              >
                {q.options.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label}
                  </option>
                ))}
              </select>
              <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                ▾
              </span>
            </label>
          ),
        )}
      </div>
    </section>
  );
}

/** The note under the budget question: the range people are choosing within. */
function noteFor(question, cities) {
  if (question.note) return question.note;
  if (question.key === "budget") {
    const rents = cities.map((c) => Number(c.medianRent)).filter((n) => n > 0);
    if (rents.length < 2) return null;
    const round = (n) => Math.round(n / 100) * 100;
    return `Median rent across our cities runs from ${fmtMoney(round(Math.min(...rents)))} to ${fmtMoney(round(Math.max(...rents)))} a month.`;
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
  const examples = useMemo(() => {
    const out = {};
    for (const q of questions) for (const o of q.options) out[`${q.key}.${o.key}`] = examplesFor(cities, q.key, o.key);
    return out;
  }, [cities, questions]);
  const { picks, more } = useMemo(() => (onResults ? featuredMatches(cities, answers) : { picks: [], more: [] }), [onResults, cities, answers]);
  const shown = useMemo(() => [...picks.map((p) => p.city), ...more], [picks, more]);
  const stretch = useMemo(() => (onResults ? stretchPick(cities, answers, shown) : null), [onResults, cities, answers, shown]);

  // Save the priorities these answers imply once the results show, and again after edits settle.
  useEffect(() => {
    if (!onResults) return undefined;
    const t = setTimeout(async () => {
      setSaveError("");
      try {
        await setWeights(livabilityWeightsFrom(answers));
      } catch {
        setSaveError("Your matches are below, but we couldn’t save your priorities. Try again from your account.");
      }
    }, SAVE_MS);
    return () => clearTimeout(t);
  }, [onResults, answers, setWeights]);

  // One answer per question: a quick double tap mustn't skip the next one.
  const advancing = useRef(false);
  function choose(key, value) {
    if (advancing.current) return;
    advancing.current = true;
    if (step === 0) track("city_match_started");
    setAnswers((a) => ({ ...a, [key]: value }));
    setTimeout(() => {
      advancing.current = false;
      setStep((s) => s + 1);
    }, ADVANCE_MS);
  }

  function toggle(key, value, max) {
    setAnswers((a) => {
      const now = listOf(a, key);
      const next = now.includes(value) ? now.filter((k) => k !== value) : now.length < max ? [...now, value] : now;
      return { ...a, [key]: next };
    });
  }

  // Once per finished run (starting over and finishing again counts again).
  const matchCount = picks.length + more.length;
  useEffect(() => {
    if (onResults && questions.length > 0) track("city_match_completed", { results: matchCount });
  }, [onResults, questions.length, matchCount]);
  const selected = (city, rank) => () => track("recommendation_selected", { city: city.slug, rank });

  function startOver() {
    setAnswers({});
    setStep(0);
  }

  const best = picks[0]?.city;
  const top3 = shown.slice(0, 3);
  const compareLink = top3.length >= 2 ? `/compare?${top3.map((c, i) => `${["a", "b", "c"][i]}=${c.slug}`).join("&")}` : null;
  const question = questions[step];
  const asked = askedFor(answers, questions);

  return (
    <div className="animate-in fade-in duration-300">
      {!onResults && (
        <PageHero
          title="City Match"
          description={`${COUNT_WORDS[questions.length] ?? questions.length} quick questions about how you want to live. We’ll suggest a few cities that fit, and tell you what each one costs you.`}
        />
      )}

      {question && (
        <Question
          key={question.key}
          step={step + 1}
          total={questions.length}
          title={question.title}
          note={noteFor(question, cities)}
          onBack={step > 0 ? () => setStep(step - 1) : null}
          footer={
            question.multi ? (
              <Button variant="primary" onClick={() => setStep(step + 1)}>
                {listOf(answers, question.key).length ? "Next" : question.skip}
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            ) : null
          }
        >
          <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label={question.title}>
            {question.options.map((opt) => {
              const like = examples[`${question.key}.${opt.key}`] ?? [];
              const sub = like.length ? `Like ${like.join(" and ")}` : opt.sub;
              if (question.multi) {
                const on = listOf(answers, question.key).includes(opt.key);
                return (
                  <Choice
                    key={opt.key}
                    selected={on}
                    disabled={!on && listOf(answers, question.key).length >= question.multi}
                    onClick={() => toggle(question.key, opt.key, question.multi)}
                    label={opt.label}
                    sub={sub}
                  />
                );
              }
              return (
                <Choice
                  key={opt.key}
                  selected={answers[question.key] === opt.key}
                  onClick={() => choose(question.key, opt.key)}
                  label={opt.label}
                  sub={sub}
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
            description={asked.length ? `For: ${asked.join(" · ")}.` : "No strong preferences, so these are cities that do well all around."}
          />
          <AnswerBar questions={questions} answers={answers} onChange={(key, value) => setAnswers((a) => ({ ...a, [key]: value }))} />
          <ErrorMessage message={saveError || (loadError ? "We couldn’t load the cities. Try refreshing the page." : "")} className="mt-6" />

          {loading ? (
            <div className="mt-10 aspect-[16/9] animate-pulse rounded-3xl bg-sky-wash/70" aria-busy="true" />
          ) : !best ? (
            <p className="mt-10 rounded-2xl bg-canvas px-5 py-6 text-[15px] text-slate-600">
              We don’t have enough city data to match you yet. Try again in a little while.
            </p>
          ) : (
            <div aria-live="polite">
              <div className="mt-10">
                <BestPick city={best} answers={answers} onSelect={selected(best, 1)} />
              </div>

              {picks.length > 1 && (
                <ul className="mt-14 grid gap-x-6 gap-y-10 md:grid-cols-2">
                  {picks.slice(1).map(({ kind, city }, i) => (
                    <li key={city.slug}>
                      <SidePick kind={kind} city={city} answers={answers} best={best} onSelect={selected(city, i + 2)} />
                    </li>
                  ))}
                </ul>
              )}

              {more.length > 0 && (
                <div className="mt-16">
                  <h2 className="text-2xl font-semibold text-ink">More to consider</h2>
                  <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 lg:grid-cols-3">
                    {more.map((city, i) => (
                      <li key={city.slug}>
                        <MatchTile city={city} answers={answers} onSelect={selected(city, picks.length + i + 1)} />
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
                    onClick={selected(stretch.city, picks.length + more.length + 1)}
                    className="font-medium text-ink underline underline-offset-4"
                  >
                    {stretch.city.name}
                  </Link>{" "}
                  fits you even better. Its median rent is about {fmtMoney(stretch.over)} over your budget.
                </p>
              )}
            </div>
          )}

          <p className="mt-12 max-w-2xl text-sm text-slate-500">
            Your answers also set your livability priorities, so “Your fit” across the site follows them.{" "}
            <Link
              to={signedIn ? "/account#priorities" : "/login"}
              state={signedIn ? undefined : loginState({ pathname: "/quiz" })}
              className="underline underline-offset-4 hover:text-ink"
            >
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
