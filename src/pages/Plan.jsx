import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Check, Loader2, LogIn, Minus, Plus, Sparkles } from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useApiResource } from "@/hooks/useApiResource";
import { useAiStatus } from "@/hooks/useAiStatus";
import { useAuth } from "@/auth/authContext";
import { usePersonal } from "@/auth/personal";
import { loginState } from "@/lib/routing";
import { track } from "@/lib/usageEvents";
import { fetchAllCities } from "@/lib/cities";
import { INTERESTS } from "@/lib/interests";
import { useBlockedWords } from "@/hooks/useWordFilter";
import {
  COMMUTES,
  DEALBREAKERS,
  EMPTY_INTAKE,
  MAX_PRIORITIES,
  NOTES_MAX,
  PRIORITIES,
  createPlan,
  fromSaved,
  intakeProblem,
  problemStep,
  parseDollars,
} from "@/lib/plans";
import PageHero from "@/components/layout/PageHero";
import { Button } from "@/components/ui/Button.jsx";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";
import BlockedWordNote from "@/components/ui/BlockedWordNote.jsx";
import { Choice, Question } from "@/components/steps/Steps";
import CityPicker from "@/components/steps/CityPicker";
import { scrollToTop } from "@/lib/scrollToTop";
import { cn } from "@/utils/utils";

const STEPS = 5;

/** A small toggle chip for multi-pick lists. */
function Chip({ on, onClick, children, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      disabled={disabled}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        on ? "border-ink bg-ink text-white" : "border-line bg-white text-slate-700 hover:border-slate-400",
      )}
    >
      {on ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

function Stepper({ label, value, min, max, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-white py-2 pl-4 pr-3">
      <span className="text-[15px] text-ink">{label}</span>
      <span className="flex items-center gap-3">
        <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} className="rounded-full border border-line p-3 disabled:opacity-40" aria-label={`Fewer ${label.toLowerCase()}`}>
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <span className="w-5 text-center tabular-nums" aria-live="polite">{value}</span>
        <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} className="rounded-full border border-line p-3 disabled:opacity-40" aria-label={`More ${label.toLowerCase()}`}>
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </span>
    </div>
  );
}

function DollarInput({ id, label, value, onChange, note }) {
  const bad = Number.isNaN(parseDollars(value));
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-slate-600">
        {label}
      </label>
      <div className="mt-2 flex h-12 items-center rounded-2xl border border-line bg-white px-4 focus-within:border-[hsl(var(--ring))] focus-within:ring-4 focus-within:ring-sky-wash">
        <span className="text-slate-500">$</span>
        <input
          id={id}
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="ml-1 w-full bg-transparent text-base text-ink outline-none"
          aria-invalid={bad || undefined}
        />
        <span className="shrink-0 text-sm text-slate-500">/ month</span>
      </div>
      {note ? <p className="mt-1.5 text-xs text-slate-500">{note}</p> : null}
    </div>
  );
}

/** While the plan is built: the server's status lines, newest last. */
function Building({ lines }) {
  return (
    <div className="mx-auto max-w-2xl pt-10" aria-live="polite">
      <h2 className="text-2xl font-semibold text-ink">Building your plan</h2>
      <p className="mt-2 text-[15px] text-slate-500">This takes about half a minute. You can leave; it’ll be saved to your account.</p>
      <ul className="mt-8 space-y-3">
        {lines.map((line, i) => {
          const current = i === lines.length - 1;
          return (
            <li key={`${i}-${line}`} className={cn("flex items-center gap-3 text-[15px]", current ? "text-ink" : "text-slate-500")}>
              {current ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />}
              {line}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * /plan: five short steps, then the AI builds a move plan (shortlist, costs, commute,
 * what locals say, a checklist) and saves it to the account. "Edit and re-run" from a
 * saved plan arrives with its answers in the router state.
 */
export default function Plan() {
  usePageTitle("Plan a move");
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { ask: aiOn } = useAiStatus();
  const { homeCity, interests: myInterests } = usePersonal();
  const { data: cities } = useApiResource(fetchAllCities, [], { initial: [] });

  const [intake, setIntake] = useState(() =>
    location.state?.intake ? fromSaved(location.state.intake) : { ...EMPTY_INTAKE, currentCity: homeCity ?? null, interests: myInterests ?? [] },
  );
  const [step, setStep] = useState(0);
  const [lines, setLines] = useState(null);
  const [error, setError] = useState("");
  const abortRef = useRef(null);
  const blocked = useBlockedWords(intake.notes);

  useEffect(() => () => abortRef.current?.abort(), []);

  // Each step starts at its heading, not wherever the last one was scrolled to.
  const building = Boolean(lines);
  useEffect(scrollToTop, [step, building]);

  const set = (patch) => setIntake((i) => ({ ...i, ...patch }));
  const toggle = (key, value, max = Infinity) =>
    setIntake((i) => {
      const now = i[key];
      return { ...i, [key]: now.includes(value) ? now.filter((k) => k !== value) : now.length < max ? [...now, value] : now };
    });

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-16 text-center animate-in fade-in duration-300">
        <h1 className="text-3xl font-semibold text-ink sm:text-4xl">Plan a move</h1>
        <p className="mt-3 text-slate-500">
          Tell us your budget, work and what matters. We’ll shortlist cities that fit, with costs, commutes, what locals
          say and a checklist, and save it to your account.
        </p>
        <Button asChild variant="primary" size="lg" className="mt-8">
          <Link to="/login" state={loginState(location)}>
            <LogIn className="mr-1.5 h-4 w-4" />
            Sign in to make a plan
          </Link>
        </Button>
      </div>
    );
  }

  if (aiOn === false) {
    return (
      <div>
        <PageHero title="Plan a move" />
        <p className="mt-8 text-[15px] text-slate-600">The planner is turned off right now. Try again later, or use City Match in the meantime.</p>
      </div>
    );
  }

  if (lines) {
    return (
      <div>
        {error ? (
          <div className="mx-auto max-w-2xl pt-10">
            <h2 className="text-2xl font-semibold text-ink">Your plan didn’t finish</h2>
            <ErrorMessage message={error} className="mt-6" />
            <Button variant="secondary" className="mt-4" onClick={() => setLines(null)}>
              Back to your answers
            </Button>
          </div>
        ) : (
          <Building lines={lines} />
        )}
      </div>
    );
  }

  const problem = intakeProblem(intake);
  const fixAt = problemStep(intake);

  async function build() {
    if (problem || blocked) return;
    setError("");
    setLines(["Starting"]);
    track("plan_started");
    const abort = new AbortController();
    abortRef.current = abort;
    try {
      const plan = await createPlan(intake, { signal: abort.signal, onStatus: (text) => setLines((l) => [...l, text]) });
      track("plan_completed", { cities: plan.result?.shortlist?.length ?? 0, fallback: Boolean(plan.result?.fallback) });
      navigate(`/plans/${plan.id}`, { state: { plan } });
    } catch (err) {
      if (err?.name === "AbortError") return;
      setError(err?.message || "We couldn’t build your plan. Please try again.");
    }
  }

  const next = (
    <Button variant="primary" onClick={() => setStep((s) => s + 1)}>
      Next
      <ArrowRight className="ml-1.5 h-4 w-4" />
    </Button>
  );
  const back = step > 0 ? () => setStep((s) => s - 1) : null;

  return (
    <div className="animate-in fade-in duration-300">
      {step === 0 && (
        <PageHero
          title="Plan a move"
          description="Five short steps. We’ll shortlist California cities that fit your budget and commute, with what each costs you, what locals say, and a checklist to get there."
        />
      )}

      {step === 0 && (
        <Question step={1} total={STEPS} title="Where are you now, and where’s work?" note="Both optional. Work sets the commute; your city is what we compare costs against." onBack={back} footer={next}>
          <div className="space-y-6">
            <CityPicker cities={cities} value={intake.currentCity} onChange={(v) => set({ currentCity: v })} label="I live in" placeholder="Type a city, like Chico or SLO" />
            <div className="space-y-3">
              <DollarInput
                id="plan-today"
                label={intake.sharesNow ? "What I pay now (my part)" : "What I pay for housing now (optional)"}
                value={intake.currentMonthlyHousing}
                onChange={(v) => set({ currentMonthlyHousing: v })}
                note={intake.sharesNow ? null : "Without it, we compare against your city’s median."}
              />
              <div className="flex flex-wrap gap-2" role="group" aria-label="Do you share your place?">
                <Chip on={!intake.sharesNow} onClick={() => set({ sharesNow: false })}>
                  Just me
                </Chip>
                <Chip on={intake.sharesNow} onClick={() => set({ sharesNow: true })}>
                  I split rent with roommates or a partner
                </Chip>
              </div>
              {intake.sharesNow && (
                <DollarInput
                  id="plan-whole"
                  label="Rent for the whole place"
                  value={intake.currentWholeRent}
                  onChange={(v) => set({ currentWholeRent: v })}
                  note="So we can work out your share, like $1,000 of $3,000."
                />
              )}
            </div>
            <CityPicker cities={cities} value={intake.workCity} onChange={(v) => set({ workCity: v })} label="I work in (leave empty if remote)" placeholder="Type a city" />
            {intake.workCity && (
              <div>
                <span className="text-sm font-medium text-slate-600">Longest drive I’d do</span>
                <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Longest commute">
                  {COMMUTES.map((c) => (
                    <Chip key={c.label} on={intake.maxCommuteMin === c.value} onClick={() => set({ maxCommuteMin: c.value })}>
                      {c.label}
                    </Chip>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Question>
      )}

      {step === 1 && (
        <Question step={2} total={STEPS} title="Renting or buying, and what’s the budget?" onBack={back} footer={next}>
          <div className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Renting or buying">
              <Choice selected={intake.housing === "rent"} onClick={() => set({ housing: "rent" })} label="Renting" sub="Compared on median rent" />
              <Choice selected={intake.housing === "buy"} onClick={() => set({ housing: "buy" })} label="Buying" sub="Monthly cost of a median home" />
            </div>
            {intake.housing === "rent" && intake.sharesNow && (
              <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Sharing the new place?">
                <Choice selected={intake.shareNewPlace} onClick={() => set({ shareNewPlace: true })} label="Sharing again" sub="Split the same way as now" />
                <Choice selected={!intake.shareNewPlace} onClick={() => set({ shareNewPlace: false })} label="On my own" sub="I’ll pay the whole rent" />
              </div>
            )}
            <DollarInput
              id="plan-budget"
              label={
                intake.housing === "buy"
                  ? "Most I’d spend a month on a mortgage, tax and insurance"
                  : intake.sharesNow && intake.shareNewPlace
                    ? "Most I’d pay a month (my part of the rent)"
                    : "Most I’d spend on rent a month"
              }
              value={intake.monthlyBudget}
              onChange={(v) => set({ monthlyBudget: v })}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Stepper label="Adults" value={intake.household.adults} min={1} max={6} onChange={(v) => set({ household: { ...intake.household, adults: v } })} />
              <Stepper label="Kids" value={intake.household.kids} min={0} max={8} onChange={(v) => set({ household: { ...intake.household, kids: v } })} />
            </div>
          </div>
        </Question>
      )}

      {step === 2 && (
        <Question step={3} total={STEPS} title="What matters most?" note={`Pick up to ${MAX_PRIORITIES}.`} onBack={back} footer={next}>
          <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="What matters most">
            {PRIORITIES.map((p) => {
              const on = intake.priorities.includes(p.key);
              return (
                <Choice
                  key={p.key}
                  selected={on}
                  disabled={!on && intake.priorities.length >= MAX_PRIORITIES}
                  onClick={() => toggle("priorities", p.key, MAX_PRIORITIES)}
                  label={p.label}
                  sub={p.sub}
                />
              );
            })}
          </div>
        </Question>
      )}

      {step === 3 && (
        <Question step={4} total={STEPS} title="Any dealbreakers? Anything you love?" onBack={back} footer={next}>
          <div className="space-y-8">
            <div>
              <h3 className="text-sm font-medium text-slate-600">Rule out</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {DEALBREAKERS.map((d) => (
                  <Chip key={d.key} on={intake.dealbreakers.includes(d.key)} onClick={() => toggle("dealbreakers", d.key)}>
                    {d.label}
                  </Chip>
                ))}
              </div>
            </div>
            <div>
              <h3 className="text-sm font-medium text-slate-600">I’d love</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {INTERESTS.map((it) => (
                  <Chip key={it.key} on={intake.interests.includes(it.key)} onClick={() => toggle("interests", it.key)}>
                    {it.label}
                  </Chip>
                ))}
              </div>
            </div>
          </div>
        </Question>
      )}

      {step === 4 && (
        <Question
          step={5}
          total={STEPS}
          title="Anything else we should know?"
          note="Optional. Schools, pets, a partner’s job, what you’ll miss. Only the planner sees this."
          onBack={back}
          footer={
            <Button variant="primary" onClick={build} disabled={Boolean(problem) || blocked}>
              <Sparkles className="mr-1.5 h-4 w-4" />
              Build my plan
            </Button>
          }
        >
          <label htmlFor="plan-notes" className="sr-only">
            Notes for the planner
          </label>
          <textarea
            id="plan-notes"
            value={intake.notes}
            onChange={(e) => set({ notes: e.target.value })}
            rows={5}
            maxLength={NOTES_MAX + 50}
            className="w-full rounded-2xl border border-line bg-white px-4 py-3 text-base text-ink outline-none focus:border-[hsl(var(--ring))] focus:ring-4 focus:ring-sky-wash"
            placeholder="We have a dog and want a yard. A good elementary school matters."
          />
          <div className="mt-1 flex justify-end">
            <span className={cn("text-xs tabular-nums", intake.notes.trim().length > NOTES_MAX ? "text-rose-700" : "text-slate-500")}>{NOTES_MAX - intake.notes.trim().length}</span>
          </div>
          <BlockedWordNote id="plan-notes-blocked" show={blocked} />
          {problem ? (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="text-sm text-rose-700">{problem}</p>
              {fixAt !== step ? (
                <Button variant="secondary" onClick={() => setStep(fixAt)}>
                  Go to step {fixAt + 1}
                </Button>
              ) : null}
            </div>
          ) : null}
          <p className="mt-6 text-xs text-slate-500">You can make 3 plans a day. Each uses public data and AI; check details before you decide.</p>
        </Question>
      )}
    </div>
  );
}
