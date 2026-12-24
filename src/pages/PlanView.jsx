import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { GitCompareArrows, MessageCircleQuestion, Pencil, Quote, Trash2 } from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useApiResource } from "@/hooks/useApiResource";
import { track } from "@/lib/usageEvents";
import { fmtMoney } from "@/lib/format";
import {
  askLocalsLink,
  commuteLabel,
  compareLinkFor,
  deletePlan,
  fetchPlan,
  groupChecklist,
  saveChecklist,
  vsTodayLabel,
} from "@/lib/plans";
import PageHero from "@/components/layout/PageHero";
import PageSection from "@/components/layout/PageSection";
import CityImage from "@/components/city/CityImage";
import { Button } from "@/components/ui/Button.jsx";
import { Loading } from "@/components/ui/Loading.jsx";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";
import { cn } from "@/utils/utils";

const RELAXED_WORDS = { budget: "budget (up to 20% over)", commute: "commute (up to 20 minutes longer)" };

function Fact({ label, value, sub }) {
  if (value == null) return null;
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-[15px] font-medium text-ink">{value}</dd>
      {sub ? <dd className="text-xs text-slate-500">{sub}</dd> : null}
    </div>
  );
}

function ShortlistCard({ city, rank, housing }) {
  const f = city.facts ?? {};
  const open = () => track("plan_city_opened", { city: city.slug, rank });
  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-white">
      <Link to={`/cities/${city.slug}`} onClick={open} className="block aspect-[16/7] bg-sky-wash">
        <CityImage slug={city.slug} name={city.name} size="large" />
      </Link>
      <div className="p-6 sm:p-7">
        <p className="text-xs font-medium text-slate-500">{rank === 1 ? "Top pick" : `Pick ${rank}`}</p>
        <h3 className="mt-1 text-2xl font-semibold text-ink">
          <Link to={`/cities/${city.slug}`} onClick={open} className="hover:underline underline-offset-4">
            {city.name}
          </Link>
        </h3>

        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
          <Fact
            label={housing === "buy" ? "Owning a median home" : f.shared ? "Your share of rent" : "Median rent"}
            value={f.housingCost != null ? `${fmtMoney(f.housingCost)}/mo` : null}
            sub={[vsTodayLabel(f.vsToday), f.shared && f.medianRent != null ? `of ${fmtMoney(f.medianRent)} median` : null].filter(Boolean).join(" · ")}
          />
          <Fact label="Commute" value={commuteLabel(f)} />
          <Fact label="Safety" value={f.safetyScore != null ? `${f.safetyScore.toFixed(1)} / 10` : null} />
          <Fact label="Livability" value={f.livabilityScore != null ? `${Math.round(f.livabilityScore)} / 100` : null} />
        </dl>

        {city.why ? <p className="mt-6 leading-relaxed text-slate-700">{city.why}</p> : null}
        {city.tradeoffs ? (
          <p className="mt-3 text-[15px] leading-relaxed text-slate-500">
            <span className="font-medium text-slate-600">Worth knowing:</span> {city.tradeoffs}
          </p>
        ) : null}

        {city.localQuote ? (
          <blockquote className="mt-5 flex gap-3 rounded-2xl bg-canvas px-5 py-4">
            <Quote className="mt-0.5 h-4 w-4 shrink-0 text-sky-deep" aria-hidden="true" />
            <p className="break-words text-[15px] leading-relaxed text-slate-700">
              {city.localQuote}
              <span className="mt-1 block text-xs font-medium text-sky-deep">A local, on City Insight</span>
            </p>
          </blockquote>
        ) : null}

        {city.askLocals ? (
          <Link
            to={askLocalsLink(city.slug, city.askLocals)}
            className="mt-5 inline-flex items-start gap-2 text-[15px] font-medium text-sky-deep underline-offset-4 hover:underline"
          >
            <MessageCircleQuestion className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Ask locals: “{city.askLocals}”</span>
          </Link>
        ) : null}
      </div>
    </article>
  );
}

function CostTable({ shortlist, today, housing }) {
  const anyCommute = shortlist.some((c) => c.facts?.commuteMin != null);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-left text-[15px]">
        <thead className="text-xs text-slate-500">
          <tr className="border-b border-line">
            <th className="py-2 pr-4 font-medium">City</th>
            <th className="py-2 pr-4 font-medium">{housing === "buy" ? "Owning / mo" : shortlist.some((c) => c.facts?.shared) ? "Your share / mo" : "Rent / mo"}</th>
            <th className="py-2 pr-4 font-medium">vs. today</th>
            {anyCommute && <th className="py-2 pr-4 font-medium">Commute</th>}
            <th className="py-2 pr-4 font-medium">Rent share of income</th>
          </tr>
        </thead>
        <tbody>
          {today && (
            <tr className="border-b border-line text-slate-500">
              <td className="py-3 pr-4">{today.source === "you" ? (shortlist.some((c) => c.facts?.shared) ? "Your part now" : "What you pay now") : `${today.name} (now)`}</td>
              <td className="py-3 pr-4 tabular-nums">{fmtMoney(today.cost)}</td>
              <td className="py-3 pr-4">—</td>
              {anyCommute && <td className="py-3 pr-4" />}
              <td className="py-3 pr-4" />
            </tr>
          )}
          {shortlist.map((c) => (
            <tr key={c.slug} className="border-b border-line">
              <td className="py-3 pr-4 font-medium text-ink">{c.name}</td>
              <td className="py-3 pr-4 tabular-nums">{c.facts?.housingCost != null ? fmtMoney(c.facts.housingCost) : "—"}</td>
              <td className={cn("py-3 pr-4 tabular-nums", c.facts?.vsToday > 0 ? "text-rose-700" : c.facts?.vsToday < 0 ? "text-emerald-700" : "")}>
                {c.facts?.vsToday != null ? `${c.facts.vsToday > 0 ? "+" : c.facts.vsToday < 0 ? "−" : ""}${fmtMoney(Math.abs(c.facts.vsToday))}` : "—"}
              </td>
              {anyCommute && <td className="py-3 pr-4">{commuteLabel(c.facts) ?? "—"}</td>}
              <td className="py-3 pr-4 tabular-nums">{c.facts?.rentToIncome != null ? `${Math.round(c.facts.rentToIncome * 100)}%` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Checklist({ plan, onChange }) {
  const [done, setDone] = useState(() => new Set(plan.checklistDone ?? []));
  const [error, setError] = useState("");
  const groups = groupChecklist(plan.result?.checklist);

  async function toggle(index) {
    const prev = done;
    const next = new Set(done);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    setDone(next);
    setError("");
    try {
      const saved = await saveChecklist(plan.id, [...next]);
      onChange?.(saved);
    } catch {
      setDone(prev);
      setError("Couldn’t save that. Try again.");
    }
  }

  return (
    <div className="max-w-2xl space-y-8">
      {groups.map((g) => (
        <div key={g.when}>
          <h3 className="text-sm font-medium text-slate-500">{g.label}</h3>
          <ul className="mt-3 space-y-2">
            {g.items.map((item) => (
              <li key={item.index}>
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl px-3 py-2 hover:bg-canvas">
                  <input type="checkbox" checked={done.has(item.index)} onChange={() => toggle(item.index)} className="mt-1 h-4 w-4 accent-ink" />
                  <span className={cn("leading-relaxed", done.has(item.index) ? "text-slate-400 line-through" : "text-slate-700")}>{item.task}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <ErrorMessage message={error} />
    </div>
  );
}

/** /plans/:id: a saved move plan. Arrives with the plan in router state right after it's built. */
export default function PlanView() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const passed = location.state?.plan?.id === id ? location.state.plan : null;
  const { data: plan, loading, error } = useApiResource(() => (passed ? Promise.resolve(passed) : fetchPlan(id)), [id], { initial: passed });
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  usePageTitle("Your move plan");

  if (loading && !plan) return <Loading />;
  if (error || !plan) {
    return (
      <div className="pt-10">
        <ErrorMessage message={error?.response?.status === 404 ? "That plan doesn’t exist, or it isn’t yours." : "Couldn’t load this plan."} />
        <Link to="/account#plans" className="mt-4 inline-block font-medium text-sky-deep underline-offset-4 hover:underline">
          Your plans
        </Link>
      </div>
    );
  }

  const r = plan.result ?? {};
  const shortlist = r.shortlist ?? [];
  const housing = plan.intake?.housing ?? "rent";
  const compare = compareLinkFor(shortlist);
  const made = new Date(plan.createdAt).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });

  async function remove() {
    if (!window.confirm("Delete this plan? This can’t be undone.")) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deletePlan(plan.id);
      navigate("/account#plans", { replace: true });
    } catch {
      setDeleting(false);
      setDeleteError("Couldn’t delete the plan. Try again.");
    }
  }

  return (
    <div className="animate-in fade-in duration-300">
      <PageHero title="Your move plan" description={r.summary || `Made ${made}.`} />
      <p className="mt-2 text-sm text-slate-500">Made {made}</p>

      {(r.relaxed?.length > 0 || r.fallback) && (
        <div className="mt-6 max-w-2xl space-y-2 rounded-2xl bg-sky-wash/60 px-5 py-3.5 text-sm leading-relaxed text-slate-700">
          {r.relaxed?.length > 0 && <p>Few cities fit exactly, so we loosened your {r.relaxed.map((k) => RELAXED_WORDS[k] ?? k).join(" and ")}.</p>}
          {r.fallback && <p>These picks come from the numbers alone; the written plan wasn’t available this time. Try again later for the full version.</p>}
        </div>
      )}

      <div className="mt-12 space-y-20">
        <PageSection id="shortlist" title="Your shortlist">
          <ul className="grid gap-8 lg:grid-cols-2">
            {shortlist.map((c, i) => (
              <li key={c.slug}>
                <ShortlistCard city={c} rank={i + 1} housing={housing} />
              </li>
            ))}
          </ul>
        </PageSection>

        <PageSection id="costs" title="What it costs you" subtitle="Monthly housing compared with today. Medians, so your own costs will differ.">
          <CostTable shortlist={shortlist} today={r.today} housing={housing} />
          {r.assumptions && (
            <p className="mt-4 max-w-2xl text-xs text-slate-500">
              Owning assumes {Math.round(r.assumptions.downPayment * 100)}% down, a {r.assumptions.years}-year mortgage at {(r.assumptions.rate * 100).toFixed(1)}%, and{" "}
              {(r.assumptions.taxAndInsuranceYearly * 100).toFixed(2)}% of the home’s value a year for property tax and insurance.
            </p>
          )}
          <p className="mt-2 max-w-2xl text-xs text-slate-500">
            Rent, income and home values: U.S. Census ACS. Drive times: OpenStreetMap routing, without traffic.{" "}
            <Link to="/methodology" className="underline underline-offset-4 hover:text-ink">
              How we use the data
            </Link>
          </p>
        </PageSection>

        {(r.checklist ?? []).length > 0 && (
          <PageSection id="checklist" title="Your checklist" subtitle="Tick things off as you go. It’s saved to this plan.">
            <Checklist plan={plan} />
          </PageSection>
        )}
      </div>

      <div className="mt-16 flex flex-wrap items-center gap-3 border-t border-line pt-6">
        {compare && (
          <Button variant="primary" asChild>
            <Link to={compare}>
              <GitCompareArrows className="mr-1.5 h-4 w-4" />
              Compare these
            </Link>
          </Button>
        )}
        <Button variant="secondary" onClick={() => navigate("/plan", { state: { intake: plan.intake } })}>
          <Pencil className="mr-1.5 h-4 w-4" />
          Edit and re-run
        </Button>
        <Button variant="ghost" onClick={remove} disabled={deleting}>
          <Trash2 className="mr-1.5 h-4 w-4" />
          Delete plan
        </Button>
      </div>
      <ErrorMessage message={deleteError} className="mt-4" />
      <p className="mt-6 max-w-2xl text-xs text-slate-500">
        The written parts of this plan are by AI, from City Insight’s data and what locals have posted. Visit and check before you decide.
      </p>
    </div>
  );
}
