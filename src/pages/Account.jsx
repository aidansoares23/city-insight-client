import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/auth/authContext";

import { Button } from "@/components/ui/Button.jsx";
import { ConfirmDialog } from "@/components/ui/Dialog.jsx";
import ReviewCard from "@/components/reviews/ReviewCard";
import { usePageTitle } from "@/hooks/usePageTitle";
import PageNav from "@/components/layout/PageNav";
import CityImage from "@/components/city/CityImage";
import { Loading } from "@/components/ui/Loading.jsx";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";

import { Pencil, Trash2, Heart, Check, LogOut } from "lucide-react";

import { fmtDate, fmtDateTime } from "@/lib/datetime";
import { initialsFromUser } from "@/lib/format";
import { prettyCityFromSlug } from "@/lib/cities";
import { fetchMyReviews, deleteMyReview, deleteMyAccount } from "@/lib/reviews";
import { fetchMyFavorites, removeFavorite } from "@/lib/favorites";
import { updateMyProfile } from "@/lib/me";
import { sanitizeDisplayName } from "@/lib/sanitize";
import { RATING_KEYS, derivedOverall } from "@/lib/ratings";
import { errorText } from "@/lib/errors";
import { cn } from "@/utils/utils";
import { BLOCKED_FIELD, useBlockedWords } from "@/hooks/useWordFilter";
import BlockedWordNote from "@/components/ui/BlockedWordNote";
import PageSection from "@/components/layout/PageSection";
import LivabilityPriorities from "@/components/account/LivabilityPriorities";
import { useApiResource } from "@/hooks/useApiResource";
import YourCityCard from "@/components/account/YourCityCard";
import MyQuestions from "@/components/account/MyQuestions";
import InterestsPicker from "@/components/account/InterestsPicker";
import { fetchAllCities } from "@/lib/cities";
import { savedChanges } from "@/lib/me";

/** One quiet label/value line in Settings. */
function SettingRow({ label, value }) {
  return (
    <div className="grid gap-1 py-3.5 sm:grid-cols-[12rem_1fr] sm:gap-6">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 truncate text-ink">{value}</dd>
    </div>
  );
}

/** Profile picture, or initials when there is none. */
function Avatar({ user }) {
  const src = user?.picture;
  if (src) {
    return (
      <img
        src={src}
        alt=""
        referrerPolicy="no-referrer"
        className="h-20 w-20 shrink-0 rounded-full object-cover ring-4 ring-sky-wash"
      />
    );
  }
  return (
    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-sky-wash text-2xl font-semibold text-ink">
      {initialsFromUser(user)}
    </div>
  );
}

/** Calm section: heading, optional control on the right, content. */

function Empty({ children }) {
  return <p className="rounded-2xl bg-canvas px-5 py-6 text-[15px] text-slate-600">{children}</p>;
}

function TileSkeletons() {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i}>
          <div className="aspect-[4/3] animate-pulse rounded-2xl bg-slate-100" />
          <div className="mt-3 h-4 w-2/3 animate-pulse rounded-full bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

/** User account page showing profile info, review list with edit/delete, and an account-deletion option. */
export default function Account() {
  const { user, loading: authLoading, logout, logoutEverywhere, refreshSessionUser } = useAuth();

  const reviewsResource = useApiResource(() => fetchMyReviews({ limit: 50 }), [user], {
    enabled: Boolean(user),
    initial: [],
  });
  const myReviews = reviewsResource.data;
  const setMyReviews = reviewsResource.setData;
  const isReviewsLoading = reviewsResource.loading;
  // Failures of actions on this page (delete, sign out everywhere); load errors come from the resource.
  const [actionError, setError] = useState("");
  const error =
    actionError || (reviewsResource.error ? errorText(reviewsResource.error, "Failed to load reviews") : "");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [pendingDeleteSlug, setPendingDeleteSlug] = useState(null);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [signOutAllOpen, setSignOutAllOpen] = useState(false);

  const favoritesResource = useApiResource(() => fetchMyFavorites(), [user], {
    enabled: Boolean(user),
    initial: [],
  });
  const myFavorites = favoritesResource.data;
  // Today's numbers for saved cities, to say what's changed since each was saved.
  const hasSnapshots = myFavorites.some((f) => f.savedAs);
  const cityRows = useApiResource(fetchAllCities, [hasSnapshots], { enabled: hasSnapshots, initial: [] }).data;
  const setMyFavorites = favoritesResource.setData;
  const isFavoritesLoading = favoritesResource.loading;
  const [favoritesActionError, setFavoritesError] = useState("");
  const favoritesError =
    favoritesActionError ||
    (favoritesResource.error ? errorText(favoritesResource.error, "Failed to load favorites") : "");
  const [unfavoriteLoadingSlug, setUnfavoriteLoadingSlug] = useState(null);

  // Inline display name editing
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState("");
  const [nameSaving, setNameSaving] = useState(false);
  const [nameError, setNameError] = useState("");
  const nameBlocked = useBlockedWords(editingName ? nameValue : "", { strict: true });
  const nameInputRef = useRef(null);

  // Review sort
  const [reviewSort, setReviewSort] = useState("newest");

  usePageTitle(authLoading ? "Account" : user ? "Account" : "Sign in", { noindex: true });

  // Focus input when entering name edit mode
  useEffect(() => {
    if (editingName && nameInputRef.current) {
      nameInputRef.current.focus();
      nameInputRef.current.select();
    }
  }, [editingName]);

  const citiesReviewed = useMemo(() => {
    const uniqueCities = new Set(
      myReviews.map((review) => review?.cityId).filter(Boolean),
    );
    return uniqueCities.size;
  }, [myReviews]);

  // Stats derived from reviews
  const reviewStats = useMemo(() => {
    if (myReviews.length === 0) return null;
    const avgs = {};
    for (const key of RATING_KEYS) {
      const vals = myReviews
        .map((r) => r?.ratings?.[key])
        .filter((v) => v != null);
      avgs[key] = vals.length
        ? vals.reduce((a, b) => a + b, 0) / vals.length
        : null;
    }
    const mostRecent =
      myReviews[0]?.updatedAt ?? myReviews[0]?.createdAt ?? null;
    return { avgs, mostRecent, total: myReviews.length };
  }, [myReviews]);

  // Sorted reviews
  const sortedReviews = useMemo(() => {
    const copy = [...myReviews];
    switch (reviewSort) {
      case "oldest":
        return copy.sort((a, b) =>
          (a.createdAt ?? "") < (b.createdAt ?? "") ? -1 : 1,
        );
      case "city":
        return copy.sort((a, b) =>
          (a.cityId ?? "").localeCompare(b.cityId ?? ""),
        );
      case "highest":
        return copy.sort(
          (a, b) => derivedOverall(b.ratings) - derivedOverall(a.ratings),
        );
      case "lowest":
        return copy.sort(
          (a, b) => derivedOverall(a.ratings) - derivedOverall(b.ratings),
        );
      default:
        return copy; // newest — API already returns newest first
    }
  }, [myReviews, reviewSort]);

  const onDeleteReview = useCallback((citySlug) => {
    if (!citySlug) return;
    setPendingDeleteSlug(citySlug);
    setDeleteConfirmOpen(true);
  }, []);

  const onConfirmDelete = useCallback(async () => {
    if (!pendingDeleteSlug) return;
    try {
      await deleteMyReview(pendingDeleteSlug);
      setMyReviews((prev) =>
        prev.filter((review) => review?.cityId !== pendingDeleteSlug),
      );
    } catch (e) {
      console.error(e);
      setError("Failed to delete review.");
    } finally {
      setPendingDeleteSlug(null);
    }
  }, [pendingDeleteSlug, setMyReviews]);

  const onConfirmDeleteAccount = useCallback(async () => {
    try {
      await deleteMyAccount();
      await logout();
    } catch (e) {
      console.error(e);
      setError("Failed to delete account.");
    }
  }, [logout]);

  const onConfirmSignOutAll = useCallback(async () => {
    try {
      await logoutEverywhere();
    } catch (e) {
      console.error(e);
      setError("Couldn’t sign out of your other devices. Please try again.");
    }
  }, [logoutEverywhere]);

  const onUnfavorite = useCallback(async (citySlug) => {
    if (!citySlug) return;
    setUnfavoriteLoadingSlug(citySlug);
    try {
      await removeFavorite(citySlug);
      setMyFavorites((prev) => prev.filter((f) => f.cityId !== citySlug));
    } catch (e) {
      console.error(e);
      setFavoritesError("Failed to remove favorite.");
    } finally {
      setUnfavoriteLoadingSlug(null);
    }
  }, [setMyFavorites]);

  function startEditName() {
    setNameValue(user?.displayName || "");
    setNameError("");
    setEditingName(true);
  }

  async function commitNameEdit() {
    const result = sanitizeDisplayName(nameValue);
    if (!result.ok) {
      setNameError(result.error);
      return;
    }
    const trimmed = result.value;
    if (trimmed === user?.displayName) {
      setEditingName(false);
      return;
    }
    setNameSaving(true);
    setNameError("");
    try {
      await updateMyProfile({ displayName: trimmed });
      await refreshSessionUser();
      setEditingName(false);
    } catch (e) {
      console.error(e);
      setNameError(
        errorText(e, "Failed to update name."),
      );
    } finally {
      setNameSaving(false);
    }
  }

  function cancelNameEdit() {
    setEditingName(false);
    setNameError("");
  }

  function handleNameKeyDown(e) {
    if (e.key === "Enter") {
      e.preventDefault();
      commitNameEdit();
    } else if (e.key === "Escape") {
      cancelNameEdit();
    }
  }

  if (authLoading) return <Loading />;

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-3xl font-semibold text-ink">Sign in to see your account</h1>
        <p className="mt-3 text-slate-500">Your saved cities and reviews live here.</p>
      </div>
    );
  }

  // Support either user shape:
  // - legacy: user.metadata.createdAt / lastSignInTime
  // - current: user.createdAt / updatedAt
  const createdAt = user.metadata?.createdAt ?? user.createdAt;
  const lastSignIn = user.metadata?.lastSignInTime ?? user.updatedAt;

  return (
    <>
      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete review?"
        description="This cannot be undone."
        confirmLabel="Delete"
        onConfirm={onConfirmDelete}
      />
      <ConfirmDialog
        open={signOutAllOpen}
        onOpenChange={setSignOutAllOpen}
        title="Sign out everywhere?"
        description="This signs you out on every device and browser, including this one. You can sign back in with Google any time."
        confirmLabel="Sign out everywhere"
        onConfirm={onConfirmSignOutAll}
      />
      <ConfirmDialog
        open={deleteAccountOpen}
        onOpenChange={setDeleteAccountOpen}
        title="Delete your account?"
        description="This will permanently delete your account and all your reviews. This cannot be undone."
        confirmLabel="Delete account"
        onConfirm={onConfirmDeleteAccount}
        requireConfirmText="delete my account"
      />

      <div className="min-w-0 animate-in fade-in duration-300">
        {/* Profile header */}
        <header id="profile" className="scroll-mt-24 flex flex-col gap-6 pt-2 sm:flex-row sm:items-center">
          <Avatar user={user} />
          <div className="min-w-0 flex-1">
            {editingName ? (
              <div className="max-w-md space-y-2">
                <label htmlFor="display-name" className="text-sm text-slate-500">
                  Display name
                </label>
                <input
                  id="display-name"
                  ref={nameInputRef}
                  type="text"
                  value={nameValue}
                  onChange={(e) => {
                    setNameValue(e.target.value);
                    setNameError("");
                  }}
                  onKeyDown={handleNameKeyDown}
                  maxLength={50}
                  disabled={nameSaving}
                  aria-invalid={nameBlocked || undefined}
                  aria-describedby="display-name-note"
                  className={cn(
                    "h-11 w-full rounded-full border border-line bg-white px-4 text-lg font-semibold text-ink outline-none focus:border-[hsl(var(--ring))] focus:ring-4 focus:ring-sky-wash disabled:opacity-50",
                    nameBlocked && BLOCKED_FIELD,
                  )}
                />
                <BlockedWordNote id="display-name-note" show={nameBlocked && !nameError} />
                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={commitNameEdit} disabled={nameSaving}>
                    <Check className="mr-1.5 h-4 w-4" />
                    {nameSaving ? "Saving…" : "Save"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={cancelNameEdit} disabled={nameSaving}>
                    Cancel
                  </Button>
                </div>
                {nameError && <p className="text-sm text-rose-600">{nameError}</p>}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className="truncate text-3xl font-semibold text-ink sm:text-4xl">
                  {user.displayName || "Your account"}
                </h1>
                <button
                  type="button"
                  onClick={startEditName}
                  aria-label="Edit display name"
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm text-slate-500 transition-colors hover:bg-canvas hover:text-ink"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
              </div>
            )}
            <p className="mt-1 truncate text-slate-500">{user.email || ""}</p>
            <p className="mt-3 text-sm text-slate-500">
              {citiesReviewed > 0
                ? `${citiesReviewed} ${citiesReviewed === 1 ? "city" : "cities"} reviewed`
                : "No reviews yet"}
              {myFavorites.length > 0
                ? ` · ${myFavorites.length} saved`
                : ""}
              {createdAt ? ` · Joined ${fmtDate(createdAt)}` : ""}
            </p>
          </div>
        </header>

        <p className="mt-6 max-w-2xl rounded-2xl bg-sky-wash/60 px-5 py-3.5 text-sm leading-relaxed text-slate-600">
          Your name and photo stay here. Reviews show up on city pages without them.
        </p>

        <div className="mt-8">
          <YourCityCard />
        </div>

        <PageNav
          className="mt-8"
          label=""
          items={[
            { href: "#questions", label: "Questions" },
            { href: "#saved", label: "Saved cities" },
            { href: "#interests", label: "Interests" },
            { href: "#reviews", label: "Your reviews" },
            { href: "#settings", label: "Settings" },
          ]}
        />

        <div className="mt-4 space-y-20">
          {/* Ask a local: what you asked and answered */}
          <PageSection id="questions" title="Your questions" subtitle="What you've asked locals, and what you've answered.">
            <MyQuestions />
          </PageSection>

          {/* Saved cities */}
          <PageSection id="saved" title="Saved cities">
            {isFavoritesLoading ? <TileSkeletons /> : null}
            {favoritesError ? <ErrorMessage message={favoritesError} /> : null}
            {!isFavoritesLoading && !favoritesError && myFavorites.length === 0 ? (
              <Empty>
                Tap the heart on any city page to keep it here.{" "}
                <Link to="/cities" className="font-medium text-ink underline decoration-sky-soft decoration-2 underline-offset-4">
                  Explore cities
                </Link>
              </Empty>
            ) : null}
            {!isFavoritesLoading && !favoritesError && myFavorites.length > 0 ? (
              <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
                {myFavorites.map((fav) => {
                  const slug = fav.cityId;
                  const label = prettyCityFromSlug(slug);
                  const isRemoving = unfavoriteLoadingSlug === slug;
                  return (
                    <li key={slug} className="group relative">
                      <Link to={`/cities/${slug}`} className="block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-4">
                        <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-sky-wash">
                          <CityImage slug={slug} name={label} className="tile-photo" />
                        </div>
                        <p className="truncate px-1 pt-3 font-semibold text-ink underline-offset-4 decoration-sky-soft decoration-2 group-hover:underline">
                          {label}
                        </p>
                        {(() => {
                          const changes = savedChanges(fav.savedAs, cityRows.find((r) => r.slug === slug));
                          return changes.length ? (
                            <p className="px-1 text-sm text-sky-deep">{changes.join(" · ")} since you saved it</p>
                          ) : null;
                        })()}
                      </Link>
                      <button
                        type="button"
                        onClick={() => onUnfavorite(slug)}
                        disabled={isRemoving}
                        aria-label={`Remove ${label} from saved cities`}
                        title="Remove"
                        className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow-sm transition hover:bg-white disabled:opacity-50"
                      >
                        <Heart className="h-4 w-4 fill-rose-400 text-rose-400" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </PageSection>

          {/* Interests */}
          <PageSection id="interests" title="Interests" subtitle="What you like doing. Tap to pick.">
            <InterestsPicker />
          </PageSection>

          {/* Reviews */}
          <PageSection
            id="reviews"
            title="Your reviews"
            aside={
              !isReviewsLoading && myReviews.length > 1 ? (
                <label className="flex items-center gap-2 text-sm text-slate-500">
                  Sort
                  <select
                    value={reviewSort}
                    onChange={(e) => setReviewSort(e.target.value)}
                    className="h-9 rounded-full border border-line bg-white px-3 text-sm text-ink outline-none focus:border-[hsl(var(--ring))] focus:ring-4 focus:ring-sky-wash"
                  >
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    <option value="city">City A–Z</option>
                    <option value="highest">Highest rated</option>
                    <option value="lowest">Lowest rated</option>
                  </select>
                </label>
              ) : null
            }
          >
            {isReviewsLoading ? <Loading label="Loading reviews…" /> : null}
            {error ? <ErrorMessage message={error} /> : null}

            {!isReviewsLoading && !error && myReviews.length === 0 ? (
              <Empty>
                You haven’t reviewed a city yet. Lived somewhere we cover? Open its page and add yours.
              </Empty>
            ) : null}

            {!isReviewsLoading && !error && reviewStats ? (
              <dl className="mb-10 grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-4">
                {RATING_KEYS.map((key) => {
                  const avg = reviewStats.avgs[key];
                  return (
                    <div key={key}>
                      <dt className="text-sm capitalize text-slate-500">{key}</dt>
                      <dd className="mt-1 text-2xl font-semibold tabular-nums text-ink">
                        {avg != null ? (Math.round(avg * 10) / 10).toFixed(1) : "N/A"}
                      </dd>
                    </div>
                  );
                })}
                <p className="col-span-full -mt-1 text-xs text-slate-500">
                  Your average across {reviewStats.total} {reviewStats.total === 1 ? "review" : "reviews"}, out of 10.
                </p>
              </dl>
            ) : null}

            {!isReviewsLoading && !error && myReviews.length > 0 ? (
              <div className="divide-y divide-line border-y border-line">
                {sortedReviews.map((review, index) => {
                  const citySlug = review?.cityId || "unknown-city";
                  const key =
                    review?.id ||
                    `${citySlug}__${review?.updatedAt ?? review?.updatedAtIso ?? review?.createdAt ?? review?.createdAtIso ?? index}`;
                  const cityLabel =
                    review?.cityName || review?.cityLabel || prettyCityFromSlug(citySlug);
                  return (
                    <ReviewCard
                      key={key}
                      review={review}
                      variant="account"
                      title="You"
                      showCity
                      cityLabel={cityLabel}
                      editTo={`/cities/${citySlug}/review`}
                      editState={{ returnTo: "/account" }}
                      onDelete={() => onDeleteReview(citySlug)}
                    />
                  );
                })}
              </div>
            ) : null}
          </PageSection>

          {/* Livability priorities */}
          <PageSection id="priorities" title="What matters to you" subtitle="Your own take on livability.">
            <LivabilityPriorities />
          </PageSection>

          {/* Settings */}
          <PageSection id="settings" title="Settings">
            <dl className="divide-y divide-line border-y border-line text-[15px]">
              <SettingRow label="Email" value={user.email || "N/A"} />
              <SettingRow label="Signed in with" value="Google" />
              <SettingRow label="Account created" value={fmtDateTime(createdAt)} />
              <SettingRow label="Last sign-in" value={fmtDateTime(lastSignIn)} />
            </dl>
            <div className="mt-10 flex flex-col gap-4 rounded-3xl border border-line px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                <h3 className="font-semibold text-ink">Sign out everywhere</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Ends your session on every device, in case you signed in somewhere you shouldn’t stay signed in.
                </p>
              </div>
              <Button variant="secondary" onClick={() => setSignOutAllOpen(true)} className="shrink-0">
                <LogOut className="mr-2 h-4 w-4" />
                Sign out everywhere
              </Button>
            </div>
            <div className="mt-4 flex flex-col gap-4 rounded-3xl border border-rose-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                <h3 className="font-semibold text-ink">Delete your account</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Removes your profile, reviews, saved cities and Ask history for good.
                </p>
              </div>
              <Button variant="danger" onClick={() => setDeleteAccountOpen(true)} className="shrink-0">
                <Trash2 className="mr-2 h-4 w-4" />
                Delete account
              </Button>
            </div>
          </PageSection>
        </div>
      </div>
    </>
  );
}
