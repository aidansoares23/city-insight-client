import { ArrowLeft, Check } from "lucide-react";
import { Button } from "@/components/ui/Button.jsx";
import { cn } from "@/utils/utils";

/** Step-by-step question pieces shared by City Match and the move planner. */

/** Segments filled up to the current step. */
export function Progress({ current, total }) {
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
export function Choice({ selected, onClick, label, sub, disabled = false }) {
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

export function Question({ step, total, title, note, children, onBack, footer }) {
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

