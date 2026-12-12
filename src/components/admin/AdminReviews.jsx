import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { adminApi, errorText, timeAgo } from "@/lib/admin";
import { REPORT_REASONS } from "@/lib/reactions";
import { fetchAllCities } from "@/lib/cities";
import { fmtDateTime } from "@/lib/datetime";
import { ConfirmDialog } from "@/components/ui/Dialog.jsx";
import { Loading } from "@/components/ui/Loading.jsx";
import { Notice, Panel, RowButton } from "./AdminParts";
import { selectClass } from "./adminStyles";
import { answeredQuestions, reviewerLabel, tagLabel } from "@/lib/reviewPrompts";

function ReviewRow({ review, actions }) {
  const overall = review.ratings?.overall;
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <Link to={`/cities/${review.cityId}`} className="font-medium text-ink hover:underline">
              {review.cityName}
            </Link>
            {overall != null && <span className="tabular-nums text-slate-500">{overall}/10</span>}
            <span className="text-slate-500" title={fmtDateTime(review.createdAt)}>
              {timeAgo(review.createdAt)}
              {review.isEdited ? " · edited" : ""}
            </span>
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {review.author ? (
              <>
                {review.author.name || "No name"}
                {review.author.email ? ` · ${review.author.email}` : ""}
                {review.author.suspended ? " · suspended" : ""}
              </>
            ) : (
              <span title={review.userId}>Seeded or deleted account</span>
            )}
            {review.hiddenAt ? ` · hidden ${timeAgo(review.hiddenAt)}` : ""}
          </div>
        </div>
        <div className="flex shrink-0 gap-2">{actions}</div>
      </div>
      {reviewerLabel(review) && <p className="mt-1 text-xs text-slate-500">{reviewerLabel(review)}</p>}
      {review.tags?.length ? (
        <p className="mt-1 text-xs text-slate-500">Tags: {review.tags.map((t) => tagLabel(t) ?? t).join(", ")}</p>
      ) : null}
      {review.comment ? (
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{review.comment}</p>
      ) : answeredQuestions(review).length === 0 ? (
        <p className="mt-2 text-sm italic text-slate-500">Ratings only, no comment.</p>
      ) : null}
      {answeredQuestions(review).map((a) => (
        <p key={a.key} className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
          <span className="font-medium text-slate-500">{a.label}: </span>
          {a.text}
        </p>
      ))}
    </li>
  );
}

const REASON_LABELS = Object.fromEntries(REPORT_REASONS.map((r) => [r.key, r.label]));

/** "2 reports: Spam or an ad (2), Hateful or harassing (1)" */
function reportSummary(report) {
  const reasons = Object.entries(report.reasons ?? {})
    .sort((a, b) => b[1] - a[1])
    .map(([key, n]) => `${REASON_LABELS[key] ?? key}${n > 1 ? ` (${n})` : ""}`)
    .join(", ");
  return `${report.count} ${report.count === 1 ? "report" : "reports"}: ${reasons}`;
}

export default function AdminReviews() {
  const [cities, setCities] = useState([]);
  const [q, setQ] = useState("");
  const [cityId, setCityId] = useState("");
  const [data, setData] = useState({ reviews: [], hidden: [] });
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState({ kind: "ok", text: "" });
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    fetchAllCities()
      .then((list) => setCities([...list].sort((a, b) => String(a.name).localeCompare(String(b.name)))))
      .catch(() => {});
  }, []);

  // State changes only once the request settles; callers that show a spinner set `loading` first.
  const load = useCallback(
    (params) =>
      adminApi
        .reviews(params)
        .then(setData, (err) => setNotice({ kind: "error", text: errorText(err, "Couldn't load reviews.") }))
        .finally(() => setLoading(false)),
    [],
  );

  // Reports don't depend on the search, and listing them reads every report, so they
  // load when the page opens and after an action, not on each search.
  const loadReports = useCallback(
    () =>
      adminApi
        .reports()
        .then(setReports, (err) => setNotice({ kind: "error", text: errorText(err, "Couldn't load reports.") })),
    [],
  );

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  // A new city starts a fresh search (the select's handler clears the box and shows the spinner).
  useEffect(() => {
    load({ cityId, q: "" });
  }, [cityId, load]);

  async function act(id, fn, done) {
    setBusy(id);
    setNotice({ kind: "ok", text: "" });
    try {
      await fn();
      setNotice({ kind: "ok", text: done });
      await Promise.all([load({ cityId, q }), loadReports()]);
    } catch (err) {
      setNotice({ kind: "error", text: errorText(err) });
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-6">
      <form
        className="flex flex-wrap gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setLoading(true);
          load({ cityId, q });
        }}
      >
        <label className="relative min-w-[16rem] flex-1">
          <span className="sr-only">Search reviews</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search reviews, cities or authors"
            className={`${selectClass} w-full pl-10`}
          />
        </label>
        <label>
          <span className="sr-only">City</span>
          <select value={cityId} onChange={(e) => {
              setCityId(e.target.value);
              setQ("");
              setLoading(true);
            }} className={selectClass}>
            <option value="">All cities</option>
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="h-10 rounded-full bg-ink px-5 text-sm font-medium text-white">
          Search
        </button>
      </form>

      <Notice kind={notice.kind}>{notice.text}</Notice>

      {reports.length > 0 && (
        <Panel
          title="Reported"
          note="Readers flagged these. Hide or delete clears the reports; Dismiss keeps the review."
        >
          <ul className="divide-y divide-line/70">
            {reports.map((rep) => {
              const id = rep.reviewId;
              const dismiss = (
                <RowButton
                  disabled={busy === id}
                  onClick={() => act(id, () => adminApi.dismissReports(id), "Reports dismissed.")}
                >
                  Dismiss
                </RowButton>
              );
              return (
                <li key={id} className="py-4">
                  <p className="text-sm font-medium text-rose-700">{reportSummary(rep)}</p>
                  {rep.notes?.map((n, i) => (
                    <p key={i} className="mt-1 text-xs text-slate-500">
                      “{n}”
                    </p>
                  ))}
                  {rep.review ? (
                    <ul>
                      <ReviewRow
                        review={rep.review}
                        actions={
                          <>
                            {!rep.hidden && (
                              <RowButton
                                disabled={busy === id}
                                onClick={() => act(id, () => adminApi.hideReview(id), "Review hidden. The city's scores are updated.")}
                              >
                                Hide
                              </RowButton>
                            )}
                            {dismiss}
                            <RowButton tone="danger" disabled={busy === id} onClick={() => setConfirm({ review: rep.review })}>
                              Delete
                            </RowButton>
                          </>
                        }
                      />
                    </ul>
                  ) : (
                    <div className="mt-2 flex items-center justify-between gap-3 text-sm text-slate-500">
                      <span>{rep.cityName}: the author has since deleted this review.</span>
                      {dismiss}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      <Panel
        title={cityId || q ? "Matching reviews" : "Newest reviews"}
        note="Hiding takes a review off the site and out of the scores, and keeps a copy you can restore."
      >
        {loading ? (
          <Loading />
        ) : data.reviews.length ? (
          <ul className="divide-y divide-line/70">
            {data.reviews.map((r) => (
              <ReviewRow
                key={r.id}
                review={r}
                actions={
                  <>
                    <RowButton
                      disabled={busy === r.id}
                      onClick={() => act(r.id, () => adminApi.hideReview(r.id), "Review hidden. The city's scores are updated.")}
                    >
                      Hide
                    </RowButton>
                    <RowButton tone="danger" disabled={busy === r.id} onClick={() => setConfirm({ review: r })}>
                      Delete
                    </RowButton>
                  </>
                }
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">No reviews match.</p>
        )}
      </Panel>

      <Panel title="Hidden reviews" note="Off the site. Restore puts one back as it was.">
        {data.hidden.length ? (
          <ul className="divide-y divide-line/70">
            {data.hidden.map((r) => (
              <ReviewRow
                key={r.id}
                review={r}
                actions={
                  <>
                    <RowButton
                      disabled={busy === r.id}
                      onClick={() => act(r.id, () => adminApi.unhideReview(r.id), "Review restored.")}
                    >
                      Restore
                    </RowButton>
                    <RowButton tone="danger" disabled={busy === r.id} onClick={() => setConfirm({ review: r })}>
                      Delete
                    </RowButton>
                  </>
                }
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">None.</p>
        )}
      </Panel>

      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(open) => !open && setConfirm(null)}
        title="Delete this review for good?"
        description={`It comes off ${confirm?.review?.cityName ?? "the city"} and out of its scores, and can't be restored.`}
        confirmLabel="Delete"
        onConfirm={() => {
          const r = confirm.review;
          setConfirm(null);
          act(r.id, () => adminApi.deleteReview(r.id), "Review deleted.");
        }}
      />
    </div>
  );
}
