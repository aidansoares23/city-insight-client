/**
 * Coerces a value to a native `Date`.
 * Accepts a Firestore `Timestamp`, a Firestore-like `{ seconds }` / `{ _seconds }` object,
 * a native `Date`, an ISO string, or a numeric epoch. Returns `null` for anything invalid.
 * @param {unknown} value
 * @returns {Date|null}
 */
export function toDate(value) {
  if (value == null) return null;

  // Firestore Timestamp object
  if (typeof value?.toDate === "function") {
    const dt = value.toDate();
    return Number.isFinite(dt?.getTime?.()) ? dt : null;
  }

  // Firestore-like objects
  const seconds =
    typeof value?._seconds === "number"
      ? value._seconds
      : typeof value?.seconds === "number"
        ? value.seconds
        : null;

  if (seconds != null) {
    const dt = new Date(seconds * 1000);
    return Number.isFinite(dt.getTime()) ? dt : null;
  }

  // Date / string / number
  const dt = value instanceof Date ? value : new Date(value);
  return Number.isFinite(dt.getTime()) ? dt : null;
}

/** Formats a date-time value as a locale string; defaults to medium date + short time. Returns `"N/A"` if invalid. */
export function fmtDateTime(value, opts) {
  const dt = toDate(value);
  if (!dt) return "N/A";
  return dt.toLocaleString(
    undefined,
    opts ?? { dateStyle: "medium", timeStyle: "short" },
  );
}

/** Formats a date value as a locale date-only string; defaults to medium date style. Returns `"N/A"` if invalid. */
export function fmtDate(value, opts) {
  const dt = toDate(value);
  if (!dt) return "N/A";
  return dt.toLocaleString(undefined, opts ?? { dateStyle: "medium" });
}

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
