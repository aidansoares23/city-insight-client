import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { loginState } from "@/lib/routing";
import { Button } from "@/components/ui/Button.jsx";
import { useLivabilityWeights } from "@/auth/livabilityWeights";
import { BALANCED, WEIGHT_KEYS, WEIGHT_LABELS, sameWeights } from "@/lib/personalFit";

const LEVELS = ["Not at all", "A little", "Somewhat", "A lot", "Most"];
const levelFor = (n) => LEVELS[Math.min(LEVELS.length - 1, Math.floor(n / 2.5))];

/**
 * Sliders for the person's livability priorities. Changes are a draft until saved;
 * "Use balanced" clears them so the site's own score shows again.
 */
export default function LivabilityPriorities({ onDone, compact = false }) {
  const { weights, setWeights, signedIn } = useLivabilityWeights();
  const location = useLocation();
  const [draft, setDraft] = useState(null); // null: showing what's saved
  const [status, setStatus] = useState({ saving: false, error: "", saved: false });
  const current = draft ?? weights ?? BALANCED;
  const dirty = draft != null && !sameWeights(draft, weights);
  const allZero = WEIGHT_KEYS.every((k) => Number(current[k]) === 0);

  async function save(next) {
    setStatus({ saving: true, error: "", saved: false });
    try {
      await setWeights(next);
      setDraft(null);
      setStatus({ saving: false, error: "", saved: true });
      onDone?.();
    } catch {
      setStatus({ saving: false, error: "Couldn’t save. Please try again.", saved: false });
    }
  }

  return (
    <div className="space-y-6">
      <p className="max-w-2xl text-[15px] text-slate-600">
        {compact
          ? null
          : weights
            ? "Livability scores across the site follow these priorities. "
            : "You’re seeing the balanced score. Move the sliders to weigh what matters to you. "}
        {signedIn ? null : (
          <>
            Saved in this browser;{" "}
            <Link to="/login" state={loginState(location)} className="underline underline-offset-4">sign in</Link> to keep them on every device.{" "}
          </>
        )}
        Prefer questions? <Link to="/quiz" className="underline underline-offset-4">Take City Match</Link>.
      </p>
      <div className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
        {WEIGHT_KEYS.map((key) => (
          <label key={key} className="block">
            <span className="flex items-baseline justify-between gap-3">
              <span className="font-medium text-ink">{WEIGHT_LABELS[key].label}</span>
              <span className="text-sm text-slate-500">{levelFor(current[key])}</span>
            </span>
            <input
              type="range"
              min={0}
              max={10}
              step={0.5}
              value={current[key]}
              onChange={(e) => {
                setDraft({ ...current, [key]: Number(e.target.value) });
                setStatus((s) => ({ ...s, saved: false }));
              }}
              className="mt-2 w-full accent-ink"
              aria-describedby={`hint-${key}`}
            />
            <span id={`hint-${key}`} className="text-xs text-slate-500">{WEIGHT_LABELS[key].hint}</span>
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" onClick={() => save(draft)} disabled={!dirty || allZero || status.saving}>
          {status.saving ? "Saving…" : "Save priorities"}
        </Button>
        {weights || draft ? (
          <Button variant="ghost" onClick={() => save(null)} disabled={status.saving}>
            Use balanced
          </Button>
        ) : null}
        {status.saved ? <span className="text-sm text-slate-500">Saved.</span> : null}
        {allZero ? <span className="text-sm text-slate-500">Pick at least one thing that matters.</span> : null}
        {status.error ? <span className="text-sm text-[hsl(var(--destructive))]">{status.error}</span> : null}
      </div>
    </div>
  );
}
