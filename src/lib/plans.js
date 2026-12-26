/**
 * The move planner: intake options (mirroring the server's fixed lists), API calls,
 * and small pure helpers for the plan page. Kept free of React for testing.
 */
import api from "@/services/api";
import { apiPath } from "@/lib/apiPath";
import { postNdjson } from "@/services/askStream";
import { fmtMoney } from "@/lib/format";

export const NOTES_MAX = 500;
export const MAX_PRIORITIES = 3;

export const PRIORITIES = [
  { key: "affordability", label: "Affordability", sub: "Lower housing costs" },
  { key: "safety", label: "Safety", sub: "Lower crime" },
  { key: "residents", label: "What residents say", sub: "Higher resident ratings" },
  { key: "walkability", label: "Walkability", sub: "Errands on foot" },
  { key: "weather", label: "Pleasant weather", sub: "More comfortable days" },
  { key: "air", label: "Clean air", sub: "Lower AQI" },
  { key: "coast", label: "Near the ocean", sub: "Fewer miles to the coast" },
];

export const DEALBREAKERS = [
  { key: "hotSummers", label: "Summers over 95°F" },
  { key: "coldWinters", label: "Winter nights under 35°F" },
  { key: "poorAir", label: "Hazy air" },
  { key: "lowSafety", label: "High crime" },
  { key: "farFromCoast", label: "Over an hour from the coast" },
  { key: "bigCity", label: "A big city" },
  { key: "smallTown", label: "A small town" },
];

export const COMMUTES = [
  { value: 20, label: "20 min" },
  { value: 30, label: "30 min" },
  { value: 45, label: "45 min" },
  { value: 60, label: "An hour" },
  { value: null, label: "No limit" },
];

export const WHEN_LABELS = {
  now: "Now",
  "2-3 months before": "2–3 months before",
  "1 month before": "A month before",
  "moving week": "Moving week",
  "first month": "First month there",
};

export const EMPTY_INTAKE = {
  currentCity: null,
  workCity: null,
  maxCommuteMin: 30,
  housing: "rent",
  monthlyBudget: "",
  currentMonthlyHousing: "",
  // Sharing a rental now: the whole place's rent, and whether the next place is shared the same way.
  sharesNow: false,
  currentWholeRent: "",
  shareNewPlace: true,
  household: { adults: 1, kids: 0 },
  priorities: [],
  interests: [],
  dealbreakers: [],
  notes: "",
};

/** A whole dollar amount from a text box: the number, null when blank, NaN when not valid. */
export function parseDollars(value) {
  const v = String(value ?? "").replace(/[$,\s]/g, "");
  if (!v) return null;
  return /^\d{1,6}$/.test(v) ? Number(v) : NaN;
}

/** What's still missing before the intake can be sent, as a sentence, or "" when it's ready. */
export function intakeProblem(intake) {
  const budget = parseDollars(intake.monthlyBudget);
  if (budget == null) return "Add a monthly housing budget.";
  if (Number.isNaN(budget) || budget < 500 || budget > 20000) return "The budget should be between $500 and $20,000 a month.";
  const today = parseDollars(intake.currentMonthlyHousing);
  if (Number.isNaN(today) || today > 20000) return "What you pay now should be a dollar amount.";
  if (intake.sharesNow) {
    const whole = parseDollars(intake.currentWholeRent);
    if (today == null) return "Add what you pay now, so we can work out your share.";
    if (whole == null || Number.isNaN(whole) || whole < 1) return "Add the whole place's rent, or switch to “Just me”.";
    if (whole < today) return "The whole place's rent can't be less than your part.";
  }
  if (intake.notes.trim().length > NOTES_MAX) return `Notes can be up to ${NOTES_MAX} characters.`;
  return "";
}

/** The step (from 0) where `intakeProblem` can be fixed: today's housing, the budget, or the notes. */
export function problemStep(intake) {
  if (!intakeProblem(intake)) return null;
  const budget = parseDollars(intake.monthlyBudget);
  if (budget == null || Number.isNaN(budget) || budget < 500 || budget > 20000) return 1;
  return intakeProblem({ ...intake, notes: "" }) ? 0 : 4;
}

/** The intake as the server wants it. */
export function toRequest(intake) {
  const today = parseDollars(intake.currentMonthlyHousing);
  const whole = intake.sharesNow ? parseDollars(intake.currentWholeRent) : null;
  const sharing = Number.isFinite(whole) && whole > 0;
  return {
    currentCity: intake.currentCity || null,
    workCity: intake.workCity || null,
    maxCommuteMin: intake.workCity ? intake.maxCommuteMin : null,
    housing: intake.housing,
    monthlyBudget: parseDollars(intake.monthlyBudget),
    currentMonthlyHousing: Number.isFinite(today) ? today : null,
    currentWholeRent: sharing ? whole : null,
    shareNewPlace: sharing && intake.housing === "rent" && intake.shareNewPlace,
    household: { adults: intake.household.adults, kids: intake.household.kids },
    priorities: intake.priorities,
    interests: intake.interests,
    dealbreakers: intake.dealbreakers,
    notes: intake.notes.trim(),
  };
}

/** A saved plan's intake back into the form, for "Edit and re-run". */
export function fromSaved(intake = {}) {
  return {
    ...EMPTY_INTAKE,
    ...intake,
    monthlyBudget: intake.monthlyBudget != null ? String(intake.monthlyBudget) : "",
    currentMonthlyHousing: intake.currentMonthlyHousing != null ? String(intake.currentMonthlyHousing) : "",
    sharesNow: intake.currentWholeRent != null,
    currentWholeRent: intake.currentWholeRent != null ? String(intake.currentWholeRent) : "",
    shareNewPlace: intake.currentWholeRent != null ? Boolean(intake.shareNewPlace) : true,
    household: { ...EMPTY_INTAKE.household, ...(intake.household ?? {}) },
    notes: intake.notes ?? "",
  };
}

/** "+$420 vs. now" / "−$180 vs. now" / "Same as now", or null. */
export function vsTodayLabel(delta) {
  if (delta == null || !Number.isFinite(delta)) return null;
  if (Math.abs(delta) < 25) return "Same as now";
  return `${delta > 0 ? "+" : "−"}${fmtMoney(Math.abs(delta))} vs. now`;
}

/** Commute words: "22 min drive", "about 40 min (rough)". */
export function commuteLabel(facts) {
  if (facts?.commuteMin == null) return null;
  if (facts.commuteMin === 0) return "Same city as work";
  return facts.commuteEstimated ? `About ${facts.commuteMin} min (rough)` : `${facts.commuteMin} min drive`;
}

/** The Compare link for up to three shortlisted cities. */
export function compareLinkFor(shortlist = []) {
  const top = shortlist.slice(0, 3);
  if (top.length < 2) return null;
  return `/compare?${top.map((c, i) => `${"abc"[i]}=${encodeURIComponent(c.slug)}`).join("&")}`;
}

/** A city page link that opens Ask a local with a question filled in. */
export function askLocalsLink(slug, question) {
  const q = String(question ?? "").slice(0, 200);
  return `/cities/${encodeURIComponent(slug)}${q ? `?ask=${encodeURIComponent(q)}` : ""}#ask-a-local`;
}

/** Checklist items grouped by phase, in time order, each with its index in the plan. */
export function groupChecklist(checklist = []) {
  const order = Object.keys(WHEN_LABELS);
  const groups = new Map();
  checklist.forEach((item, index) => {
    if (!groups.has(item.when)) groups.set(item.when, []);
    groups.get(item.when).push({ ...item, index });
  });
  return [...groups.entries()]
    .sort(([a], [b]) => order.indexOf(a) - order.indexOf(b))
    .map(([when, items]) => ({ when, label: WHEN_LABELS[when] ?? when, items }));
}

// ─── API ─────────────────────────────────────────────────────────────────────

/** Builds a plan, streaming status lines to `onStatus`; resolves to the saved plan. */
export async function createPlan(intake, { onStatus = () => {}, signal } = {}) {
  const done = await postNdjson("/api/plans", toRequest(intake), {
    signal,
    onEvent: (e) => {
      if (e.type === "status" && e.text) onStatus(e.text);
    },
  });
  return done.plan;
}

export function fetchPlans() {
  return api.get("/plans").then((res) => res.data?.plans ?? []);
}

export function fetchPlan(id) {
  return api.get(apiPath`/plans/${id}`).then((res) => res.data.plan);
}

export function saveChecklist(id, checklistDone) {
  return api.patch(apiPath`/plans/${id}`, { checklistDone }).then((res) => res.data.checklistDone);
}

export function deletePlan(id) {
  return api.delete(apiPath`/plans/${id}`);
}
