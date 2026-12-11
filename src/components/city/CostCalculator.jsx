import { useState } from "react";
import { fmtMoney } from "@/lib/format";
import { RENT_RULE, rentGap, rentPicture } from "@/lib/rent";

const pct = (share) => `${Math.round(share * 100)}%`;

const thousands = (n) => `$${Math.round(n / 1000)}K`;

function ShareBar({ share, color }) {
  return (
    <div className="relative mt-2 h-1.5 rounded-full bg-white" aria-hidden="true">
      <div
        className="h-full rounded-full"
        style={{ width: `${Math.min(share, 1) * 100}%`, backgroundColor: color }}
      />
      {/* The 30% guideline */}
      <div className="absolute -top-1 h-3.5 w-px bg-slate-400" style={{ left: `${RENT_RULE * 100}%` }} />
    </div>
  );
}

/**
 * What rent would take out of a paycheck in each compared city, next to what it takes
 * from locals. Only real numbers: Census rent and family income. Other costs (food,
 * gas, healthcare) vary far less between cities, so they aren't guessed at.
 */
export default function CostCalculator({ cities }) {
  const [income, setIncome] = useState(70000);
  const items = cities.map((c) => ({
    slug: c.slug,
    name: c.data?.city?.name ?? c.slug,
    color: c.color?.stroke ?? "hsl(var(--ink))",
    ...(rentPicture(c.data?.metrics, income) ?? { rent: null }),
  }));
  const gap = rentGap(items);

  return (
    <div className="space-y-6">
      <label className="block max-w-xs">
        <span className="text-sm text-slate-500">Your yearly income</span>
        <div className="relative mt-1">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-500">$</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            step={5000}
            value={income || ""}
            onChange={(e) => setIncome(Math.max(0, parseInt(e.target.value, 10) || 0))}
            className="h-10 w-44 rounded-full border border-line bg-white pl-8 pr-4 text-sm tabular-nums text-ink outline-none focus:border-[hsl(var(--ring))] focus:ring-4 focus:ring-sky-wash"
          />
        </div>
      </label>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((c) => (
          <div key={c.slug} className="rounded-3xl bg-canvas px-5 py-5">
            <p className="flex items-center gap-2 text-sm font-medium text-slate-600">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />
              {c.name}
            </p>
            {c.rent == null ? (
              <p className="mt-3 text-slate-500">No rent data yet.</p>
            ) : (
              <>
                <p className="mt-2 text-3xl font-semibold tabular-nums text-ink">
                  {fmtMoney(c.rent)}
                  <span className="ml-1 text-base font-normal text-slate-500">/mo</span>
                </p>
                <p className="text-xs text-slate-500">Typical rent, utilities included</p>
                {c.yourShare != null ? (
                  <div className="mt-4">
                    <p className="text-[15px] text-ink">
                      <span className="font-semibold tabular-nums">{pct(c.yourShare)}</span> of your income
                    </p>
                    <ShareBar share={c.yourShare} color={c.color} />
                    <p className="mt-1.5 text-xs text-slate-500">
                      {c.yourShare > RENT_RULE ? "Over" : "Within"} the 30% rule of thumb
                    </p>
                  </div>
                ) : null}
                {c.localShare != null ? (
                  <p className="mt-3 text-xs text-slate-500">
                    Locals: {pct(c.localShare)} of a typical family income ({thousands(c.localIncome)})
                  </p>
                ) : null}
              </>
            )}
          </div>
        ))}
      </div>

      {gap && gap.perYear > 0 ? (
        <p className="text-[15px] text-slate-600">
          Rent in <span className="font-medium text-ink">{gap.cheapest.name}</span> runs about{" "}
          <span className="font-medium tabular-nums text-ink">{fmtMoney(gap.perYear)} a year</span> less than in{" "}
          {gap.priciest.name}.
        </p>
      ) : null}

      <p className="text-xs text-slate-500">
        Census median gross rent and median family income. Groceries, gas and other everyday costs vary much
        less from city to city than rent does, so we don’t estimate them.
      </p>
    </div>
  );
}
