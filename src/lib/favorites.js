import api from "@/services/api";
import { apiPath } from "@/lib/apiPath";

/** Returns the current user's favorited cities. */
export function fetchMyFavorites() {
  return api.get("/me/favorites").then((res) => res.data?.favorites || []);
}

/** Whether one city is in the current user's favorites (a single read on the server). */
export function fetchIsFavorite(citySlug) {
  return api.get(apiPath`/me/favorites/${citySlug}`).then((res) => Boolean(res.data?.favorited));
}

/** Adds a city to the current user's favorites. */
export function addFavorite(citySlug) {
  if (!citySlug) throw new Error("addFavorite: missing citySlug");
  return api.put(apiPath`/me/favorites/${citySlug}`);
}

/** Removes a city from the current user's favorites. */
export function removeFavorite(citySlug) {
  if (!citySlug) throw new Error("removeFavorite: missing citySlug");
  return api.delete(apiPath`/me/favorites/${citySlug}`);
}
