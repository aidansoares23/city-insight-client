import { useState, useMemo } from "react";
import { fmtMoney } from "@/lib/format";
import { NATIONAL_AVG } from "@/lib/cost-estimates";

const COST_ROWS = [
  { key: "rent",           label: "Rent" },
  { key: "groceries",      label: "Groceries" },
  { key: "utilities",      label: "Utilities" },
  { key: "transportation", label: "Transportation" },
  { key: "healthcare",     label: "Healthcare" },
  { key: "misc",           label: "Miscellaneous" },
];

/**
 * Estimates monthly costs for a city using the rent-multiplier method:
 * each non-rent category scales proportionally to how the city's rent
 * compares to the national average.
 */
function estimateMonthlyCosts(medianRent) {
  if (medianRent == null) return null;
  const multiplier = medianRent / NATIONAL_AVG.rent;
  const costs = {};
  for (const { key } of COST_ROWS) {
    costs[key] = key === "rent" ? medianRent : Math.round(NATIONAL_AVG[key] * multiplier);
  }
  costs.total = Object.values(costs).reduce((s, v) => s + v, 0);
  return costs;
}

export default function CostCalculator({ cities }) {
  const citiesWithRent = cities.filter((c) => c.data?.metrics?.medianRent != null);

  const [salary, setSalary] = useState(70000);
  const [originIdx, setOriginIdx] = useState(0);

  const costsByCityIdx = useMemo(
    () => cities.map((c) => estimateMonthlyCosts(c.data?.metrics?.medianRent ?? null)),
    [cities],
  );

  const originCosts = costsByCityIdx[originIdx];

  if (citiesWithRent.length < 2) {
    return (
      <p className="text-sm text-slate-500">
        Rent data is required for at least two cities to calculate moving costs.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1">
          <label className="text-sm text-slate-500">Your current salary</label>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-400">$</span>
            <input
              type="number"
              min={0}
              step={1000}
              value={salary}
              onChange={(e) => setSalary(Math.max(0, parseInt(e.target.value) || 0))}
              className="h-10 w-40 rounded-full border border-line bg-white pl-8 pr-4 text-sm tabular-nums text-ink outline-none focus:border-[hsl(var(--ring))] focus:ring-4 focus:ring-sky-wash"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-sm text-slate-500">Currently living in</label>
          <select
            value={originIdx}
            onChange={(e) => setOriginIdx(Number(e.target.value))}
            className="h-10 rounded-full border border-line bg-white px-4 text-sm text-ink outline-none focus:border-[hsl(var(--ring))] focus:ring-4 focus:ring-sky-wash"
          >
            {cities.map((c, i) => (
              <option key={c.slug} value={i} disabled={costsByCityIdx[i] == null}>
                {c.data?.city?.name ?? c.slug}{costsByCityIdx[i] == null ? " (no rent data)" : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Cost breakdown table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line">
            <tr>
              <th className="py-3 pr-4 text-left font-normal text-slate-500">
                Per month
              </th>
              {cities.map((c) => (
                <th key={c.slug} className="py-3 pl-4 text-right font-semibold text-ink">
                  {c.data?.city?.name ?? c.slug}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COST_ROWS.map(({ key, label }) => (
              <tr key={key} className="border-b border-line/70">
                <td className="py-2.5 pr-4 text-slate-600">{label}</td>
                {cities.map((_, i) => {
                  const costs = costsByCityIdx[i];
                  return (
                    <td key={i} className="py-2.5 pl-4 text-right tabular-nums text-ink">
                      {costs ? fmtMoney(costs[key]) : "N/A"}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr className="font-semibold">
              <td className="py-3 pr-4 text-ink">Total</td>
              {cities.map((_, i) => {
                const costs = costsByCityIdx[i];
                return (
                  <td key={i} className="py-3 pl-4 text-right text-base tabular-nums text-ink">
                    {costs ? fmtMoney(costs.total) : "N/A"}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>

      {/* Equivalent salary row */}
      {originCosts && (
        <div className="space-y-3 rounded-3xl bg-canvas px-5 py-5 sm:px-6">
          <p className="eyebrow">Salary you’d need for the same lifestyle</p>
          <div className="flex flex-wrap gap-x-10 gap-y-4">
            {cities.map((c, i) => {
              if (i === originIdx || !costsByCityIdx[i]) return null;
              const equiv = Math.round((salary * costsByCityIdx[i].total) / originCosts.total);
              const diff = equiv - salary;
              return (
                <div key={c.slug}>
                  <p className="text-sm text-slate-600">{c.data?.city?.name ?? c.slug}</p>
                  <p className="text-2xl font-semibold tabular-nums text-ink">{fmtMoney(equiv)}</p>
                  <p className="text-xs tabular-nums text-slate-500">
                    {diff === 0
                      ? "Same as your current salary"
                      : `${fmtMoney(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than now`}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <p className="text-xs text-slate-400">
        Estimates based on median rent ratios and 2024 national averages. Actual costs vary.
      </p>
    </div>
  );
}
