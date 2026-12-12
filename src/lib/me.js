import api from "@/services/api";

/** Updates the current user's profile (e.g. display name). */
export function updateMyProfile(payload) {
  return api.patch("/me", payload).then((r) => r.data);
}

/** Questions you asked (with answers) and answers you wrote: `{ asked, answered }`. */
export function fetchMyQuestions() {
  return api.get("/me/questions").then((r) => ({ asked: r.data?.asked ?? [], answered: r.data?.answered ?? [] }));
}

/**
 * What's changed about a saved city since it was saved, as short phrases:
 * "2 new reviews", "Rent up $120". Empty when nothing has, or the save predates snapshots.
 */
export function savedChanges(savedAs, row) {
  if (!savedAs || !row) return [];
  const out = [];
  const newReviews = Number(row.reviewCount ?? 0) - Number(savedAs.reviewCount ?? 0);
  if (newReviews > 0) out.push(`${newReviews} new ${newReviews === 1 ? "review" : "reviews"}`);
  const was = Number(savedAs.medianRent);
  const now = Number(row.medianRent);
  if (savedAs.medianRent != null && row.medianRent != null && Number.isFinite(was) && Number.isFinite(now)) {
    const diff = Math.round(now - was);
    if (Math.abs(diff) >= 25) out.push(`Rent ${diff > 0 ? "up" : "down"} $${Math.abs(diff).toLocaleString()}`);
  }
  return out;
}
