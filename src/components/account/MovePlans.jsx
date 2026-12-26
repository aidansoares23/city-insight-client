import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { useApiResource } from "@/hooks/useApiResource";
import { useAiStatus } from "@/hooks/useAiStatus";
import { fetchPlans } from "@/lib/plans";
import { Button } from "@/components/ui/Button.jsx";
import { Loading } from "@/components/ui/Loading.jsx";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";

/** Account > Your move plans: saved plans, newest first, and a way to make one. */
export default function MovePlans() {
  const { ask: aiOn } = useAiStatus();
  const { data: plans, loading, error } = useApiResource(fetchPlans, [], { initial: [] });

  if (loading) return <Loading />;
  if (error) return <ErrorMessage message="Couldn't load your plans." />;

  const makeOne =
    aiOn === false ? null : (
      <Button variant={plans.length ? "secondary" : "primary"} asChild>
        <Link to="/plan">
          <Sparkles className="mr-1.5 h-4 w-4" />
          {plans.length ? "Make another plan" : "Plan a move"}
        </Link>
      </Button>
    );

  if (!plans.length) {
    return (
      <div className="max-w-2xl">
        <p className="text-slate-600">
          Tell us your budget, work and what matters, and we&apos;ll shortlist cities that fit, with costs, commutes, what locals say and a checklist.
        </p>
        <div className="mt-5">{makeOne}</div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl">
      <ul className="space-y-3">
        {plans.map((p) => (
          <li key={p.id}>
            <Link to={`/plans/${p.id}`} className="block rounded-2xl bg-canvas px-5 py-4 transition-colors hover:bg-sky-wash/60">
              <p className="font-medium text-ink">{p.cities.map((c) => c.name).join(", ") || "Move plan"}</p>
              <p className="mt-1 text-xs text-slate-500">
                {new Date(p.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                {" · "}
                {p.housing === "buy" ? "Buying" : "Renting"}
                {p.checklistTotal ? ` · ${p.checklistDone} of ${p.checklistTotal} steps done` : ""}
              </p>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-5">{makeOne}</div>
    </div>
  );
}
