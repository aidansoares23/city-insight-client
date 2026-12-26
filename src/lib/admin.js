import api from "@/services/api";
import { errorText as apiErrorText } from "@/lib/errors";
import { apiPath } from "@/lib/apiPath";
import { REPORT_REASONS } from "@/lib/reactions";

export { timeAgo } from "@/lib/datetime";

/** Admin API calls. The server checks the ADMIN_EMAILS allowlist on every one. */
export const adminApi = {
  overview: () => api.get("/admin/overview").then((r) => r.data),
  reviews: (params) => api.get("/admin/reviews", { params }).then((r) => r.data),
  hideReview: (id) => api.post(apiPath`/admin/reviews/${id}/hide`).then((r) => r.data),
  unhideReview: (id) => api.post(apiPath`/admin/reviews/${id}/unhide`).then((r) => r.data),
  deleteReview: (id) => api.delete(apiPath`/admin/reviews/${id}`).then((r) => r.data),
  reports: () => api.get("/admin/reports").then((r) => r.data?.reports ?? []),
  dismissReports: (id) => api.post(apiPath`/admin/reports/${id}/dismiss`).then((r) => r.data),
  // Ask a local: `target` is { cityId, questionId, answerId } (answerId null for a question).
  questionReports: () => api.get("/admin/question-reports").then((r) => r.data?.reports ?? []),
  removeQuestionPost: (target) => api.post("/admin/question-reports/remove", target).then((r) => r.data),
  dismissQuestionReports: (target) => api.post("/admin/question-reports/dismiss", target).then((r) => r.data),
  livability: (dryRun) => api.post("/admin/data/livability", { dryRun }).then((r) => r.data),
  reload: () => api.post("/admin/data/reload").then((r) => r.data),
  // These can be slow (OpenAQ retries, a model call, OpenStreetMap often 30–60s), so no client timeout.
  resync: (body) => api.post("/admin/data/resync", body, { timeout: 0 }).then((r) => r.data),
  summary: (cityId) => api.post("/admin/data/summary", { cityId }, { timeout: 0 }).then((r) => r.data),
  attractions: (cityId) => api.post("/admin/data/attractions", { cityId }, { timeout: 0 }).then((r) => r.data),
  dataRuns: () => api.get("/admin/data/runs").then((r) => r.data?.runs ?? []),
  cityHistory: (slug) => api.get(apiPath`/admin/data/history/${slug}`).then((r) => r.data),
  aiSettings: () => api.get("/admin/settings/ai").then((r) => r.data),
  setAiSettings: (patch) => api.put("/admin/settings/ai", patch).then((r) => r.data),
  users: () => api.get("/admin/users").then((r) => r.data),
  resetQuota: (uid) => api.post(apiPath`/admin/users/${uid}/quota-reset`).then((r) => r.data),
  suspend: (uid, suspended) =>
    api.post(apiPath`/admin/users/${uid}/suspend`, { suspended }).then((r) => r.data),
};

const REASON_LABELS = Object.fromEntries(REPORT_REASONS.map((r) => [r.key, r.label]));

/** "2 reports: Spam or an ad (2), Hateful or harassing (1)" */
export function reportSummary(report) {
  const reasons = Object.entries(report.reasons ?? {})
    .sort((a, b) => b[1] - a[1])
    .map(([key, n]) => `${REASON_LABELS[key] ?? key}${n > 1 ? ` (${n})` : ""}`)
    .join(", ");
  return `${report.count} ${report.count === 1 ? "report" : "reports"}: ${reasons}`;
}

/** Dollars for small AI amounts: "$0", "<$0.01", "$0.43", "$12.50". */
export function fmtUsd(n) {
  const v = Number(n) || 0;
  if (v === 0) return "$0";
  if (v < 0.01) return "<$0.01";
  return `$${v.toFixed(2)}`;
}

const METRIC_LABELS = {
  population: "Population",
  medianRent: "Median rent",
  medianIncome: "Median income",
  medianFamilyIncome: "Family income",
  safetyScore: "Safety score",
  crimeIndexPer100k: "Crime per 100K",
  aqiValue: "Air quality (AQI)",
  pm25Avg: "PM2.5",
  walkIndex: "Walkability (EPA)",
  oceanMiles: "Miles to ocean",
  countyName: "County",
  summerHighF: "Summer high (°F)",
  winterLowF: "Winter low (°F)",
  comfortableDays: "Comfortable days",
  warmDays: "Warm days",
  hotDays: "Hot days",
  rainyDays: "Rainy days",
  score: "Livability",
  version: "Formula",
  places: "Things to do",
};

/** What each history entry came from, in plain words. */
const SOURCE_LABELS = {
  metricsSync: "Census",
  safetySync: "FBI safety",
  airQualitySync: "Air quality",
  publicDataSync: "Climate & walkability",
  livability: "Livability",
  attractions: "Things to do",
  "cli: metrics": "Census sync",
  "cli: safety-api": "FBI safety sync",
  "cli: safety": "Safety sync (CSV)",
  "cli: air-quality": "Air quality sync",
  "cli: public-data": "Climate & walkability load",
  "cli: attractions": "Things-to-do sync",
  "cli: livability": "Livability recompute",
  "cli: weekly-refresh": "Weekly refresh",
  "livability recompute": "Livability recompute",
  "admin attractions": "Admin things-to-do refresh",
};

/** "FBI safety sync", "Admin resync (census)", or the raw source if unknown. */
export function sourceLabel(source) {
  if (SOURCE_LABELS[source]) return SOURCE_LABELS[source];
  if (String(source).startsWith("admin resync")) return `Admin resync ${String(source).slice(13)}`.trim();
  return String(source || "Unknown").replace(/^cli: /, "Command: ");
}

/** The fields that actually changed between two value maps, ready to display. */
export function changedFields(prev, next) {
  return Object.keys(next || {})
    .filter((field) => JSON.stringify(prev?.[field] ?? null) !== JSON.stringify(next[field] ?? null))
    .map((field) => describeChange({ field, before: prev?.[field], after: next[field] }));
}

/** A metric change for display: label and formatted before/after values. */
export function describeChange({ field, before, after }) {
  const money = field === "medianRent" || field === "medianIncome" || field === "medianFamilyIncome";
  const fmt = (v) =>
    v == null
      ? "—"
      : money
        ? `$${Math.round(v).toLocaleString("en-US")}`
        : typeof v === "number"
          ? v.toLocaleString("en-US")
          : String(v);
  return { label: METRIC_LABELS[field] || field, before: fmt(before), after: fmt(after) };
}

/** A message from an API error; admins also see the raw client-side error (e.g. "Network Error"). */
export function errorText(err, fallback = "Something went wrong.") {
  return apiErrorText(err, err?.message || fallback);
}
