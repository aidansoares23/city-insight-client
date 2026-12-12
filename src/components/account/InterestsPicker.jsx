import { useState } from "react";
import { usePersonal } from "@/auth/personal";
import { INTERESTS } from "@/lib/interests";
import { errorText } from "@/lib/errors";
import { cn } from "@/utils/utils";

/** Tap-to-pick interests; each tap saves. */
export default function InterestsPicker() {
  const { interests, setInterests } = usePersonal();
  const [error, setError] = useState(null);

  function toggle(key) {
    const next = interests.includes(key) ? interests.filter((k) => k !== key) : [...interests, key];
    setError(null);
    setInterests(next).catch((err) => setError(errorText(err, "Couldn't save that.")));
  }

  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap gap-2">
        {INTERESTS.map((i) => {
          const on = interests.includes(i.key);
          return (
            <button
              key={i.key}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(i.key)}
              className={cn(
                "rounded-full border px-4 py-2 text-sm font-medium transition",
                on ? "border-ink bg-ink text-white" : "border-line bg-white text-slate-600 hover:border-slate-300",
              )}
            >
              {i.label}
            </button>
          );
        })}
      </div>
      {error && <p className="mt-3 text-sm text-rose-700">{error}</p>}
      <p className="mt-4 text-sm text-slate-500">
        City pages show a "For you" line, and day trips lean toward these. Your livability score doesn't change.
      </p>
    </div>
  );
}
