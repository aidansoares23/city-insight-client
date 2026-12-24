import api from "@/services/api";
import { apiPath } from "@/lib/apiPath";

/**
 * Builds a URL query string for the paginated reviews endpoint.
 * Pass `cursor` (shape `{ id, createdAt }` from the previous page's `nextCursor`)
 * to fetch the next page.
 * @param {{ pageSize?: number, cursor?: { id: string, createdAt: string } }} [options]
 * @returns {string} query string without a leading `?`
 */
export function buildReviewsQuery({ pageSize = 10, cursor } = {}) {
  const qs = new URLSearchParams({ pageSize: String(pageSize) });

  if (cursor?.id) qs.set("cursorId", cursor.id);
  if (cursor?.createdAt) qs.set("cursorCreatedAt", cursor.createdAt);

  return qs.toString();
}

/** Fetches the current user's reviews, up to `limit` items. Returns an array of review objects. */
export function fetchMyReviews({ limit = 50 } = {}) {
  return api
    .get(`/me/reviews?limit=${limit}`)
    .then((res) => res.data?.reviews || []);
}

/** Fetches the current user's review for a specific city; returns `null` if none exists. */
export function fetchMyReview(citySlug) {
  if (!citySlug) throw new Error("fetchMyReview: missing citySlug");
  return api
    .get(apiPath`/cities/${citySlug}/reviews/me`)
    .then((res) => res.data?.review ?? null);
}

/**
 * The current user's review for a city and whether a moderator took their last one down
 * (then they can't post a new one): `{ review: object|null, takenDown: boolean }`.
 */
export function fetchMyReviewStatus(citySlug) {
  if (!citySlug) throw new Error("fetchMyReviewStatus: missing citySlug");
  return api
    .get(apiPath`/cities/${citySlug}/reviews/me`)
    .then((res) => ({ review: res.data?.review ?? null, takenDown: res.data?.takenDown === true }));
}

/** Creates or updates the current user's review for a city with the given payload. */
export function upsertMyReview(citySlug, payload) {
  if (!citySlug) throw new Error("upsertMyReview: missing citySlug");
  return api.post(apiPath`/cities/${citySlug}/reviews`, payload);
}

/** Deletes the current user's review for a city. */
export function deleteMyReview(citySlug) {
  if (!citySlug) throw new Error("deleteMyReview: missing citySlug");
  return api.delete(apiPath`/cities/${citySlug}/reviews/me`);
}

/** Permanently deletes the current user's account and all associated data. */
export function deleteMyAccount() {
  return api.delete("/me");
}
