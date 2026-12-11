import { cn } from "@/utils/utils";

/** A calm white panel with a heading and optional note/action. */
export function Panel({ title, note, action, children, className }) {
  return (
    <section className={cn("rounded-3xl border border-line bg-white p-5 sm:p-6", className)}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-lg font-semibold text-ink">{title}</h2>}
            {note && <p className="mt-0.5 text-sm text-slate-500">{note}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** One number with a label underneath. */
export function Stat({ label, value, hint }) {
  return (
    <div className="rounded-3xl border border-line bg-white px-5 py-4">
      <div className="text-3xl font-semibold tabular-nums text-ink">{value}</div>
      <div className="mt-0.5 text-sm text-slate-500">{label}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

/** Tiny per-day bars (oldest → today). Screen readers get the total and today's count. */
export function DayBars({ label, days }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const total = days.reduce((s, d) => s + d.count, 0);
  const today = days.at(-1)?.count ?? 0;
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-slate-600">{label}</span>
        <span className="tabular-nums text-slate-500">
          {total} in {days.length} days · {today} today
        </span>
      </div>
      <div
        role="img"
        aria-label={`${label}: ${total} in the last ${days.length} days, ${today} today`}
        className="mt-2 flex h-12 items-end gap-1"
      >
        {days.map((d) => (
          <div
            key={d.day}
            title={`${d.day}: ${d.count}`}
            className={cn("flex-1 rounded-t-sm", d.count ? "bg-sky-deep" : "bg-line")}
            style={{ height: d.count ? `${Math.max(12, (d.count / max) * 100)}%` : "3px" }}
          />
        ))}
      </div>
    </div>
  );
}

/** Small rounded button used for row actions. */
export function RowButton({ tone = "default", className, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        tone === "danger"
          ? "border-rose-200 text-rose-700 hover:bg-rose-50"
          : "border-line text-slate-700 hover:bg-canvas",
        className,
      )}
      {...props}
    />
  );
}

/** Inline success/error line under an action. */
export function Notice({ kind = "ok", children }) {
  if (!children) return null;
  return (
    <p
      role={kind === "error" ? "alert" : "status"}
      className={cn("mt-3 text-sm", kind === "error" ? "text-rose-600" : "text-emerald-700")}
    >
      {children}
    </p>
  );
}
