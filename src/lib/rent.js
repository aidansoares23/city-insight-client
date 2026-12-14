/**
 * Rent against income, from the two Census numbers we have for every city:
 * median gross rent (rent plus utilities) and median family income.
 */

/** The common rule of thumb: rent should take at most 30% of income. */
export const RENT_RULE = 0.3;

const num = (v) => (v != null && Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null);

/**
 * @param {{ medianRent?: number, medianFamilyIncome?: number, medianIncome?: number }} metrics
 * @param {number} income yearly income to compare against
 * @returns {{ rent, yourShare, localIncome, localShare } | null} shares are 0-1; null without rent
 */
export function rentPicture(metrics, income) {
  const rent = num(metrics?.medianRent);
  if (rent == null) return null;
  const yours = num(income);
  const localIncome = num(metrics?.medianFamilyIncome) ?? num(metrics?.medianIncome);
  return {
    rent,
    yourShare: yours ? (rent * 12) / yours : null,
    localIncome,
    localShare: localIncome ? (rent * 12) / localIncome : null,
  };
}

/** Cheapest and priciest of the cities with rent, and the yearly gap; null if fewer than two. */
export function rentGap(items) {
  const withRent = items.filter((x) => x.rent != null);
  if (withRent.length < 2) return null;
  const sorted = [...withRent].sort((a, b) => a.rent - b.rent);
  const cheapest = sorted[0];
  const priciest = sorted.at(-1);
  return { cheapest, priciest, perYear: (priciest.rent - cheapest.rent) * 12 };
}

/**
 * The years an ACS 5-year release covers, from the sync source the API reports
 * (`metrics.meta.metricsSync.source`, e.g. "acs:2024" -> "2020–24"). Null when unknown.
 * @param {string|undefined} source
 */
export function acsPeriod(source) {
  const year = Number(String(source ?? "").match(/^acs:(\d{4})/)?.[1]);
  if (!Number.isInteger(year) || year < 2009) return null;
  return `${year - 4}–${String(year).slice(-2)}`;
}
