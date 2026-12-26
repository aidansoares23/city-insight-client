import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/Button.jsx";

import { fmtDateTime, fmtDate } from "@/lib/datetime";

import { Pencil, MapPin, Trash2 } from "lucide-react";
import ReactionBar from "@/components/reviews/ReactionBar";
import ReportButton from "@/components/reviews/ReportButton";
import { reportReview } from "@/lib/reactions";
import CityImage from "@/components/city/CityImage";
import {
  RATING_KEYS,
  RATING_LABELS,
  clampRating10,
  avgFromCategories,
  scoreColor,
} from "@/lib/ratings";
import { cn } from "@/utils/utils";
import { initialsFromName } from "@/lib/format";
import { answeredQuestions, reviewerLabel, tagLabel } from "@/lib/reviewPrompts";

/**
 * The writer's answers to the optional questions, question above answer. `skipKey` leaves
 * out the one the page already quotes (the "From locals" strip), so it isn't shown twice.
 */
function AnswerList({ review, skipKey = null }) {
  const answers = answeredQuestions(review).filter((a) => a.key !== skipKey);
  if (!answers.length) return null;
  return (
    <dl className="space-y-3">
      {answers.map((a) => (
        <div key={a.key}>
          <dt className="text-xs font-medium text-slate-500">{a.label}</dt>
          <dd className="mt-0.5 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-700">{a.text}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The tags the writer ticked, as small quiet chips. */
function TagList({ tags }) {
  const labels = (tags ?? []).map(tagLabel).filter(Boolean);
  if (!labels.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
      {labels.map((label) => (
        <li key={label} className="rounded-full bg-canvas px-2.5 py-1 text-xs text-slate-600">
          {label}
        </li>
      ))}
    </ul>
  );
}

function TimestampLine({
  createdAtIso,
  updatedAtIso,
  isEdited = false,
  showTime = false,
}) {
  const createdLabel = createdAtIso
    ? showTime
      ? fmtDateTime(createdAtIso)
      : fmtDate(createdAtIso)
    : null;
  const updatedLabel =
    isEdited && updatedAtIso
      ? showTime
        ? fmtDateTime(updatedAtIso)
        : fmtDate(updatedAtIso)
      : null;

  if (!createdLabel && !updatedLabel) return null;

  return (
    <span className="text-xs text-slate-500">
      {createdLabel ? <span>{createdLabel}</span> : null}
      {updatedLabel ? (
        <span className="ml-1.5">· edited {updatedLabel}</span>
      ) : null}
    </span>
  );
}

function CommentBlock({ text, clampChars = 200, hasAnswers = false }) {
  const trimmed = (text || "").trim();
  const [open, setOpen] = useState(false);

  if (!trimmed)
    return hasAnswers ? null : <p className="text-sm italic text-slate-500">No written comment.</p>;

  const isLong = trimmed.length > clampChars;
  const shown =
    !isLong || open ? trimmed : `${trimmed.slice(0, clampChars).trim()}…`;

  return (
    <div className="space-y-1.5">
      <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-700">
        {shown}
      </p>
      {isLong && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="text-xs font-semibold text-slate-500 underline decoration-slate-300 underline-offset-4 hover:text-slate-900"
        >
          {open ? "Show less" : "Read more"}
        </button>
      )}
    </div>
  );
}

/** The four category scores as one quiet line, each with a small tone dot. */
function CategoryLine({ ratings }) {
  const items = RATING_KEYS.map((key) => {
    const rating = clampRating10(ratings?.[key]);
    return { key, label: RATING_LABELS[key] ?? key, rating, dot: scoreColor(rating ?? null).bar };
  }).filter((item) => item.rating != null);

  if (!items.length) return null;

  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
      {items.map(({ key, label, rating, dot }) => (
        <li key={key} className="inline-flex items-center gap-1.5">
          <span className={cn("h-1.5 w-1.5 rounded-full", dot)} aria-hidden="true" />
          {label} <span className="font-semibold tabular-nums text-ink">{rating}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Full review card: header (author + score), comment, answers, category scores,
 * and footer (reactions + actions). Tags are left to the city page's summary chips.
 */
export default function ReviewCard({
  review,
  variant = "public",
  title,
  showCity = false,
  cityLabel = null,
  editTo = null,
  editState = undefined,
  onDelete = null,
  reactions = null,
  myReaction = null,
  currentUserId = null,
  isOwnReview = false,
  onReactionChange = null,
  reactionsDisabled = false,
  reportable = false,
  quotedAnswerKey = null,
}) {
  const displayTitle = title || (variant === "account" ? "You" : "Anonymous");
  const citySlug = review?.cityId ?? null;
  const cityText = cityLabel || citySlug;
  const createdAtIso = review?.createdAt ?? null;
  const updatedAtIso = review?.updatedAt ?? null;
  const isEdited = review?.isEdited ?? false;

  const derivedAvg = useMemo(
    () => avgFromCategories(review?.ratings),
    [review?.ratings],
  );
  const explicitOverall = clampRating10(review?.ratings?.overall);
  const headlineScore =
    explicitOverall ??
    (derivedAvg == null ? null : Math.round(derivedAvg * 10) / 10);
  const roundedScore = headlineScore == null ? null : Math.round(headlineScore);

  const canDelete = variant !== "public" && typeof onDelete === "function";

  // Avatar: initials for named users, icon for anonymous/account-city variant
  const initials =
    variant === "account" ? null : initialsFromName(displayTitle);
  const isAnon = displayTitle === "Anonymous";
  // "Lives here · 2 years": an anonymous writer is known by this, not by a placeholder name.
  const byline = reviewerLabel(review);
  const bylineAsName = isAnon && !showCity && Boolean(byline);

  // Your own reviews on the account page: a city picture, no box, quiet actions.
  if (variant === "account") {
    return (
      <article className="flex gap-4 py-6 sm:gap-6">
        {citySlug ? (
          <Link
            to={`/cities/${citySlug}`}
            className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-sky-wash sm:h-24 sm:w-32"
            tabIndex={-1}
            aria-hidden="true"
          >
            <CityImage slug={citySlug} name="" />
          </Link>
        ) : null}
        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {citySlug ? (
                <Link
                  to={`/cities/${citySlug}`}
                  className="block truncate font-semibold text-ink underline-offset-4 decoration-sky-soft decoration-2 hover:underline"
                >
                  {cityText}
                </Link>
              ) : (
                <span className="block font-semibold text-ink">{displayTitle}</span>
              )}
              <TimestampLine createdAtIso={createdAtIso} updatedAtIso={updatedAtIso} isEdited={isEdited} />
            </div>
            {roundedScore != null && (
              <span className="shrink-0 text-sm text-slate-500">
                <span className="text-lg font-semibold tabular-nums text-ink">{roundedScore}</span>/10
              </span>
            )}
          </div>
          {review?.comment?.trim() ? <CommentBlock text={review.comment} clampChars={280} /> : null}
          <AnswerList review={review} skipKey={quotedAnswerKey} />
          <TagList tags={review?.tags} />
          <CategoryLine ratings={review?.ratings} />
          {(editTo || canDelete) && (
            <div className="flex items-center gap-1 pt-1 -ml-2.5">
              {editTo && (
                <Link
                  to={editTo}
                  state={editState}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm text-slate-600 transition-colors hover:bg-canvas hover:text-ink"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Link>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={onDelete}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              )}
            </div>
          )}
        </div>
      </article>
    );
  }

  return (
    <article className="rounded-2xl border border-line bg-white">
      <div className="space-y-3 px-5 py-5 sm:px-6">
        {/* ── Header: avatar + author/city + timestamp + overall score ── */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {/* Avatar */}
            {variant === "account" && cityText && citySlug ? (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 border border-slate-200">
                <MapPin className="h-4 w-4 text-slate-500" />
              </span>
            ) : isAnon ? null : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-[13px] font-semibold text-white select-none">
                {initials}
              </span>
            )}

            {/* Name / city link + timestamp */}
            <div className="min-w-0">
              {variant === "account" && cityText && citySlug ? (
                <Link
                  to={`/cities/${citySlug}`}
                  className="block truncate text-sm font-semibold text-slate-900 hover:underline"
                >
                  {cityText}
                </Link>
              ) : variant !== "account" && showCity && cityText && citySlug ? (
                <>
                  <span className="block truncate text-sm font-semibold text-slate-900">
                    {displayTitle}
                  </span>
                  <Link
                    to={`/cities/${citySlug}`}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 hover:underline"
                  >
                    <MapPin className="h-4 w-4" />
                    {cityText}
                  </Link>
                </>
              ) : (
                <span className="block truncate text-sm font-semibold text-slate-900">
                  {bylineAsName ? byline : displayTitle}
                </span>
              )}
              {byline && !bylineAsName && (
                <span className="block text-xs font-medium text-sky-deep">{byline}</span>
              )}
              <TimestampLine
                createdAtIso={createdAtIso}
                updatedAtIso={updatedAtIso}
                isEdited={isEdited}
              />
            </div>
          </div>

          {/* Overall score */}
          {roundedScore != null && (
            <div className="shrink-0 text-right">
              <span className="text-lg font-semibold tabular-nums leading-none text-ink">{roundedScore}</span>
              <span className="text-xs text-slate-500">/10</span>
            </div>
          )}
        </div>

        {/* ── Comment, then the category scores ── */}
        <CommentBlock text={review?.comment} clampChars={280} hasAnswers={answeredQuestions(review).length > 0} />
        <AnswerList review={review} skipKey={quotedAnswerKey} />
        <CategoryLine ratings={review?.ratings} />

        {/* ── Footer: reactions + actions ── */}
        {(reactions !== null || editTo || canDelete) && (
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-line/70 pt-3">
            <div className="min-w-0">
              {variant !== "account" && reactions !== null && (
                <ReactionBar
                  reviewId={review?.id}
                  citySlug={review?.cityId}
                  reactions={reactions}
                  myReaction={myReaction}
                  currentUserId={currentUserId}
                  isOwnReview={isOwnReview}
                  onReactionChange={onReactionChange}
                  disabled={reactionsDisabled}
                />
              )}
            </div>

            {reportable && !isOwnReview && !editTo && !canDelete && (
              <ReportButton
                send={(report) => reportReview(review?.cityId, review?.id, report)}
                currentUserId={currentUserId}
              />
            )}

            {(editTo || canDelete) && (
              <div className="flex shrink-0 items-center gap-2">
                {editTo && (
                  <Button asChild variant="secondary" size="sm">
                    <Link
                      to={editTo}
                      state={editState}
                      className="inline-flex items-center gap-1.5"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Link>
                  </Button>
                )}
                {canDelete && (
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={onDelete}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
