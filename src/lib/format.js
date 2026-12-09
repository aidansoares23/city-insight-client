/** Formats a number as a locale-aware dollar string (e.g. `$1,234`); returns `"N/A"` for null/non-finite. */
export function fmtMoney(value) {
  if (value == null) return "N/A";
  const n = Number(value);
  return Number.isFinite(n) ? `$${n.toLocaleString()}` : "N/A";
}

/** Formats a number to a fixed number of decimal places; returns `"N/A"` for null/non-finite. */
export function fmtNum(value, { digits = 0 } = {}) {
  if (value == null) return "N/A";
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(digits) : "N/A";
}

/** Clamps a value to [0, 1]; returns 0 for non-finite input. */
export function clamp01(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

/** Converts a value to a number, returning null if the result is non-finite. */
export function safeNumOrNull(value) {
  // Number(null) and Number("") are 0, which would show a missing rating as 0.0.
  if (value == null || (typeof value === "string" && value.trim() === "")) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Converts a 0–100 value to a 0.0–10.0 score (1 decimal place); returns null for non-finite input. */
export function toOutOf10(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const out = n / 10;
  return Math.round(out * 10) / 10;
}

/** Formats a numeric value as `"X.X/10"`, or `"N/A"` if null/non-finite. */
export function fmtOutOf10(value) {
  const parsed = safeNumOrNull(value);
  return parsed == null ? "N/A" : `${parsed.toFixed(1)}/10`;
}

/** Formats a population number compactly (e.g. 1,234,567 → "1.2M", 234567 → "235K"); returns `"N/A"` for null/non-finite. */
export function fmtPop(value) {
  if (value == null) return "N/A";
  const n = Number(value);
  if (!Number.isFinite(n)) return "N/A";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return n.toLocaleString();
}

/** First and last initials of a name ("Jane Q Doe" -> "JD"), or `fallback` when blank. */
export function initialsFromName(name, fallback = "?") {
  const parts = String(name ?? "").trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase() || fallback;
}

/** Avatar initials from a user's displayName, else email; `"U"` if both are empty. */
export function initialsFromUser(user) {
  return initialsFromName(user?.displayName || user?.email, "U");
}

/**
 * Drops a leading header line from an AI summary when it only restates the city
 * ("San Francisco, CA" or "City Snapshot: Chico, CA"), since the page already shows it.
 */
export function stripSummaryHeader(text, cityName) {
  if (typeof text !== "string") return "";
  const lines = text.split("\n");
  const first = (lines[0] || "").replace(/[#*_]/g, "").trim();
  const restates =
    lines.length > 1 &&
    first.length > 0 &&
    first.length <= 60 &&
    !/[.!?]$/.test(first) &&
    (!cityName || first.toLowerCase().includes(String(cityName).toLowerCase()));
  return restates ? lines.slice(1).join("\n").trim() : text.trim();
}
