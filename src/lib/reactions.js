import api from "@/services/api";
import { apiPath } from "@/lib/apiPath";

/** Adds or replaces the current user's reaction on a review. */
export function upsertReaction(citySlug, reviewId, type) {
  if (!citySlug || !reviewId || !type) throw new Error("upsertReaction: missing params");
  return api.put(apiPath`/cities/${citySlug}/reviews/${reviewId}/reactions/${type}`);
}

/** Removes the current user's reaction from a review. */
export function deleteReaction(citySlug, reviewId) {
  if (!citySlug || !reviewId) throw new Error("deleteReaction: missing params");
  return api.delete(apiPath`/cities/${citySlug}/reviews/${reviewId}/reactions`);
}

/** Why someone can report a review; keys match the server (src/services/reportService.js). */
export const REPORT_REASONS = [
  { key: "spam", label: "Spam or an ad" },
  { key: "offensive", label: "Hateful or harassing" },
  { key: "personalInfo", label: "Shares someone's personal details" },
  { key: "notAboutCity", label: "Not about living in or visiting the city" },
  { key: "other", label: "Something else" },
];
export const REPORT_NOTE_MAX = 300;

/** Reports a review to the site's admins. Reporting again replaces your earlier report. */
export function reportReview(citySlug, reviewId, { reason, note }) {
  if (!citySlug || !reviewId || !reason) throw new Error("reportReview: missing params");
  return api.post(apiPath`/cities/${citySlug}/reviews/${reviewId}/report`, { reason, note: note?.trim() || null });
}
