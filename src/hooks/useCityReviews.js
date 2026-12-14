import { useCallback, useEffect, useState } from "react";
import api from "@/services/api";
import { buildReviewsQuery } from "@/lib/reviews";
import { upsertReaction, deleteReaction } from "@/lib/reactions";
import { apiPath } from "@/lib/apiPath";

const reviewsPath = (slug) => apiPath`/cities/${slug}/reviews`;

export const REVIEW_PAGE_SIZE = 10;

/** Zero-value reaction entry for a review with no reaction data. */
export const DEFAULT_REVIEW_REACTION = {
  reactions: { helpful: 0, agree: 0, disagree: 0 },
  myReaction: null,
};

/** Returns a copy of `prev` with each review's server reaction counts and my reaction merged in. */
export function mergeReactionsIntoState(prev, reviews) {
  const next = { ...prev };
  for (const review of reviews) {
    if (!review?.id) continue;
    next[review.id] = {
      reactions: review.reactions ?? DEFAULT_REVIEW_REACTION.reactions,
      myReaction: review.myReaction ?? null,
    };
  }
  return next;
}

/** Counts after switching my reaction from `entry.myReaction` to `type` (null clears it). */
export function applyReaction(entry, type) {
  const counts = { ...entry.reactions };
  if (entry.myReaction) counts[entry.myReaction] = Math.max(0, (counts[entry.myReaction] ?? 0) - 1);
  if (type) counts[type] = (counts[type] ?? 0) + 1;
  return { reactions: counts, myReaction: type };
}

/**
 * A city's public reviews: first page on load, "show more" paging, and reactions
 * with optimistic updates (rolled back if the request fails).
 */
export function useCityReviews(slug) {
  const [reviews, setReviews] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(slug));
  const [error, setError] = useState("");
  const [nextCursor, setNextCursor] = useState(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  // reviewId -> { reactions: {helpful, agree, disagree}, myReaction }
  const [reactionState, setReactionState] = useState({});
  // reviewIds with a reaction request in flight
  const [reactingIds, setReactingIds] = useState(() => new Set());

  // A new city starts from an empty list (adjusted during render, so the effect only fetches).
  const [shownSlug, setShownSlug] = useState(slug);
  if (slug !== shownSlug) {
    setShownSlug(slug);
    setIsLoading(Boolean(slug));
    setReviews([]);
    setNextCursor(null);
    setError("");
  }

  useEffect(() => {
    if (!slug) return undefined;
    let active = true;

    api
      .get(`${reviewsPath(slug)}?${buildReviewsQuery({ pageSize: REVIEW_PAGE_SIZE })}`)
      .then((res) => {
        if (!active) return;
        const page = res.data?.reviews ?? [];
        setReviews(page);
        // A short page is the last one, whatever the server says (older APIs sent a cursor anyway).
        setNextCursor(page.length < REVIEW_PAGE_SIZE ? null : (res.data?.nextCursor ?? null));
        setReactionState((prev) => mergeReactionsIntoState(prev, page));
      })
      .catch((err) => {
        console.error(err);
        if (active) setError("Failed to load reviews.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  /** Appends the next page, skipping reviews already shown. */
  const loadMore = useCallback(async () => {
    if (!slug || !nextCursor || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const query = buildReviewsQuery({ pageSize: REVIEW_PAGE_SIZE, cursor: nextCursor });
      const res = await api.get(`${reviewsPath(slug)}?${query}`);
      const shown = new Set(reviews.map((r) => r?.id).filter(Boolean));
      const fresh = (res.data?.reviews ?? []).filter((r) => !r?.id || !shown.has(r.id));
      setReviews((prev) => [...prev, ...fresh]);
      const pageLength = res.data?.reviews?.length ?? 0;
      setNextCursor(fresh.length > 0 && pageLength >= REVIEW_PAGE_SIZE ? (res.data?.nextCursor ?? null) : null);
      setReactionState((prev) => mergeReactionsIntoState(prev, fresh));
    } catch (err) {
      console.error(err);
      setError("Couldn't load more reviews.");
    } finally {
      setIsLoadingMore(false);
    }
  }, [slug, nextCursor, isLoadingMore, reviews]);

  /** Sets (or with null, clears) my reaction on a review. */
  const react = useCallback(
    (reviewId, type) => {
      if (!reviewId) return;
      const before = reactionState[reviewId] ?? DEFAULT_REVIEW_REACTION;
      setReactionState((prev) => ({
        ...prev,
        [reviewId]: applyReaction(prev[reviewId] ?? DEFAULT_REVIEW_REACTION, type),
      }));
      setReactingIds((prev) => new Set(prev).add(reviewId));

      (type ? upsertReaction(slug, reviewId, type) : deleteReaction(slug, reviewId))
        .catch(() => setReactionState((prev) => ({ ...prev, [reviewId]: before })))
        .finally(() =>
          setReactingIds((prev) => {
            const next = new Set(prev);
            next.delete(reviewId);
            return next;
          }),
        );
    },
    [slug, reactionState],
  );

  /** Drops a review from the list (after the user deleted it). */
  const removeReview = useCallback((reviewId) => {
    if (reviewId) setReviews((prev) => prev.filter((r) => r?.id !== reviewId));
  }, []);

  return {
    reviews,
    isLoading,
    error,
    setError,
    nextCursor,
    isLoadingMore,
    loadMore,
    reactionState,
    reactingIds,
    react,
    removeReview,
  };
}
