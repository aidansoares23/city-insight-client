import api from "@/services/api";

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

/** "just now", "5 min ago", "3 hours ago", "12 days ago", "4 months ago"; "" if unknown. */
export function timeAgo(iso, now = Date.now()) {
  const t = Date.parse(iso ?? "");
  if (!Number.isFinite(t)) return "";
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return "just now";
  const units = [
    [60, "min", 60],
    [3600, "hour", 24],
    [86400, "day", 30],
    [2592000, "month", 12],
    [31536000, "year", Infinity],
  ];
  for (const [size, name, max] of units) {
    const n = Math.floor(s / size);
    if (n < max) return `${n} ${name}${n === 1 || name === "min" ? "" : "s"} ago`;
  }
  return "";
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
  safetyScore: "Safety score",
  crimeIndexPer100k: "Crime per 100K",
};

/** A metric change for display: label and formatted before/after values. */
export function describeChange({ field, before, after }) {
  const money = field === "medianRent" || field === "medianIncome";
  const fmt = (v) => (v == null ? "—" : money ? `$${Math.round(v).toLocaleString("en-US")}` : Number(v).toLocaleString("en-US"));
  return { label: METRIC_LABELS[field] || field, before: fmt(before), after: fmt(after) };
}

/** A friendly message from an API error. */
export function errorText(err, fallback = "Something went wrong.") {
  return err?.response?.data?.error?.message || err?.message || fallback;
}
