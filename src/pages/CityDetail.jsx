import { useNavigate, useParams, useLocation, Link } from "react-router-dom";
import { useEffect, useMemo, useState, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import api from "@/services/api";
import { useAuth } from "@/auth/authContext";

import { Button } from "@/components/ui/Button.jsx";
import { ConfirmDialog } from "@/components/ui/Dialog.jsx";
import ReviewCard from "@/components/reviews/ReviewCard";
import { usePageTitle } from "@/hooks/usePageTitle";
import PageNav from "@/components/layout/PageNav";
import { Loading } from "@/components/ui/Loading.jsx";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";

import CityMap from "@/components/city/CityMap";
import CityPhotoGallery from "@/components/city/CityPhotoGallery";
import CityImage, { PhotoCredit } from "@/components/city/CityImage";
import { getCityPhotos } from "@/lib/city-photos";
import {
  ExternalLink,
  Sparkles,
  MessageCircle,
  ChevronLeft,
  GitCompareArrows,
} from "lucide-react";

import {
  fmtMoney,
  fmtOutOf10,
  toOutOf10,
  clamp01,
  safeNumOrNull,
  stripSummaryHeader,
} from "@/lib/format";
import { scoreColor, scoreLabel } from "@/lib/ratings";
import { fmtDateTime } from "@/lib/datetime";
import {
  buildReviewsQuery,
  fetchMyReview,
  deleteMyReview as deleteMyReviewApi,
} from "@/lib/reviews";
import { upsertReaction, deleteReaction } from "@/lib/reactions";
import { fetchMyFavorites, addFavorite, removeFavorite } from "@/lib/favorites";
import FavoriteButton from "@/components/city/FavoriteButton";
import { SAFE_MARKDOWN } from "@/lib/safeMarkdown";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const REVIEW_PAGE_SIZE = 10;

/** Zero-value reaction entry used as a fallback when a review has no server reaction data. */
const DEFAULT_REVIEW_REACTION = {
  reactions: { helpful: 0, agree: 0, disagree: 0 },
  myReaction: null,
};

const ATTRACTION_CATEGORIES = [
  { key: "attractions", label: "Attractions" },
  { key: "restaurants", label: "Restaurants" },
  { key: "outdoors", label: "Outdoors" },
  { key: "nightlife", label: "Nightlife" },
];

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

/** Returns an EPA category label and Tailwind color class for an AQI value. */
function aqiCategory(aqi) {
  if (aqi == null) {
    return { label: "N/A", color: "text-[hsl(var(--score-neutral))]" };
  }
  if (aqi <= 50) {
    return { label: "Good", color: "text-[hsl(var(--score-good))]" };
  }
  if (aqi <= 100) {
    return { label: "Moderate", color: "text-[hsl(var(--score-ok))]" };
  }
  if (aqi <= 150) {
    return { label: "Unhealthy for Sensitive", color: "text-orange-500" };
  }
  if (aqi <= 200) {
    return { label: "Unhealthy", color: "text-[hsl(var(--score-bad))]" };
  }
  if (aqi <= 300) {
    return { label: "Very Unhealthy", color: "text-purple-600" };
  }
  return { label: "Hazardous", color: "text-[hsl(var(--destructive))]" };
}

/**
 * Returns a new reactionState map with entries from `reviews` merged in,
 * using server-provided reaction counts and the current user's reaction.
 * Does not mutate `prevState`.
 * @param {Record<string, { reactions: object, myReaction: string|null }>} prevState
 * @param {Array} reviews
 */
function mergeReactionsIntoState(prevState, reviews) {
  const updatedState = { ...prevState };
  reviews.forEach((review) => {
    if (review?.id) {
      updatedState[review.id] = {
        reactions: review.reactions ?? DEFAULT_REVIEW_REACTION.reactions,
        myReaction: review.myReaction ?? null,
      };
    }
  });
  return updatedState;
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

/** One figure in the "numbers" row: label, big value, a short note. */
function Figure({ label, value, note }) {
  return (
    <div className="min-w-0 py-5 sm:px-6 sm:first:pl-0">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="mt-1.5 truncate text-2xl font-semibold tabular-nums text-ink sm:text-[28px]">
        {value}
      </dd>
      {note ? <dd className="mt-1 text-xs text-slate-500">{note}</dd> : null}
    </div>
  );
}

/** Section wrapper for the city page: anchor id, heading, optional aside, content. No box. */
function Section({ id, title, subtitle, aside, children, className = "" }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`scroll-mt-24 ${className}`}
    >
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id={`${id}-title`} className="text-2xl font-semibold text-ink">
            {title}
          </h2>
          {subtitle ? <p className="mt-1 text-slate-500">{subtitle}</p> : null}
        </div>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </div>
      {children}
    </section>
  );
}

/** Locals' rating next to the objective data for one category. */
function RatingRow({ label, value, objective, polarity = "higher_is_better" }) {
  const safeValue = safeNumOrNull(value);
  const safeObjective = safeNumOrNull(objective);
  const fillPercent = safeValue == null ? 0 : clamp01(safeValue / 10) * 100;
  const objectiveFillPercent =
    safeObjective == null ? 0 : clamp01(safeObjective / 10) * 100;

  const canCompare = safeValue != null && safeObjective != null;
  const gap = canCompare ? safeValue - safeObjective : null;
  const isClose = gap != null && Math.abs(gap) < 0.4;

  let gapMsg = null;
  if (canCompare && !isClose) {
    const localsHigher = polarity === "higher_is_better" ? gap > 0 : gap < 0;
    gapMsg = localsHigher
      ? "Locals rate it higher than the data"
      : "Locals rate it lower than the data";
  }

  return (
    <div className="grid grid-cols-[7rem_1fr] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[9rem_1fr]">
      <span className="text-sm font-medium text-ink">{label}</span>
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-sky-deep transition-[width] duration-500"
            style={{
              width: `${fillPercent}%`,
              opacity: safeValue == null ? 0.25 : 0.85,
            }}
          />
        </div>
        <span className="w-9 text-right text-sm font-semibold tabular-nums text-ink">
          {safeValue == null ? "–" : safeValue.toFixed(1)}
        </span>
      </div>
      {safeObjective != null && (
        <>
          <span />
          <div className="flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-slate-300 transition-[width] duration-500"
                style={{ width: `${objectiveFillPercent}%` }}
              />
            </div>
            <span className="w-9 text-right text-xs tabular-nums text-slate-400">
              {safeObjective.toFixed(1)}
            </span>
          </div>
        </>
      )}
      {gapMsg && (
        <>
          <span />
          <span className="text-xs text-slate-500">{gapMsg}</span>
        </>
      )}
    </div>
  );
}

/** Single place in "Things to do": name, category, rating, address. */
function AttractionCard({ place }) {
  const primaryCategory = place.categories?.[0] ?? null;
  const googleMapsSearchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    place.name,
  )}`;

  return (
    <a
      href={googleMapsSearchUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-start justify-between gap-3 rounded-2xl border border-line bg-white p-4 transition-colors hover:border-slate-300 hover:bg-canvas"
    >
      <div className="min-w-0">
        <p className="truncate text-[15px] font-medium text-ink">
          {place.name}
        </p>
        <p className="mt-0.5 truncate text-xs text-slate-500">
          {[
            primaryCategory,
            place.rating != null ? `${place.rating.toFixed(1)}/10` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {place.address ? (
          <p className="mt-1 line-clamp-1 text-xs text-slate-400">
            {place.address}
          </p>
        ) : null}
      </div>
      <ExternalLink
        className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-300 transition-colors group-hover:text-slate-500"
        aria-label={`Open ${place.name} in Google Maps`}
      />
    </a>
  );
}

/** The one place the livability score lives: number, word, and how it's made. */
function LivabilityPanel({ score, reviewCount }) {
  const out10 = toOutOf10(score);
  const display = score != null ? Math.round(Number(score)) : null;
  const label = scoreLabel(out10);
  const tone = scoreColor(out10);

  return (
    <div className="self-start rounded-3xl bg-canvas p-6">
      <p className="eyebrow">Livability</p>
      {display != null ? (
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="text-5xl font-semibold tabular-nums text-ink">
            {display}
          </span>
          <span className="text-base text-slate-400">/100</span>
          {label && (
            <span
              className={`ml-2 rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone.pill}`}
            >
              {label}
            </span>
          )}
        </div>
      ) : (
        <p className="mt-3 text-lg text-slate-500">Not scored yet</p>
      )}
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white">
        <div
          className="h-full rounded-full bg-ink/80"
          style={{
            width: `${display != null ? clamp01(display / 100) * 100 : 0}%`,
          }}
        />
      </div>
      <p className="mt-4 text-sm leading-relaxed text-slate-500">
        A blend of safety, rent, air quality and{" "}
        {reviewCount > 0
          ? `${reviewCount} resident ${reviewCount === 1 ? "review" : "reviews"}`
          : "resident reviews"}
        .{" "}
        <Link
          to="/methodology#scores"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-ink underline decoration-sky-soft decoration-2 underline-offset-4 hover:decoration-ink"
        >
          How it’s scored
        </Link>
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

/** City detail page — loads city data, the current user's review, and public reviews; supports pagination and inline delete. */
export default function CityDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();

  const returnTo = `${location.pathname}${location.search}${location.hash}`;

  const [cityData, setCityData] = useState(null);
  const [cityLoadError, setCityLoadError] = useState("");
  const [isCityLoading, setIsCityLoading] = useState(true);

  const [myReview, setMyReview] = useState(null);
  const [isMyReviewLoading, setIsMyReviewLoading] = useState(false);

  const [publicReviews, setPublicReviews] = useState([]);
  const [isPublicLoading, setIsPublicLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState("");

  const [nextPageCursor, setNextPageCursor] = useState(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);

  const [isFavorited, setIsFavorited] = useState(false);
  const [isFavoriteLoading, setIsFavoriteLoading] = useState(false);

  const [attractions, setAttractions] = useState(null);
  const [isAttractionsLoading, setIsAttractionsLoading] = useState(true);
  const [activeAttractionCategory, setActiveAttractionCategory] =
    useState("attractions");

  const [summary, setSummary] = useState(null);
  const [isSummaryLoading, setIsSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState(false);

  // Map of reviewId -> { reactions: {helpful,agree,disagree}, myReaction: type|null }
  const [reactionState, setReactionState] = useState({});
  // Set of reviewIds with in-flight reaction API calls
  const [reactingReviewIds, setReactingReviewIds] = useState(new Set());

  const city = cityData?.city ?? null;
  const stats = cityData?.stats ?? null;
  const metrics = cityData?.metrics ?? null;

  // averages can be nested under stats.averages or flat on stats
  const avgRatings = stats?.averages ?? stats ?? {};

  usePageTitle(
    city?.name && city?.state ? `${city.name}, ${city.state}` : null,
  );

  /** Redirects to /login with a `returnTo` state so the user lands back here after signing in. */
  const goLoginAndReturn = useCallback(() => {
    navigate("/login", { state: { returnTo } });
  }, [navigate, returnTo]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location]); // scroll to top of page when a new page is loaded

  // Fetch core city data (name, state, metrics, stats)
  useEffect(() => {
    if (!slug) return;

    let isMounted = true;
    setCityLoadError("");
    setIsCityLoading(true);
    setCityData(null);

    api
      .get(`/cities/${slug}/details`)
      .then((res) => {
        if (!isMounted) return;
        setCityData(res.data);
      })
      .catch((err) => {
        console.error(err);
        if (!isMounted) return;
        setCityLoadError("Failed to load city details.");
      })
      .finally(() => {
        if (!isMounted) return;
        setIsCityLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [slug]);

  // Fetch first page of public reviews and seed reactionState
  useEffect(() => {
    if (!slug) return;

    let isMounted = true;
    setIsPublicLoading(true);
    setPublicReviews([]);
    setNextPageCursor(null);
    setReviewsError("");

    api
      .get(
        `/cities/${slug}/reviews?${buildReviewsQuery({ pageSize: REVIEW_PAGE_SIZE })}`,
      )
      .then((res) => {
        if (!isMounted) return;
        const fetchedReviews = res.data?.reviews ?? [];
        setPublicReviews(fetchedReviews);
        setNextPageCursor(res.data?.nextCursor ?? null);
        setReactionState((prevState) =>
          mergeReactionsIntoState(prevState, fetchedReviews),
        );
      })
      .catch((err) => {
        console.error(err);
        if (!isMounted) return;
        setReviewsError("Failed to load reviews.");
      })
      .finally(() => {
        if (!isMounted) return;
        setIsPublicLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [slug]);

  // Fetch the current user's own review for this city (skipped when signed out)
  useEffect(() => {
    if (!slug) return;

    if (!user) {
      setMyReview(null);
      setIsMyReviewLoading(false);
      return;
    }

    let isMounted = true;
    setIsMyReviewLoading(true);

    fetchMyReview(slug)
      .then((review) => {
        if (!isMounted) return;
        setMyReview(review);
      })
      .catch((err) => {
        if (!isMounted) return;
        if (err?.response?.status !== 404) console.error(err);
        setMyReview(null);
      })
      .finally(() => {
        if (!isMounted) return;
        setIsMyReviewLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [user, slug]);

  /**
   * Appends the next page of public reviews, deduplicating against already-loaded reviews
   * and merging their reaction data into reactionState.
   */
  const loadMore = useCallback(async () => {
    if (!slug || !nextPageCursor || isLoadingMore) return;

    setIsLoadingMore(true);

    try {
      const queryString = buildReviewsQuery({
        pageSize: REVIEW_PAGE_SIZE,
        cursor: nextPageCursor,
      });
      const res = await api.get(`/cities/${slug}/reviews?${queryString}`);

      const newReviews = res.data?.reviews ?? [];
      const newCursor = res.data?.nextCursor ?? null;

      const loadedReviewIds = new Set(
        publicReviews.map((review) => review?.id).filter(Boolean),
      );
      const dedupedReviews = newReviews.filter(
        (review) => !review?.id || !loadedReviewIds.has(review.id),
      );

      setPublicReviews((prev) => [...prev, ...dedupedReviews]);
      setNextPageCursor(dedupedReviews.length > 0 ? newCursor : null);
      setReactionState((prevState) =>
        mergeReactionsIntoState(prevState, dedupedReviews),
      );
    } catch (err) {
      console.error(err);
      setReviewsError("Couldn't load more reviews.");
    } finally {
      setIsLoadingMore(false);
    }
  }, [slug, nextPageCursor, isLoadingMore, publicReviews]);

  // Fetch AI-generated city summary
  useEffect(() => {
    if (!slug) return;

    let isMounted = true;
    setIsSummaryLoading(true);
    setSummaryError(false);

    api
      .get(`/cities/${slug}/summary`)
      .then((res) => {
        if (isMounted) setSummary(res.data);
      })
      .catch(() => {
        if (isMounted) {
          setSummary(null);
          setSummaryError(true);
        }
      })
      .finally(() => {
        if (isMounted) setIsSummaryLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [slug]);

  // Fetch nearby attractions grouped by category
  useEffect(() => {
    if (!slug) return;

    let isMounted = true;
    setIsAttractionsLoading(true);

    api
      .get(`/cities/${slug}/attractions`)
      .then((res) => {
        if (!isMounted) return;
        setAttractions(res.data);
      })
      .catch(() => {
        if (!isMounted) return;
        setAttractions(null);
      })
      .finally(() => {
        if (!isMounted) return;
        setIsAttractionsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [slug]);

  // Check whether this city is in the current user's favorites list
  useEffect(() => {
    if (!user || !slug) {
      setIsFavorited(false);
      return;
    }

    let isMounted = true;

    fetchMyFavorites()
      .then((favorites) => {
        if (!isMounted) return;
        setIsFavorited(favorites.some((fav) => fav.cityId === slug));
      })
      .catch(() => {
        // non-critical — silently ignore, default stays false
      });

    return () => {
      isMounted = false;
    };
  }, [user, slug]);

  /** Toggles this city's favorite status. Redirects to login if the user is signed out. */
  const toggleFavorite = useCallback(async () => {
    if (!user) {
      goLoginAndReturn();
      return;
    }

    setIsFavoriteLoading(true);

    try {
      if (isFavorited) {
        await removeFavorite(slug);
        setIsFavorited(false);
      } else {
        await addFavorite(slug);
        setIsFavorited(true);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsFavoriteLoading(false);
    }
  }, [user, slug, isFavorited, goLoginAndReturn]);

  const hasMyReview = !!myReview?.id;

  /**
   * Derived state enum for the "Your Review" section.
   * Drives which UI is shown and whether the write-review action is visible.
   * Values: "auth_loading" | "signed_out" | "review_loading" | "has_review" | "no_review"
   */
  const myReviewState = useMemo(() => {
    if (authLoading) return "auth_loading";
    if (!user) return "signed_out";
    if (isMyReviewLoading) return "review_loading";
    if (hasMyReview) return "has_review";
    return "no_review";
  }, [authLoading, user, isMyReviewLoading, hasMyReview]);

  const publicReviewsExcludingMine = useMemo(() => {
    if (!myReview?.id) return publicReviews;
    return publicReviews.filter((review) => review?.id !== myReview.id);
  }, [publicReviews, myReview]);

  /** Opens the delete confirmation dialog. */
  const openDeleteConfirm = useCallback(() => {
    setIsConfirmDeleteOpen(true);
  }, []);

  /** Calls the API to permanently delete the current user's review, then removes it from local state. */
  const executeDelete = useCallback(async () => {
    if (!slug) return;

    try {
      await deleteMyReviewApi(slug);
      const deletedReviewId = myReview?.id;
      setMyReview(null);

      if (deletedReviewId) {
        setPublicReviews((prev) =>
          prev.filter((review) => review?.id !== deletedReviewId),
        );
      }
    } catch (err) {
      console.error(err);
      setReviewsError("Failed to delete review.");
    }
  }, [slug, myReview?.id]);

  /**
   * Handles a reaction toggle on a public review. Applies an optimistic update immediately
   * and rolls back to the previous entry if the API call fails.
   * @param {string} reviewId
   * @param {string|null} reactionType - Reaction to set ("helpful", "agree", "disagree"), or null to clear.
   */
  const handleReactionChange = useCallback(
    (reviewId, reactionType) => {
      if (!reviewId) return;

      // Snapshot before optimistic update, used for rollback on API failure
      const prevEntry = reactionState[reviewId] ?? DEFAULT_REVIEW_REACTION;

      setReactionState((prevState) => {
        const currentEntry = prevState[reviewId] ?? DEFAULT_REVIEW_REACTION;
        const updatedCounts = { ...currentEntry.reactions };

        // Decrement the previously selected reaction (if any)
        if (currentEntry.myReaction) {
          updatedCounts[currentEntry.myReaction] = Math.max(
            0,
            updatedCounts[currentEntry.myReaction] - 1,
          );
        }

        // Increment the newly selected reaction (if not clearing)
        if (reactionType) {
          updatedCounts[reactionType] = (updatedCounts[reactionType] ?? 0) + 1;
        }

        return {
          ...prevState,
          [reviewId]: { reactions: updatedCounts, myReaction: reactionType },
        };
      });

      setReactingReviewIds((prevSet) => new Set([...prevSet, reviewId]));

      const apiCall = reactionType
        ? upsertReaction(slug, reviewId, reactionType)
        : deleteReaction(slug, reviewId);

      apiCall
        .catch(() => {
          // Roll back optimistic update on failure
          setReactionState((prevState) => ({
            ...prevState,
            [reviewId]: prevEntry,
          }));
        })
        .finally(() => {
          setReactingReviewIds((prevSet) => {
            const updatedSet = new Set(prevSet);
            updatedSet.delete(reviewId);
            return updatedSet;
          });
        });
    },
    [slug, reactionState],
  );

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  if (isCityLoading) {
    return (
      <div aria-busy="true" aria-label="Loading city">
        <div className="h-4 w-24 animate-pulse rounded-full bg-slate-100" />
        <div className="mt-4 aspect-[4/3] animate-pulse rounded-3xl bg-sky-wash/70 sm:aspect-[21/9]" />
        <div className="mt-6 h-10 w-64 animate-pulse rounded-full bg-slate-100" />
      </div>
    );
  }

  if (cityLoadError) {
    return <ErrorMessage message={cityLoadError} />;
  }

  if (!city) {
    return <div className="text-sm text-slate-600">City not found.</div>;
  }

  const cityLat = safeNumOrNull(city.lat);
  const cityLng = safeNumOrNull(city.lng);
  const { label: aqiLabel, color: aqiColor } = aqiCategory(metrics?.aqiValue);
  const livabilityScore = cityData?.livability?.score ?? stats?.livabilityScore;
  const reviewCount = Number(stats?.count ?? 0);
  const hasGallery = getCityPhotos(slug).length > 0;
  const fromCompare = location.state?.from === "compare";
  // Hide "Things to do" entirely once we know a city has no places at all.
  const hasPlaces =
    isAttractionsLoading ||
    ATTRACTION_CATEGORIES.some(
      (c) => (attractions?.categories?.[c.key]?.length ?? 0) > 0,
    );

  // Action shown in the reviews header
  let myReviewAction = null;
  if (myReviewState === "signed_out") {
    myReviewAction = (
      <Button variant="secondary" onClick={goLoginAndReturn}>
        Sign in to review
      </Button>
    );
  } else if (myReviewState === "no_review") {
    myReviewAction = (
      <Button
        variant="primary"
        onClick={() => navigate(`/cities/${slug}/review`)}
      >
        Write a review
      </Button>
    );
  }

  const navItems = [
    { href: "#overview", label: "Overview" },
    { href: "#numbers", label: "Numbers" },
    { href: "#locals", label: "Locals vs data" },
    ...(hasGallery ? [{ href: "#photos", label: "Photos" }] : []),
    { href: "#location", label: "Map" },
    ...(hasPlaces ? [{ href: "#things-to-do", label: "Things to do" }] : []),
    { href: "#reviews", label: "Reviews" },
  ];

  return (
    <div className="animate-in fade-in duration-300">
      <ConfirmDialog
        open={isConfirmDeleteOpen}
        onOpenChange={setIsConfirmDeleteOpen}
        title="Delete your review?"
        description="This cannot be undone."
        confirmLabel="Delete"
        onConfirm={executeDelete}
      />

      <Link
        to={fromCompare ? "/compare" : "/cities"}
        className="group inline-flex items-center gap-1 text-sm font-medium text-slate-500 transition-colors hover:text-ink"
      >
        <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
        {fromCompare ? "Compare" : "All cities"}
      </Link>

      {/* Banner */}
      <div className="relative mt-4 aspect-[4/3] overflow-hidden rounded-3xl bg-sky-wash sm:aspect-[21/9]">
        <CityImage
          slug={slug}
          name={`${city.name}, ${city.state}`}
          size="large"
          eager
        />
      </div>
      <PhotoCredit slug={slug} className="mt-2 text-right" />

      {/* Title row */}
      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-4xl font-semibold leading-tight text-ink sm:text-5xl">
            {city.name}
            {city.state && (
              <span className="ml-2 text-2xl font-medium text-slate-400 sm:text-3xl">
                {city.state}
              </span>
            )}
          </h1>
          {city.tagline ? (
            <p className="mt-2 max-w-2xl text-lg text-slate-500">
              {city.tagline}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <FavoriteButton
            isFavorited={isFavorited}
            loading={isFavoriteLoading}
            onToggle={toggleFavorite}
            variant="secondary"
          />
          <Button variant="secondary" asChild>
            <Link to={`/compare?a=${slug}`}>
              <GitCompareArrows className="h-4 w-4" />
              Compare
            </Link>
          </Button>
        </div>
      </div>

      <div className="mt-8">
        <PageNav items={navItems} label="" />
      </div>

      <div className="space-y-20">
        {/* Overview: AI snapshot + the livability score */}
        <Section id="overview" title="Overview">
          <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
            <div>
              {isSummaryLoading ? (
                <div className="space-y-3">
                  <div className="h-4 w-full animate-pulse rounded-full bg-slate-100" />
                  <div className="h-4 w-11/12 animate-pulse rounded-full bg-slate-100" />
                  <div className="h-4 w-4/6 animate-pulse rounded-full bg-slate-100" />
                </div>
              ) : summaryError ? (
                <p className="text-slate-500">
                  The overview didn’t load. The numbers below are still up to
                  date.
                </p>
              ) : summary?.summary ? (
                <div>
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      ...SAFE_MARKDOWN,
                      p: ({ children }) => (
                        <p className="mb-4 text-[17px] leading-[1.75] text-slate-700 last:mb-0">
                          {children}
                        </p>
                      ),
                      strong: ({ children }) => (
                        <strong className="font-semibold text-ink">
                          {children}
                        </strong>
                      ),
                      ul: ({ children }) => (
                        <ul className="mb-4 ml-5 list-disc space-y-1 text-[17px] leading-[1.75] text-slate-700">
                          {children}
                        </ul>
                      ),
                      li: ({ children }) => <li>{children}</li>,
                    }}
                  >
                    {stripSummaryHeader(summary.summary, city.name)}
                  </ReactMarkdown>
                  <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-slate-400">
                    <Sparkles className="h-3.5 w-3.5" />
                    Written by AI from the numbers and reviews on this page
                    {summary.generatedAt
                      ? ` · ${new Date(summary.generatedAt).toLocaleDateString()}`
                      : ""}
                  </p>
                </div>
              ) : (
                <p className="text-slate-500">
                  An overview for this city isn’t ready yet.
                </p>
              )}
            </div>
            <LivabilityPanel
              score={livabilityScore}
              reviewCount={reviewCount}
            />
          </div>
        </Section>

        {/* Numbers */}
        <Section
          id="numbers"
          title="The numbers"
          subtitle={`Updated ${fmtDateTime(metrics?.meta?.metricsSync?.syncedAtIso)}`}
          aside={
            <Link
              to="/methodology#metrics"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-ink underline decoration-sky-soft decoration-2 underline-offset-4 hover:decoration-ink"
            >
              Where these come from
            </Link>
          }
        >
          <dl className="grid grid-cols-2 divide-line border-y border-line lg:grid-cols-4 lg:divide-x">
            <Figure
              label="Safety"
              value={fmtOutOf10(metrics?.safetyScore)}
              note="From crime data"
            />
            <Figure
              label="Typical rent"
              value={
                metrics?.medianRent != null
                  ? fmtMoney(metrics.medianRent)
                  : "N/A"
              }
              note="Median, per month"
            />
            <Figure
              label="Population"
              value={
                metrics?.population != null
                  ? Number(metrics.population).toLocaleString()
                  : "N/A"
              }
              note="Latest estimate"
            />
            <Figure
              label="Air quality"
              value={
                metrics?.aqiValue != null ? `${metrics.aqiValue} AQI` : "N/A"
              }
              note={
                metrics?.aqiValue != null ? (
                  <span className={aqiColor}>{aqiLabel}</span>
                ) : (
                  "No data yet"
                )
              }
            />
          </dl>
        </Section>

        {/* Locals vs data */}
        <Section
          id="locals"
          title="Locals vs. the data"
          subtitle={
            reviewCount > 0
              ? `How ${reviewCount} ${reviewCount === 1 ? "resident rates" : "residents rate"} the city, next to the measured numbers.`
              : "No resident ratings yet. Be the first to add one."
          }
        >
          <div className="max-w-3xl space-y-5">
            <RatingRow
              label="Safety"
              value={avgRatings?.safety}
              objective={metrics?.safetyScore}
            />
            <RatingRow
              label="Affordability"
              value={avgRatings?.affordability}
              objective={metrics?.costScore}
            />
            <RatingRow label="Walkability" value={avgRatings?.walkability} />
            <RatingRow label="Cleanliness" value={avgRatings?.cleanliness} />
            <RatingRow label="Overall" value={avgRatings?.overall} />
            {(metrics?.safetyScore != null || metrics?.costScore != null) && (
              <div className="flex items-center gap-5 pt-1 text-xs text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-5 rounded-full bg-sky-deep/85" />
                  Locals say
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-1.5 w-5 rounded-full bg-slate-300" />
                  Measured
                </span>
              </div>
            )}
          </div>
        </Section>

        {hasGallery && (
          <section id="photos" className="scroll-mt-24">
            <CityPhotoGallery slug={slug} />
          </section>
        )}

        {/* Map */}
        <Section id="location" title="Where it is">
          {Number.isFinite(cityLat) && Number.isFinite(cityLng) ? (
            <div className="overflow-hidden rounded-3xl border border-line">
              <CityMap
                cityName={city.name}
                state={city.state}
                lat={cityLat}
                lng={cityLng}
              />
            </div>
          ) : (
            <p className="text-slate-500">
              We don’t have a map location for this city yet.
            </p>
          )}
        </Section>

        {/* Things to do */}
        {hasPlaces && (
          <Section
            id="things-to-do"
            title="Things to do"
            subtitle="Popular spots nearby, from OpenStreetMap contributors."
          >
            <div className="mb-5 inline-flex flex-wrap gap-1 rounded-full border border-line bg-white p-0.5">
              {ATTRACTION_CATEGORIES.map((category) => (
                <button
                  key={category.key}
                  type="button"
                  aria-pressed={activeAttractionCategory === category.key}
                  onClick={() => setActiveAttractionCategory(category.key)}
                  className={
                    activeAttractionCategory === category.key
                      ? "h-9 rounded-full bg-ink px-4 text-sm font-medium text-white"
                      : "h-9 rounded-full px-4 text-sm font-medium text-slate-600 hover:text-ink"
                  }
                >
                  {category.label}
                </button>
              ))}
            </div>

            {isAttractionsLoading ? (
              <Loading label="Loading places…" />
            ) : (
              (() => {
                const activePlaces =
                  attractions?.categories?.[activeAttractionCategory] ?? [];
                return activePlaces.length === 0 ? (
                  <p className="text-slate-500">Nothing here yet.</p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {activePlaces.map((place) => (
                      <AttractionCard
                        key={place.fsqId ?? place.name}
                        place={place}
                      />
                    ))}
                  </div>
                );
              })()
            )}
          </Section>
        )}

        {/* Reviews (yours first) */}
        <Section
          id="reviews"
          title="What people say"
          subtitle={
            reviewCount > 0
              ? `${reviewCount} ${reviewCount === 1 ? "review" : "reviews"}`
              : "No reviews yet."
          }
          aside={myReviewAction}
        >
          <div id="your-review" className="scroll-mt-24">
            {myReviewState === "review_loading" ? (
              <Loading label="Loading your review…" />
            ) : myReviewState === "has_review" ? (
              <div className="mb-6">
                <p className="eyebrow mb-2">Your review</p>
                <ReviewCard
                  review={myReview}
                  variant="list"
                  title="You"
                  editTo={`/cities/${slug}/review`}
                  onDelete={openDeleteConfirm}
                />
              </div>
            ) : null}
          </div>

          {isPublicLoading ? <Loading label="Loading reviews…" /> : null}
          {reviewsError ? <ErrorMessage message={reviewsError} /> : null}

          {!isPublicLoading &&
          !reviewsError &&
          publicReviewsExcludingMine.length === 0 ? (
            <div className="rounded-3xl bg-canvas px-6 py-10 text-center">
              <MessageCircle className="mx-auto h-6 w-6 text-slate-300" />
              <p className="mt-2 text-slate-600">
                {hasMyReview
                  ? "No one else has reviewed this city yet."
                  : "No one has reviewed this city yet."}
              </p>
            </div>
          ) : !reviewsError ? (
            <div className="grid gap-4">
              {publicReviewsExcludingMine.map((review, idx) => {
                const reviewReactions = reactionState[review?.id] ?? {
                  reactions:
                    review?.reactions ?? DEFAULT_REVIEW_REACTION.reactions,
                  myReaction: review?.myReaction ?? null,
                };

                return (
                  <ReviewCard
                    key={
                      review?.id ||
                      `${review?.cityId || slug}__${review?.createdAtIso || idx}`
                    }
                    review={review}
                    variant="list"
                    title="Anonymous"
                    reactions={reviewReactions.reactions}
                    myReaction={reviewReactions.myReaction}
                    currentUserId={user?.sub ?? null}
                    isOwnReview={false}
                    onReactionChange={handleReactionChange}
                    reactionsDisabled={reactingReviewIds.has(review?.id)}
                  />
                );
              })}
            </div>
          ) : null}

          {nextPageCursor ? (
            <div className="pt-6">
              <Button
                onClick={loadMore}
                variant="secondary"
                disabled={isLoadingMore}
              >
                {isLoadingMore ? "Loading…" : "Show more reviews"}
              </Button>
            </div>
          ) : null}
        </Section>
      </div>
    </div>
  );
}
