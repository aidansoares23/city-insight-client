import { useNavigate, useParams, useLocation, Link } from "react-router-dom";
import { useMemo, useState, useCallback, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import api from "@/services/api";
import { useAuth } from "@/auth/authContext";

import { Button } from "@/components/ui/Button.jsx";
import { ConfirmDialog } from "@/components/ui/Dialog.jsx";
import ReviewCard from "@/components/reviews/ReviewCard";
import LocalTips from "@/components/reviews/LocalTips";
import { pickLocalTips } from "@/lib/reviewPrompts";
import { usePageTitle } from "@/hooks/usePageTitle";
import { cityMetaDescription } from "@/lib/seo";
import { acsPeriod } from "@/lib/rent";
import { track } from "@/lib/usageEvents";
import { Loading } from "@/components/ui/Loading.jsx";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";

import CityMap from "@/components/city/CityMap";
import { mapsUrl, numberedPlaces, placeId } from "@/lib/maps";
import CityPhotoGallery from "@/components/city/CityPhotoGallery";
import CityImage, { PhotoCredit } from "@/components/city/CityImage";
import { getCityPhotos } from "@/lib/city-photos";
import { Sparkles, MessageCircle, ChevronLeft, ExternalLink, GitCompareArrows } from "lucide-react";

import { fmtMoney, fmtOutOf10, safeNumOrNull, stripSummaryHeader } from "@/lib/format";
import { fmtDateTime } from "@/lib/datetime";
import { fetchMyReview, deleteMyReview as deleteMyReviewApi } from "@/lib/reviews";
import { fetchIsFavorite, addFavorite, removeFavorite } from "@/lib/favorites";
import { BarTitle } from "@/components/layout/BarTitle";
import FavoriteButton from "@/components/city/FavoriteButton";
import { SAFE_MARKDOWN } from "@/lib/safeMarkdown";
import PageSection from "@/components/layout/PageSection";
import { aqiCategory } from "@/lib/aqi";
import { FactGrid, Figure, RatingRow, AttractionCard, LivabilityPanel, GettingAway, Disclosure } from "@/components/city/CityDetailParts";
import { gettingAway } from "@/lib/nearby";
import { walkTrait, coastTrait } from "@/lib/traits";
import { cityChips } from "@/lib/cityChips";
import { useApiResource } from "@/hooks/useApiResource";
import { useCityReviews, DEFAULT_REVIEW_REACTION } from "@/hooks/useCityReviews";
import { useLivabilityWeights } from "@/auth/livabilityWeights";
import { personalScore } from "@/lib/personalFit";
import { apiPath } from "@/lib/apiPath";
import { fetchAllCities } from "@/lib/cities";
import { fetchMonthlyClimate, weatherSentence } from "@/lib/charts";
import RankStrip from "@/components/charts/RankStrip";
import YearOfWeather from "@/components/charts/YearOfWeather";
import AskLocals from "@/components/reviews/AskLocals";
import { fetchQuestions } from "@/lib/questions";
import { usePersonal } from "@/auth/personal";
import { interestMatches } from "@/lib/interests";


/** "The numbers": each one shown among every city in the list. `better` words the sentence. */
const RANK_STRIPS = [
  { key: "safetyScore", label: "Safety", better: "high", beatWord: "Safer than", ends: ["Less safe", "Safer"], format: fmtOutOf10 },
  { key: "medianRent", label: "Median rent", better: "low", beatWord: "Cheaper than", ends: ["Cheaper", "Pricier"], format: fmtMoney },
  { key: "aqiValue", label: "Air quality", better: "low", beatWord: "Cleaner air than", ends: ["Cleaner", "Dirtier"], format: (v) => `${v} AQI` },
  { key: "population", label: "Population", better: "high", beatWord: "Bigger than", ends: ["Smaller", "Bigger"], format: (v) => Number(v).toLocaleString(), log: true },
];

const ATTRACTION_CATEGORIES = [
  { key: "attractions", label: "Attractions" },
  { key: "restaurants", label: "Restaurants" },
  { key: "outdoors", label: "Outdoors" },
  { key: "nightlife", label: "Nightlife" },
];

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

/** City detail page — loads city data, the current user's review, and public reviews; supports pagination and inline delete. */
export default function CityDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const { weights } = useLivabilityWeights();

  const returnTo = `${location.pathname}${location.search}${location.hash}`;

  const cityResource = useApiResource(
    () => api.get(apiPath`/cities/${slug}/details`).then((res) => res.data),
    [slug],
  );
  const cityData = cityResource.data;
  const isCityLoading = cityResource.loading;
  const cityLoadError = cityResource.error ? "We couldn’t load this city. Try refreshing the page." : "";

  // The signed-in user's own review of this city (null when none).
  const myReviewResource = useApiResource(
    () =>
      fetchMyReview(slug).catch((err) => {
        if (err?.response?.status === 404) return null;
        throw err;
      }),
    [slug, user],
    { enabled: Boolean(user) },
  );
  const myReview = myReviewResource.data;
  const isMyReviewLoading = myReviewResource.loading;
  const setMyReview = myReviewResource.setData;

  const {
    reviews: publicReviews,
    isLoading: isPublicLoading,
    error: reviewsError,
    nextCursor: nextPageCursor,
    isLoadingMore,
    loadMore,
    reactionState,
    reactingIds: reactingReviewIds,
    react: handleReactionChange,
    removeReview,
  } = useCityReviews(slug);
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
  // Its own message, so a failed delete doesn't hide everyone else's reviews.
  const [deleteError, setDeleteError] = useState("");

  const favoriteResource = useApiResource(
    () => fetchIsFavorite(slug),
    [slug, user],
    { enabled: Boolean(user), initial: false },
  );
  const isFavorited = Boolean(favoriteResource.data);
  const setIsFavorited = favoriteResource.setData;
  const [isFavoriteLoading, setIsFavoriteLoading] = useState(false);
  const [favoriteError, setFavoriteError] = useState("");

  const attractionsResource = useApiResource(
    () => api.get(apiPath`/cities/${slug}/attractions`).then((res) => res.data),
    [slug],
  );
  const attractions = attractionsResource.data;
  const isAttractionsLoading = attractionsResource.loading;
  const [activeAttractionCategory, setActiveAttractionCategory] = useState("attractions");
  // The place whose card and map pin are highlighted together.
  const [activePlaceId, setActivePlaceId] = useState(null);

  const summaryResource = useApiResource(
    () => api.get(apiPath`/cities/${slug}/summary`).then((res) => res.data),
    [slug],
  );
  const summary = summaryResource.data;
  const isSummaryLoading = summaryResource.loading;
  // No summary (none written, AI off, or the request failed): the overview is just the score.
  const showSummary = isSummaryLoading || Boolean(summary?.summary);

  // Every city's numbers, to place this one among them, and the monthly weather normals.
  // Both come from cached, read-only endpoints; the charts fall back to plain figures without them.
  const cityList = useApiResource(fetchAllCities, []);
  const monthlyClimate = useApiResource(fetchMonthlyClimate, [], { initial: {} });

  const city = cityData?.city ?? null;
  const stats = cityData?.stats ?? null;
  const metrics = cityData?.metrics ?? null;

  // averages can be nested under stats.averages or flat on stats
  const avgRatings = stats?.averages ?? stats ?? {};

  usePageTitle(city?.name && city?.state ? `${city.name}, ${city.state}` : null, {
    description: city ? cityMetaDescription(city, metrics ?? {}) : undefined,
    // A city the API doesn't know: keep the error page out of search results.
    noindex: cityResource.error?.response?.status === 404,
  });

  // Once per city, when its data has loaded.
  const loadedCitySlug = city ? slug : null;
  useEffect(() => {
    if (loadedCitySlug) track("city_viewed", { city: loadedCitySlug });
  }, [loadedCitySlug]);

  /** Redirects to /login with a `returnTo` state so the user lands back here after signing in. */
  const goLoginAndReturn = useCallback(() => {
    navigate("/login", { state: { returnTo } });
  }, [navigate, returnTo]);

  /** Toggles this city's favorite status. Redirects to login if the user is signed out. */
  const toggleFavorite = useCallback(async () => {
    if (!user) {
      goLoginAndReturn();
      return;
    }

    setIsFavoriteLoading(true);
    setFavoriteError("");

    try {
      if (isFavorited) {
        await removeFavorite(slug);
        setIsFavorited(false);
      } else {
        await addFavorite(slug);
        setIsFavorited(true);
        track("favorite_added", { city: slug });
      }
    } catch (err) {
      console.error(err);
      setFavoriteError(isFavorited ? "Couldn’t remove this from your favorites. Try again." : "Couldn’t save this to your favorites. Try again.");
    } finally {
      setIsFavoriteLoading(false);
    }
  }, [user, slug, isFavorited, goLoginAndReturn, setIsFavorited]);

  const myReviewId = myReview?.id ?? null;
  const hasMyReview = Boolean(myReviewId);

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

  // From the reviews already loaded (the first page), so it costs no extra request.
  const localTips = useMemo(() => pickLocalTips(publicReviews), [publicReviews]);
  const questionsRes = useApiResource(() => fetchQuestions(slug), [slug], { initial: [] });
  const { homeCity, setHomeCity, interests } = usePersonal();
  const isYourCity = homeCity === slug;
  // Answers quoted in "From locals", by review, so the review cards don't repeat them.
  const quotedAnswerKeys = useMemo(
    () => new Map(localTips.map(({ review, answer }) => [review.id, answer.key])),
    [localTips],
  );

  /** Opens the delete confirmation dialog. */
  const openDeleteConfirm = useCallback(() => {
    setIsConfirmDeleteOpen(true);
  }, []);

  /** Calls the API to permanently delete the current user's review, then removes it from local state. */
  const executeDelete = useCallback(async () => {
    if (!slug) return;
    setDeleteError("");

    try {
      await deleteMyReviewApi(slug);
      setMyReview(null);
      removeReview(myReviewId);
    } catch (err) {
      console.error(err);
      setDeleteError("Couldn’t delete your review. Try again.");
    }
  }, [slug, myReviewId, setMyReview, removeReview]);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  if (isCityLoading) {
    // A screen tall, so the footer isn't in view only to be pushed away when the city loads.
    return (
      <div className="min-h-dvh" aria-busy="true" aria-label="Loading city">
        <div className="h-4 w-24 animate-pulse rounded-full bg-slate-100" />
        <div className="mt-4 aspect-[4/3] animate-pulse rounded-3xl bg-sky-wash/70 sm:aspect-[21/9]" />
        <div className="mt-6 h-10 w-64 animate-pulse rounded-full bg-slate-100" />
      </div>
    );
  }

  if (cityResource.error?.response?.status === 404) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-3xl font-semibold text-ink sm:text-4xl">We don’t cover that city yet</h1>
        <p className="mt-3 text-slate-500">The link may have a typo, or the city isn’t on City Insight.</p>
        <Button asChild variant="primary" size="lg" className="mt-8">
          <Link to="/cities">Explore cities</Link>
        </Button>
      </div>
    );
  }

  if (cityLoadError) {
    return <ErrorMessage message={cityLoadError} />;
  }

  if (!city) {
    return <div className="text-sm text-slate-600">City not found.</div>;
  }

  const censusYears = acsPeriod(metrics?.meta?.metricsSync?.source);
  const cityLat = safeNumOrNull(city.lat);
  const cityLng = safeNumOrNull(city.lng);
  const { label: aqiLabel, color: aqiColor } = aqiCategory(metrics?.aqiValue);
  const livabilityScore = cityData?.livability?.score ?? stats?.livabilityScore;
  const fit = personalScore(cityData?.livability?.parts, weights);
  const reviewCount = Number(stats?.count ?? 0);
  const hasGallery = getCityPhotos(slug).length > 0;
  const fromCompare = location.state?.from === "compare";
  // Hide "Things to do" entirely once we know a city has no places at all.
  // Nearest parks, skiing and airports; null without coordinates.
  const getaways = gettingAway(cityLat, cityLng);
  const hasPlaces =
    isAttractionsLoading ||
    ATTRACTION_CATEGORIES.some(
      (c) => (attractions?.categories?.[c.key]?.length ?? 0) > 0,
    );
  const hasCoords = Number.isFinite(cityLat) && Number.isFinite(cityLng);
  // With places to show, the map moves into "Things to do" and gets their pins.
  const mapInPlaces = hasPlaces && hasCoords;
  const activePlaces = attractions?.categories?.[activeAttractionCategory] ?? [];
  const mapsLink = hasCoords ? (
    <Button variant="secondary" asChild>
      <a href={mapsUrl(cityLat, cityLng)} target="_blank" rel="noopener noreferrer">
        <ExternalLink aria-hidden="true" />
        Open in Google Maps
      </a>
    </Button>
  ) : null;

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

  const walk = walkTrait(metrics);
  const coastWords = coastTrait(metrics);
  const coast = coastWords && { headline: coastWords.headline, miles: Number(metrics.oceanMiles) };
  const months = monthlyClimate.data?.[slug];
  const hasWeather = months?.length === 12;
  const strips = RANK_STRIPS.map((def) => ({
    ...def,
    cities: (cityList.data ?? [])
      .map((c) => ({ slug: c.slug, name: c.name, value: safeNumOrNull(c[def.key]) }))
      .filter((c) => c.value != null),
  })).filter((def) => def.cities.some((c) => c.slug === slug));
  const forYou = interestMatches(city && { ...metrics, lat: city.lat, lng: city.lng }, interests);
  const chips = cityChips({ highlights: city.highlights, topTags: stats?.topTags, metrics });
  // The coast sits with the other "how far is it" places.
  const getawayGrid = <GettingAway places={getaways} coast={coast} />;
  const getawayNote = "Straight-line distances, as the crow flies; drives are longer.";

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
      <div className="mt-5 flex items-start justify-between gap-3 sm:items-end sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold leading-tight text-ink sm:text-5xl">
            {city.name}
            {city.state && (
              <span className="ml-2 text-2xl font-medium text-slate-500 sm:text-3xl">
                {city.state}
              </span>
            )}
          </h1>
          <BarTitle title={city.state ? `${city.name}, ${city.state}` : city.name} />
          {city.tagline ? (
            <p className="mt-2 max-w-2xl text-base text-slate-500 sm:text-lg">
              {city.tagline}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2 pt-0.5 sm:pt-0">
          <FavoriteButton
            isFavorited={isFavorited}
            loading={isFavoriteLoading}
            onToggle={toggleFavorite}
            variant="secondary"
            compact
          />
          <Button variant="secondary" className="w-10 has-[>svg]:px-0 sm:w-auto sm:has-[>svg]:px-4" asChild>
            <Link to={`/compare?a=${slug}`} aria-label={`Compare ${city.name} with another city`}>
              <GitCompareArrows className="h-4 w-4" />
              <span className="hidden sm:inline">Compare</span>
            </Link>
          </Button>
        </div>
      </div>
      {favoriteError ? (
        <p role="alert" className="mt-2 text-sm text-rose-700 sm:text-right">
          {favoriteError}
        </p>
      ) : null}

      {chips.length > 0 && (
        <ul aria-label={`${city.name} at a glance`} className="mt-4 flex flex-wrap gap-2">
          {chips.map(({ label, count }) => (
            <li
              key={label}
              title={count ? `${count} locals say so` : undefined}
              className="rounded-full border border-line bg-white px-3 py-1 text-sm text-slate-700"
            >
              {label}
              {count ? <span className="tabular-nums text-slate-500"> · {count}</span> : null}
            </li>
          ))}
        </ul>
      )}

      {/* A thin line between sections. The scroll margin is smaller than usual because each
          section's top padding already keeps a linked heading clear of the top bar. */}
      <div className="mt-10 divide-y divide-line *:py-10 *:first:pt-0 *:last:pb-0 sm:*:py-14 [&>section]:scroll-mt-14 sm:[&>section]:scroll-mt-10">
        {/* The summary and the score. The chips above already say what it's like. */}
        <section id="overview" aria-labelledby="overview-title" className="scroll-mt-24">
          <h2 id="overview-title" className="sr-only">Overview</h2>
          <div className={showSummary ? "grid gap-8 lg:grid-cols-[1fr_20rem] lg:gap-12" : "max-w-md"}>
            {showSummary && (
              <div>
                {isSummaryLoading ? (
                  <div className="space-y-3">
                    <div className="h-4 w-full animate-pulse rounded-full bg-slate-100" />
                    <div className="h-4 w-11/12 animate-pulse rounded-full bg-slate-100" />
                    <div className="h-4 w-4/6 animate-pulse rounded-full bg-slate-100" />
                  </div>
                ) : (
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
                    <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-slate-500">
                      <Sparkles className="h-3.5 w-3.5" />
                      Written by AI from this page’s data and reviews
                      {summary.generatedAt
                        ? ` · ${new Date(summary.generatedAt).toLocaleDateString()}`
                        : ""}
                    </p>
                  </div>
                )}
              </div>
            )}
            <LivabilityPanel
              score={livabilityScore}
              reviewCount={reviewCount}
              fit={fit}
            />
          </div>

          {forYou.length > 0 && (
            <p className="mt-8 text-[15px] text-slate-600">
              <span className="font-medium text-ink">For you: </span>
              {forYou.map((m) => m.text).join(" · ")}
              <Link to="/account#interests" className="ml-2 text-xs text-slate-500 underline-offset-4 hover:underline">
                Edit interests
              </Link>
            </p>
          )}
        </section>

        {hasGallery && (
          <PageSection id="photos" title="Photos">
            <CityPhotoGallery slug={slug} />
          </PageSection>
        )}

        {localTips.length > 0 && (
          <PageSection id="from-locals" title="From locals" subtitle="Things you won't find in the numbers, from people who live here or have been.">
            <LocalTips tips={localTips} />
          </PageSection>
        )}

        {/* Map (on its own only when there are no places to pin) */}
        {!mapInPlaces && (
          <PageSection
            id="location"
            title="Where it is"
            aside={mapsLink}
          >
            {hasCoords ? (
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
          </PageSection>
        )}

        {/* Things to do, with the map and a numbered pin for each place, then further afield */}
        {hasPlaces && (
          <PageSection
            id="things-to-do"
            title="Things to do"
            subtitle="Popular spots nearby, from OpenStreetMap contributors."
            aside={mapsLink}
          >
            <div className="mb-5 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-white p-0.5 scrollbar-none">
              {ATTRACTION_CATEGORIES.map((category) => (
                <button
                  key={category.key}
                  type="button"
                  aria-pressed={activeAttractionCategory === category.key}
                  onClick={() => {
                    setActiveAttractionCategory(category.key);
                    setActivePlaceId(null);
                  }}
                  className={
                    activeAttractionCategory === category.key
                      ? "h-9 shrink-0 whitespace-nowrap rounded-full bg-ink px-3 text-[13px] font-medium text-white sm:px-4 sm:text-sm"
                      : "h-9 shrink-0 whitespace-nowrap rounded-full px-3 text-[13px] font-medium text-slate-600 hover:text-ink sm:px-4 sm:text-sm"
                  }
                >
                  {category.label}
                </button>
              ))}
            </div>

            {mapInPlaces && (
              <div className="mb-5 overflow-hidden rounded-3xl border border-line">
                <CityMap
                  cityName={city.name}
                  state={city.state}
                  lat={cityLat}
                  lng={cityLng}
                  places={numberedPlaces(activePlaces)}
                  activeId={activePlaceId}
                  onSelect={setActivePlaceId}
                />
              </div>
            )}

            {isAttractionsLoading ? (
              <Loading label="Loading places…" />
            ) : activePlaces.length === 0 ? (
              <p className="text-slate-500">Nothing here yet.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {activePlaces.map((place, i) => {
                  const id = placeId(place);
                  // Only a place with a pin gets its number, so every number on a card is on the map.
                  const pinned = mapInPlaces && Number.isFinite(place.lat) && Number.isFinite(place.lng);
                  return (
                    <AttractionCard
                      key={id}
                      place={place}
                      cityName={city.name}
                      number={pinned ? i + 1 : null}
                      active={id === activePlaceId}
                      onActivate={() => setActivePlaceId(id)}
                      onDeactivate={() => setActivePlaceId((cur) => (cur === id ? null : cur))}
                    />
                  );
                })}
              </div>
            )}

            {getaways && (
              <div id="getting-away" className="mt-10 scroll-mt-24">
                <h3 className="text-lg font-semibold text-ink">Further afield</h3>
                <p className="mt-1 text-sm text-slate-500">{getawayNote}</p>
                <div className="mt-4">{getawayGrid}</div>
              </div>
            )}
          </PageSection>
        )}

        {/* Getting away on its own, for a city with no places to list */}
        {getaways && !hasPlaces && (
          <PageSection
            id="getting-away"
            title="Getting away"
            subtitle={`The nearest parks, skiing and airports. ${getawayNote}`}
          >
            {getawayGrid}
          </PageSection>
        )}

        {hasWeather && (
          <PageSection id="weather" title="A year of weather" subtitle={weatherSentence(months)}>
            <div className="max-w-3xl">
              <YearOfWeather months={months} name={city.name} />
              <p className="mt-4 text-xs text-slate-500">
                NOAA 1991–2020 averages from the nearest weather station. A rainy day has at least 0.1 inches of rain.
              </p>
            </div>
          </PageSection>
        )}

        {/* Numbers: the figures, with the charts placing them among every city one click away */}
        <PageSection
          id="numbers"
          title="The numbers"
          aside={
            <Button variant="secondary" asChild>
              <Link to="/methodology#sources" target="_blank" rel="noopener noreferrer">
                Where these come from
              </Link>
            </Button>
          }
        >
          <FactGrid>
            <Figure
              label="Safety"
              value={fmtOutOf10(metrics?.safetyScore)}
              note="From crime data"
            />
            <Figure
              label="Median rent"
              value={
                metrics?.medianRent != null
                  ? fmtMoney(metrics.medianRent)
                  : "N/A"
              }
              // What all renters paid, long-time tenants included: new leases usually cost more.
              note={censusYears ? `What renters paid, ${censusYears}` : "What renters paid (Census)"}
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
            <Figure
              label="Population"
              value={
                metrics?.population != null
                  ? Number(metrics.population).toLocaleString()
                  : "N/A"
              }
              note={censusYears ? `Census, ${censusYears}` : "Latest estimate"}
            />
            {walk && (
              <Figure
                label="Walkability"
                value={`${Number(metrics.walkIndex).toFixed(1)}/20`}
                note={walk.headline}
              />
            )}
          </FactGrid>

          {strips.length > 0 && (
            <Disclosure
              className="mt-6"
              show={`See how ${city.name} compares`}
              hide="Hide the comparison"
            >
              <p className="mb-6 max-w-2xl text-sm text-slate-600">
                Each gray dot is another California city we cover; {city.name} is in blue. Tap or point at a dot to see which city it is.
              </p>
              <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
                {strips.map((def) => (
                  <RankStrip
                    key={def.key}
                    label={def.label}
                    cities={def.cities}
                    slug={slug}
                    format={def.format}
                    better={def.better}
                    beatWord={def.beatWord}
                    ends={def.ends}
                    log={def.log}
                    aside={def.key === "aqiValue" && metrics?.aqiValue != null ? <span className={`text-sm ${aqiColor}`}>{aqiLabel}</span> : null}
                  />
                ))}
              </div>
            </Disclosure>
          )}
          <p className="mt-4 text-xs text-slate-500">
            Updated {fmtDateTime(metrics?.meta?.metricsSync?.syncedAtIso)}
          </p>
        </PageSection>

        {/* Reviews (yours first); the ratings breakdown is one click away */}
        <PageSection
          id="reviews"
          title="What locals say"
          subtitle={
            reviewCount > 0
              ? `${reviewCount} ${reviewCount === 1 ? "review" : "reviews"}`
              : "No reviews yet."
          }
          aside={myReviewAction}
        >
          {reviewCount > 0 && (
            <Disclosure
              className="mb-8"
              show="How locals rate it, next to the measured numbers"
              hide="Hide the ratings"
            >
              <div id="locals" className="max-w-3xl scroll-mt-24 space-y-5">
                <RatingRow label="Safety" value={avgRatings?.safety} objective={metrics?.safetyScore} />
                <RatingRow label="Affordability" value={avgRatings?.affordability} objective={metrics?.costScore} />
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
            </Disclosure>
          )}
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
                <ErrorMessage className="mt-3" message={deleteError} />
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
                    quotedAnswerKey={quotedAnswerKeys.get(review?.id) ?? null}
                    reportable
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
        </PageSection>

        {/* Ask a local: questions from people deciding, answered by residents */}
        <PageSection
          id="ask-a-local"
          title="Ask a local"
          subtitle={
            questionsRes.data?.length
              ? "Questions from people thinking of moving here, answered by people who live here."
              : "Something the numbers don't answer? People who live here can."
          }
          aside={
            isYourCity ? (
              <Link to="/your-city" className="text-sm font-medium text-sky-deep underline-offset-4 hover:underline">
                This is your city
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setHomeCity(slug).catch(() => {})}
                className="text-sm font-medium text-slate-500 underline-offset-4 hover:text-ink hover:underline"
              >
                Live here? Make it your city
              </button>
            )
          }
        >
          <AskLocals
            slug={slug}
            cityName={city.name}
            questions={questionsRes.data}
            onQuestionsChange={questionsRes.setData}
            limit={5}
          />
        </PageSection>
      </div>
    </div>
  );
}
