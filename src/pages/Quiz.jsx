import { useState } from "react";
import { Link } from "react-router-dom";
import api from "@/services/api";
import { usePageTitle } from "@/hooks/usePageTitle";
import PageHero from "@/components/layout/PageHero";
import { Button } from "@/components/ui/Button.jsx";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";
import CityImage from "@/components/city/CityImage";
import { ArrowRight, ArrowLeft, Check, GitCompareArrows, RotateCcw } from "lucide-react";
import { useLivabilityWeights } from "@/auth/livabilityWeights";
import { sameWeights, weightsFromQuiz } from "@/lib/personalFit";
import { fmtMoney } from "@/lib/format";
import { cn } from "@/utils/utils";

const CRITERIA = [
  { key: "safety", label: "Safety", statement: "Living in a safe neighborhood is important to me." },
  { key: "affordability", label: "Affordability", statement: "Low rent and cost of living are important to me." },
  { key: "walkability", label: "Walkability", statement: "Being able to get around on foot is important to me." },
  { key: "cleanliness", label: "Cleanliness", statement: "Clean streets and public spaces are important to me." },
  { key: "environment", label: "Clean air", statement: "Clean air and low pollution are important to me." },
];

const LIKERT_OPTIONS = [
  { value: 0, label: "Strongly disagree" },
  { value: 2.5, label: "Disagree" },
  { value: 5, label: "Neutral" },
  { value: 7.5, label: "Agree" },
  { value: 10, label: "Strongly agree" },
];

const SIZE_OPTIONS = [
  { key: "any", label: "Any size", sub: "No preference" },
  { key: "small", label: "Small city", sub: "Under 200K people" },
  { key: "medium", label: "Mid-size city", sub: "200K to 750K people" },
  { key: "large", label: "Major metro", sub: "750K+ people" },
];

const TOTAL_STEPS = CRITERIA.length + 1; // 5 statements + city size

const DEFAULT_WEIGHTS = {
  safety: 7.5,
  affordability: 7.5,
  walkability: 7.5,
  cleanliness: 7.5,
  environment: 7.5,
};

/**
 * Offers to use the quiz answers as the person's livability priorities, so scores
 * across the site reflect what they said matters.
 */
function UseAsLivability({ answers }) {
  const { weights, setWeights, signedIn } = useLivabilityWeights();
  const proposed = weightsFromQuiz(answers);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const inUse = weights != null && sameWeights(weights, proposed);

  async function apply() {
    setSaving(true);
    setError("");
    try {
      await setWeights(proposed);
    } catch {
      setError("Couldn’t save that. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-12 rounded-3xl bg-canvas px-5 py-5 sm:px-6">
      <p className="font-semibold text-ink">Make livability yours</p>
      {inUse ? (
        <p className="mt-1 text-[15px] text-slate-600">
          <Check className="mr-1 inline h-4 w-4 text-sky-deep" />
          Livability scores across the site now follow these answers.{" "}
          {signedIn ? (
            <>Change them anytime in <Link to="/account" className="underline underline-offset-4">your account</Link>.</>
          ) : (
            <>They’re saved in this browser; <Link to="/login" className="underline underline-offset-4">sign in</Link> to keep them.</>
          )}{" "}
          <Link to="/cities?sort=livability" className="underline underline-offset-4">See your top cities</Link>
        </p>
      ) : (
        <>
          <p className="mt-1 text-[15px] text-slate-600">
            Livability is a balanced score by default. Use your answers instead, and every city’s score
            reflects what matters to you.
          </p>
          <Button variant="secondary" className="mt-3" onClick={apply} disabled={saving}>
            {saving ? "Saving…" : "Use my priorities"}
          </Button>
          {error ? <p className="mt-2 text-sm text-[hsl(var(--destructive))]">{error}</p> : null}
        </>
      )}
    </div>
  );
}

/** Score fields the recommend API returns, by criterion (clean air has none). */
const SCORE_LABELS = {
  safety: "Safety",
  affordability: "Affordability",
  walkability: "Walkability",
  cleanliness: "Cleanliness",
};

/**
 * "Safety 9.1 · Affordability 6.2": the city's values on the two things the
 * person cared about most (on a tie, the city's stronger ones), so a match
 * explains itself.
 */
function whyLine(city, weights) {
  return Object.keys(SCORE_LABELS)
    .filter((k) => city.scores?.[k] != null)
    .sort((a, b) => weights[b] - weights[a] || city.scores[b] - city.scores[a])
    .slice(0, 2)
    .map((k) => `${SCORE_LABELS[k]} ${Number(city.scores[k]).toFixed(1)}`)
    .join(" · ");
}

/** Six short segments; filled up to the current step. */
function Progress({ current }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex flex-1 gap-1.5" aria-hidden="true">
        {Array.from({ length: TOTAL_STEPS }, (_, i) => (
          <span
            key={i}
            className={cn("h-1 flex-1 rounded-full transition-colors", i < current ? "bg-ink" : "bg-slate-200")}
          />
        ))}
      </div>
      <span className="text-xs tabular-nums text-slate-500">
        {current} of {TOTAL_STEPS}
      </span>
    </div>
  );
}

/** The question frame shared by every step. */
function Step({ current, eyebrow, title, children, onBack, onNext, nextLabel = "Next" }) {
  return (
    <div className="mx-auto max-w-2xl pt-6">
      <Progress current={current} />
      <p className="eyebrow mt-10">{eyebrow}</p>
      <h2 className="mt-2 text-2xl font-semibold leading-snug text-ink sm:text-3xl">{title}</h2>
      <div className="mt-8">{children}</div>
      <div className="mt-10 flex items-center justify-between">
        {onBack ? (
          <Button variant="ghost" onClick={onBack}>
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back
          </Button>
        ) : (
          <span />
        )}
        <Button variant="primary" size="lg" onClick={onNext}>
          {nextLabel} <ArrowRight className="ml-1.5 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

/** A selectable choice: white with a line border, ink when chosen. */
function Choice({ selected, onClick, children, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "rounded-2xl border px-4 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2",
        selected ? "border-ink bg-ink text-white" : "border-line bg-white text-slate-600 hover:border-slate-300 hover:text-ink",
        className,
      )}
    >
      {children}
    </button>
  );
}

export default function Quiz() {
  usePageTitle("City Match");

  const [step, setStep] = useState("quiz"); // "quiz" | "size" | "loading" | "results"
  const [questionIndex, setQuestionIndex] = useState(0);
  const [weights, setWeights] = useState({ ...DEFAULT_WEIGHTS });
  const [sizePreference, setSizePreference] = useState("any");
  const [results, setResults] = useState([]);
  const [error, setError] = useState("");

  const currentCriterion = CRITERIA[questionIndex];
  const isLastQuestion = questionIndex === CRITERIA.length - 1;

  function setWeight(key, val) {
    setWeights((prev) => ({ ...prev, [key]: val }));
  }

  async function handleSubmit() {
    setStep("loading");
    setError("");
    try {
      const res = await api.post("/cities/recommend", {
        weights: { ...weights, sizePreference },
      });
      setResults(res.data?.cities ?? []);
      setStep("results");
    } catch {
      setError("Something went wrong. Please try again.");
      setStep("quiz");
      setQuestionIndex(0);
    }
  }

  function handleNext() {
    if (isLastQuestion) {
      setStep("size");
    } else {
      setQuestionIndex((i) => i + 1);
    }
  }

  function handleBack() {
    setQuestionIndex((i) => i - 1);
  }

  function handleBackFromSize() {
    setStep("quiz");
    setQuestionIndex(CRITERIA.length - 1);
  }

  function handleReset() {
    setStep("quiz");
    setQuestionIndex(0);
    setResults([]);
    setError("");
    setWeights({ ...DEFAULT_WEIGHTS });
    setSizePreference("any");
  }

  function handleAdjust() {
    setStep("quiz");
    setQuestionIndex(0);
    setError("");
  }

  const compareLink =
    results.length >= 2
      ? `/compare?${results
          .slice(0, 3)
          .map((c, i) => `${["a", "b", "c"][i]}=${c.slug}`)
          .join("&")}`
      : null;

  const [best, ...others] = results;

  return (
    <div className="animate-in fade-in duration-300">
      {step !== "results" && (
        <PageHero
          title="City Match"
          description="Six quick questions about what matters to you, and we’ll suggest cities that fit."
        />
      )}

      {step === "quiz" && (
        <Step
          current={questionIndex + 1}
          eyebrow={currentCriterion.label}
          title={currentCriterion.statement}
          onBack={questionIndex > 0 ? handleBack : null}
          onNext={handleNext}
        >
          <ErrorMessage message={error} className="mb-6" />
          <div className="grid gap-2 sm:grid-cols-5" role="group" aria-label={currentCriterion.statement}>
            {LIKERT_OPTIONS.map((opt) => (
              <Choice
                key={opt.value}
                selected={weights[currentCriterion.key] === opt.value}
                onClick={() => setWeight(currentCriterion.key, opt.value)}
                className="text-left sm:px-2 sm:py-4 sm:text-center sm:leading-tight"
              >
                {opt.label}
              </Choice>
            ))}
          </div>
        </Step>
      )}

      {step === "size" && (
        <Step
          current={TOTAL_STEPS}
          eyebrow="City size"
          title="How big a place do you want?"
          onBack={handleBackFromSize}
          onNext={handleSubmit}
          nextLabel="See my matches"
        >
          <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="City size">
            {SIZE_OPTIONS.map((opt) => {
              const selected = sizePreference === opt.key;
              return (
                <Choice
                  key={opt.key}
                  selected={selected}
                  onClick={() => setSizePreference(opt.key)}
                  className="px-5 py-4 text-left"
                >
                  <span className="block text-base font-semibold">{opt.label}</span>
                  <span className={cn("mt-0.5 block text-sm font-normal", selected ? "text-white/70" : "text-slate-500")}>
                    {opt.sub}
                  </span>
                </Choice>
              );
            })}
          </div>
        </Step>
      )}

      {step === "loading" && (
        <div aria-busy="true" aria-label="Finding your matches">
          <div className="grid gap-8 md:grid-cols-2">
            <div className="aspect-[4/3] animate-pulse rounded-3xl bg-slate-100" />
            <div className="space-y-4 self-center">
              <div className="h-4 w-24 animate-pulse rounded-full bg-slate-100" />
              <div className="h-10 w-2/3 animate-pulse rounded-full bg-slate-100" />
              <div className="h-4 w-1/2 animate-pulse rounded-full bg-slate-100" />
            </div>
          </div>
        </div>
      )}

      {step === "results" && (
        <div>
          <PageHero title="Your matches" description="Cities that fit what you told us, best fit first." />

          {results.length === 0 ? (
            <p className="rounded-2xl bg-canvas px-5 py-6 text-[15px] text-slate-600">
              No cities matched that combination. Try a different city size.
            </p>
          ) : (
            <>
              {/* Best fit */}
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
                  <p className="mt-3 text-lg text-sky-deep">{best.matchPct}% match</p>
                  <p className="mt-4 text-[15px] text-slate-600">
                    {[whyLine(best, weights), best.medianRent != null ? `${fmtMoney(best.medianRent)}/mo rent` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <span className="mt-6 inline-flex items-center gap-1.5 font-medium text-ink">
                    See {best.name} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>

              {/* The rest */}
              {others.length > 0 && (
                <div className="mt-16">
                  <h2 className="text-2xl font-semibold text-ink">Also worth a look</h2>
                  <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
                    {others.map((city) => (
                      <li key={city.slug}>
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
                            <p className="mt-0.5 text-sm text-sky-deep">{city.matchPct}% match</p>
                            <p className="mt-0.5 hidden truncate text-sm text-slate-500 sm:block">{whyLine(city, weights)}</p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          <UseAsLivability answers={weights} />

          <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-6">
            {compareLink && (
              <Button variant="primary" asChild>
                <Link to={compareLink}>
                  <GitCompareArrows className="mr-1.5 h-4 w-4" />
                  Compare the top 3
                </Link>
              </Button>
            )}
            <Button variant="secondary" onClick={handleAdjust}>
              Change my answers
            </Button>
            <Button variant="ghost" onClick={handleReset}>
              <RotateCcw className="mr-1.5 h-4 w-4" />
              Start over
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
