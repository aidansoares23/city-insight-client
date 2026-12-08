import api from "@/services/api";
import { errorText as apiErrorText } from "@/lib/errors";

export { timeAgo } from "@/lib/datetime";

/** Admin API calls. The server checks the ADMIN_EMAILS allowlist on every one. */
export const adminApi = {
  overview: () => api.get("/admin/overview").then((r) => r.data),
  reviews: (params) => api.get("/admin/reviews", { params }).then((r) => r.data),
  hideReview: (id) => api.post(`/admin/reviews/${encodeURIComponent(id)}/hide`).then((r) => r.data),
  unhideReview: (id) => api.post(`/admin/reviews/${encodeURIComponent(id)}/unhide`).then((r) => r.data),
  deleteReview: (id) => api.delete(`/admin/reviews/${encodeURIComponent(id)}`).then((r) => r.data),
  livability: (dryRun) => api.post("/admin/data/livability", { dryRun }).then((r) => r.data),
  resync: (body) => api.post("/admin/data/resync", body).then((r) => r.data),
  users: () => api.get("/admin/users").then((r) => r.data),
  resetQuota: (uid) => api.post(`/admin/users/${encodeURIComponent(uid)}/quota-reset`).then((r) => r.data),
  suspend: (uid, suspended) =>
    api.post(`/admin/users/${encodeURIComponent(uid)}/suspend`, { suspended }).then((r) => r.data),
};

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
  safetyScore: "Safety score",
  crimeIndexPer100k: "Crime per 100K",
};

/** A metric change for display: label and formatted before/after values. */
export function describeChange({ field, before, after }) {
  const money = field === "medianRent" || field === "medianIncome";
  const fmt = (v) => (v == null ? "—" : money ? `$${Math.round(v).toLocaleString("en-US")}` : Number(v).toLocaleString("en-US"));
  return { label: METRIC_LABELS[field] || field, before: fmt(before), after: fmt(after) };
}

/** A message from an API error; admins also see the raw client-side error (e.g. "Network Error"). */
export function errorText(err, fallback = "Something went wrong.") {
  return apiErrorText(err, err?.message || fallback);
}
