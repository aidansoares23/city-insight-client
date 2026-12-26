import { useEffect, useMemo, useState, useCallback } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/auth/authContext";

import { Button } from "@/components/ui/Button.jsx";
import { Loading } from "@/components/ui/Loading.jsx";
import { ConfirmDialog } from "@/components/ui/Dialog.jsx";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";
import { RatingSlider } from "@/components/ui/RatingSlider.jsx";
import CityImage from "@/components/city/CityImage";
import { usePageTitle } from "@/hooks/usePageTitle";
import { track } from "@/lib/usageEvents";

import { Trash2 } from "lucide-react";

import { safeReturnTo } from "@/lib/routing";
import { prettyCityFromSlug } from "@/lib/cities";
import {
  RATING_KEYS,
  RATING_LABELS,
  clampRating10,
  derivedOverall,
  makeEmptyReviewForm,
  normalizeReviewToForm,
} from "@/lib/ratings";
import { fetchMyReviewStatus, upsertMyReview, deleteMyReview } from "@/lib/reviews";
import {
  ANSWER_MAX,
  CONNECTION_OPTIONS,
  LIFE_STAGE_OPTIONS,
  MAX_TAGS,
  REVIEW_QUESTIONS,
  REVIEW_TAGS,
  answersFromForm,
} from "@/lib/reviewPrompts";
import { errorText } from "@/lib/errors";
import { cn } from "@/utils/utils";
import { BLOCKED_FIELD, useBlockedWords } from "@/hooks/useWordFilter";
import BlockedWordNote from "@/components/ui/BlockedWordNote";

const RATING_DESCRIPTIONS = {
  safety: "How safe did you feel day to day?",
  affordability: "Rent, groceries, eating out.",
  walkability: "Getting around on foot, bike or transit.",
  cleanliness: "Streets, parks and upkeep.",
};

const COMMENT_MAX = 800;

const TEXT_FIELD =
  "w-full resize-y rounded-2xl border border-line bg-white px-4 py-3 text-[15px] leading-relaxed text-ink outline-none transition placeholder:text-slate-500 focus:border-[hsl(var(--ring))] focus:ring-4 focus:ring-sky-wash";

/** One of the optional short-answer boxes, with its live word check. */
function AnswerField({ question, value, onChange }) {
  const id = `answer-${question.key}`;
  const blocked = useBlockedWords(value);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="font-medium text-ink">
          {question.label}
        </label>
        <span className="shrink-0 whitespace-nowrap text-xs tabular-nums text-slate-500">
          {value.length}&thinsp;/&thinsp;{ANSWER_MAX}
        </span>
      </div>
      <textarea
        id={id}
        className={cn(TEXT_FIELD, "mt-2", blocked && BLOCKED_FIELD)}
        aria-invalid={blocked || undefined}
        aria-describedby={`${id}-note`}
        value={value}
        onChange={(e) => onChange(question.key, e.target.value)}
        rows={2}
        placeholder={question.placeholder}
        maxLength={ANSWER_MAX}
      />
      <BlockedWordNote id={`${id}-note`} show={blocked} />
    </div>
  );
}

/** The form's field id for a server field name ("comment", "answers.hiddenGem"). */
const fieldIdFor = (name) => (name === "comment" ? "review-comment" : `answer-${String(name).replace(/^answers\./, "")}`);

/** Puts the cursor in the first refused field; focusing scrolls it into view. */
function focusField(name) {
  const el = document.getElementById(fieldIdFor(name));
  el?.focus();
  el?.scrollIntoView({ behavior: "smooth", block: "center" });
}

/** Pill styling shared by the single-choice and tick-several rows. */
function chipClass(selected, disabled = false) {
  // relative: keeps each sr-only input inside its chip, so focusing it doesn't scroll the page.
  return `relative rounded-full border px-4 py-2 text-sm transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-sky-wash ${
    selected
      ? "cursor-pointer border-ink bg-ink text-white"
      : disabled
        ? "cursor-not-allowed border-line bg-white text-slate-400"
        : "cursor-pointer border-line bg-white text-slate-700 hover:border-slate-400"
  }`;
}

/** Review create/edit form — loads an existing review if one exists, then saves or deletes via the API. */
export default function ReviewEditor() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();

  const returnTo = useMemo(() => {
    const fromState = safeReturnTo(location.state?.returnTo);
    return fromState || (slug ? `/cities/${slug}` : "/cities");
  }, [location.state, slug]);

  const cityLabel = useMemo(() => prettyCityFromSlug(slug), [slug]);

  const [mode, setMode] = useState("create");

  const [form, setForm] = useState(() => makeEmptyReviewForm());
  const [isLoading, setIsLoading] = useState(true);
  // Loading problems show above the form; save and delete problems show by the buttons,
  // where the person is looking when they press Post (the form is long).
  const [loadError, setLoadError] = useState("");
  // A moderator took down this person's last review of the city: no form, just a note.
  const [takenDown, setTakenDown] = useState(false);
  const [error, setError] = useState("");
  const commentBlocked = useBlockedWords(form.comment);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const pageTitle =
    authLoading || isLoading
      ? "Review"
      : `${mode === "edit" ? "Edit Review" : "Write Review"} — ${cityLabel}`;

  usePageTitle(pageTitle, { noindex: true });

  // Once the form is ready: whether this is a new review or an edit of one.
  const startedFor = !authLoading && !isLoading && !loadError && !takenDown && slug ? `${slug}:${mode}` : "";
  useEffect(() => {
    if (!startedFor) return;
    const [city, startedMode] = startedFor.split(":");
    track("review_started", { city, is_edit: startedMode === "edit" });
  }, [startedFor]);

  // Another city's review (or another account): show loading again. Adjusted during
  // render so the effect below only fetches. The route needs sign-in (RequireAuth).
  const reviewKey = `${user?.sub ?? ""}:${slug ?? ""}`;
  const [loadedKey, setLoadedKey] = useState(reviewKey);
  if (reviewKey !== loadedKey) {
    setLoadedKey(reviewKey);
    setIsLoading(true);
    setError("");
    setLoadError("");
    setTakenDown(false);
  }

  useEffect(() => {
    if (authLoading || !slug || !user) return;

    let alive = true;

    fetchMyReviewStatus(slug)
      .then(({ review, takenDown: wasTakenDown }) => {
        if (!alive) return;
        setTakenDown(wasTakenDown);

        if (!review) {
          setMode("create");
          setForm(makeEmptyReviewForm());
          return;
        }

        setMode("edit");
        setForm(normalizeReviewToForm(review));
      })
      .catch((e) => {
        console.error(e);
        if (!alive) return;
        setLoadError(errorText(e, "Failed to load your review."));
      })
      .finally(() => {
        if (!alive) return;
        setIsLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [user, slug, authLoading]);

  const setRating = useCallback((key, value) => {
    setForm((prev) => ({
      ...prev,
      ratings: {
        ...prev.ratings,
        [key]: clampRating10(value),
      },
    }));
  }, []);

  const setComment = useCallback((value) => {
    setForm((prev) => ({ ...prev, comment: value }));
  }, []);

  const setAnswer = useCallback((key, value) => {
    setForm((prev) => ({ ...prev, answers: { ...prev.answers, [key]: value } }));
  }, []);

  const setConnection = useCallback((patch) => {
    setForm((prev) => ({ ...prev, connection: { ...prev.connection, ...patch } }));
  }, []);

  const setLifeStage = useCallback((value) => {
    setForm((prev) => ({ ...prev, lifeStage: value }));
  }, []);

  const toggleTag = useCallback((key) => {
    setForm((prev) => {
      const has = prev.tags.includes(key);
      if (!has && prev.tags.length >= MAX_TAGS) return prev;
      return { ...prev, tags: has ? prev.tags.filter((t) => t !== key) : [...prev.tags, key] };
    });
  }, []);

  const onSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      if (!slug) return;

      setIsSaving(true);
      setError("");

      try {
        const payload = {
          ratings: {
            ...form.ratings,
            overall: derivedOverall(form.ratings),
          },
          comment: form.comment?.trim() ? form.comment.trim() : null,
          ...answersFromForm(form),
        };

        const res = await upsertMyReview(slug, payload);
        const created = !!res?.data?.created;
        track("review_submitted", { city: slug, is_edit: !created });

        navigate(returnTo, {
          replace: true,
          state: { reviewSaved: true, created, citySlug: slug },
        });
      } catch (err) {
        setError(errorText(err, "Failed to save review."));
        // A refused word: take the person to the box it's in.
        const fields = err?.response?.data?.error?.details?.fields;
        if (err?.response?.data?.error?.code === "TEXT_NOT_ALLOWED" && fields?.length) focusField(fields[0]);
      } finally {
        setIsSaving(false);
      }
    },
    [slug, form, navigate, returnTo],
  );

  const onDelete = useCallback(() => {
    if (!slug || mode !== "edit") return;
    setConfirmDeleteOpen(true);
  }, [slug, mode]);

  const executeDelete = useCallback(async () => {
    if (!slug) return;
    setIsDeleting(true);
    setError("");
    try {
      await deleteMyReview(slug);
      navigate(returnTo, {
        replace: true,
        state: { reviewDeleted: true, citySlug: slug },
      });
    } catch (err) {
      setError(
        errorText(err, "Failed to delete review."),
      );
    } finally {
      setIsDeleting(false);
    }
  }, [slug, navigate, returnTo]);

  if (authLoading || isLoading) {
    return <Loading variant="page" />;
  }

  const overallScore = derivedOverall(form.ratings);
  const isBusy = isSaving || isDeleting;

  return (
    <div className="animate-in fade-in duration-300">
      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="Delete your review?"
        description="This cannot be undone."
        confirmLabel="Delete"
        onConfirm={executeDelete}
      />

      <div className="grid gap-10 pt-2 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-16">
        {/* The city, so you know what you're reviewing */}
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="aspect-[4/3] overflow-hidden rounded-3xl bg-sky-wash">
            <CityImage slug={slug} name={cityLabel} eager />
          </div>
          <p className="eyebrow mt-6">{mode === "edit" ? "Editing your review" : "Your review"}</p>
          <h1 className="mt-1 text-3xl font-semibold text-ink sm:text-4xl">{cityLabel}</h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-500">
            Reviews appear on the city page without your name or photo. One review per city; saving again
            replaces it.
          </p>
        </aside>

        {takenDown ? (
          <div className="min-w-0 max-w-xl" role="status">
            <h2 className="text-2xl font-semibold text-ink">Your review of {cityLabel} was taken down</h2>
            <p className="mt-3 leading-relaxed text-slate-600">
              A moderator removed your last review of this city, so you can&apos;t post a new one here for now. If you
              think that&apos;s a mistake, send us feedback from the link at the bottom of the page.
            </p>
            <Button type="button" variant="secondary" className="mt-6" onClick={() => navigate(returnTo)}>
              Go back
            </Button>
          </div>
        ) : (
        <form onSubmit={onSubmit} className="min-w-0">
          {loadError ? (
            <div className="mb-6">
              <ErrorMessage message={loadError} />
            </div>
          ) : null}

          <fieldset>
            <legend className="text-2xl font-semibold text-ink">How was it?</legend>
            <p className="mt-1 text-slate-500">1 is poor, 10 is excellent.</p>
            <div className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {RATING_KEYS.map((key) => (
                <RatingSlider
                  key={key}
                  label={RATING_LABELS[key] ?? key}
                  description={RATING_DESCRIPTIONS[key]}
                  value={Number(form.ratings[key]) || 6}
                  onChange={(newValue) => setRating(key, newValue)}
                  min={1}
                  max={10}
                  minLabel="Poor"
                  maxLabel="Excellent"
                />
              ))}
            </div>
            <p className="mt-8 text-sm text-slate-500">
              Overall <span className="ml-1 text-lg font-semibold tabular-nums text-ink">{overallScore}</span>
              <span className="text-slate-500">/10</span>
              <span className="ml-2 text-slate-500">· the average of the four</span>
            </p>
          </fieldset>

          <fieldset className="mt-12">
            <legend className="text-2xl font-semibold text-ink">How do you know it?</legend>
            <p className="mt-1 text-slate-500">Optional. Shown next to your review so readers know where you're coming from.</p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {CONNECTION_OPTIONS.map((opt) => {
                const selected = form.connection.kind === opt.kind;
                return (
                  <label key={opt.kind} className={chipClass(selected)}>
                    <input
                      type="radio"
                      name="connection"
                      value={opt.kind}
                      checked={selected}
                      onChange={() => setConnection({ kind: opt.kind })}
                      onClick={() => selected && setConnection({ kind: "", years: "" })}
                      className="sr-only"
                    />
                    {opt.label}
                  </label>
                );
              })}
              {(form.connection.kind === "live" || form.connection.kind === "lived") && (
                <label className="flex w-full items-center gap-2 pt-1 text-sm text-slate-600 sm:ml-1 sm:inline-flex sm:w-auto sm:pt-0">
                  For
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={80}
                    value={form.connection.years}
                    onChange={(e) => setConnection({ years: e.target.value })}
                    className="w-16 rounded-xl border border-line bg-white px-2 py-1.5 text-center tabular-nums text-ink outline-none focus:border-[hsl(var(--ring))] focus:ring-4 focus:ring-sky-wash"
                    aria-label="Years"
                  />
                  years
                </label>
              )}
            </div>
            <div role="radiogroup" aria-labelledby="life-stage-label">
              <p id="life-stage-label" className="mt-6 text-sm font-medium text-ink">Your stage of life</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {LIFE_STAGE_OPTIONS.map((opt) => {
                  const selected = form.lifeStage === opt.key;
                  return (
                    <label key={opt.key} className={chipClass(selected)}>
                      <input
                        type="radio"
                        name="lifeStage"
                        value={opt.key}
                        checked={selected}
                        onChange={() => setLifeStage(opt.key)}
                        onClick={() => selected && setLifeStage("")}
                        className="sr-only"
                      />
                      {opt.label}
                    </label>
                  );
                })}
              </div>
            </div>
          </fieldset>

          <fieldset className="mt-12">
            <legend className="text-2xl font-semibold text-ink">What's true of it?</legend>
            <p className="mt-1 text-slate-500">
              Optional. Pick up to {MAX_TAGS}. When a few people agree, it shows on the city page.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {REVIEW_TAGS.map((tag) => {
                const selected = form.tags.includes(tag.key);
                const disabled = !selected && form.tags.length >= MAX_TAGS;
                return (
                  <label key={tag.key} className={chipClass(selected, disabled)}>
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={disabled}
                      onChange={() => toggleTag(tag.key)}
                      className="sr-only"
                    />
                    {tag.label}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="mt-12">
            <legend className="text-2xl font-semibold text-ink">A few questions</legend>
            <p className="mt-1 text-slate-500">Optional. Answer any that you have something for. The best answers show near the top of the city page.</p>
            <div className="mt-6 space-y-6">
              {REVIEW_QUESTIONS.map((q) => (
                <AnswerField key={q.key} question={q} value={form.answers[q.key]} onChange={setAnswer} />
              ))}
            </div>
          </fieldset>

          <div className="mt-12">
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor="review-comment" className="text-2xl font-semibold text-ink">
                Anything to add?
              </label>
              <span className="text-xs tabular-nums text-slate-500">
                {form.comment.length}&thinsp;/&thinsp;{COMMENT_MAX}
              </span>
            </div>
            <p className="mt-1 text-slate-500">Optional. What would you tell a friend thinking of moving there?</p>
            <textarea
              id="review-comment"
              className={cn(TEXT_FIELD, "mt-4", commentBlocked && BLOCKED_FIELD)}
              aria-invalid={commentBlocked || undefined}
              aria-describedby="review-comment-note"
              value={form.comment}
              onChange={(e) => setComment(e.target.value)}
              rows={5}
              placeholder="The farmers market on Saturdays is the best thing about living here…"
              maxLength={COMMENT_MAX}
            />
            <BlockedWordNote id="review-comment-note" show={commentBlocked} />
          </div>

          {error ? <ErrorMessage message={error} className="mt-10" /> : null}

          <div className={cn("flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center", error ? "mt-4" : "mt-10")}>
            {mode === "edit" ? (
              <Button type="button" variant="ghost" onClick={onDelete} disabled={isBusy} className="text-rose-600 hover:bg-rose-50 hover:text-rose-700">
                <Trash2 />
                {isDeleting ? "Deleting…" : "Delete review"}
              </Button>
            ) : null}
            <div className="flex gap-2 sm:ml-auto">
              <Button type="button" variant="ghost" onClick={() => navigate(returnTo)} disabled={isBusy}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="lg" disabled={isBusy}>
                {isSaving ? "Saving…" : mode === "edit" ? "Save changes" : "Post review"}
              </Button>
            </div>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}
