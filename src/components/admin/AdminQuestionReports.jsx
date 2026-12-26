import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { adminApi, errorText, reportSummary, timeAgo } from "@/lib/admin";
import { fmtDateTime } from "@/lib/datetime";
import { ConfirmDialog } from "@/components/ui/Dialog.jsx";
import { Notice, Panel, RowButton } from "./AdminParts";

const targetOf = (rep) => ({ cityId: rep.cityId, questionId: rep.questionId, answerId: rep.answerId ?? null });
const keyOf = (rep) => `${rep.cityId}/${rep.questionId}/${rep.answerId ?? ""}`;

/**
 * Reported "Ask a local" questions and answers. Remove takes the post off the site for
 * good (a question takes its answers with it); Dismiss keeps it. Hidden when there are none.
 */
export default function AdminQuestionReports() {
  const [reports, setReports] = useState([]);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState({ kind: "ok", text: "" });
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(
    () =>
      adminApi
        .questionReports()
        .then(setReports, (err) => setNotice({ kind: "error", text: errorText(err, "Couldn't load reported questions.") })),
    [],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function act(rep, fn, done) {
    setBusy(keyOf(rep));
    setNotice({ kind: "ok", text: "" });
    try {
      await fn(targetOf(rep));
      setNotice({ kind: "ok", text: done });
      await load();
    } catch (err) {
      setNotice({ kind: "error", text: errorText(err) });
    } finally {
      setBusy("");
    }
  }

  if (!reports.length && !notice.text) return null;

  return (
    <Panel
      title="Reported questions and answers"
      note="From Ask a local. Remove deletes the post for good (a question takes its answers with it); Dismiss keeps it."
    >
      <Notice kind={notice.kind}>{notice.text}</Notice>
      <ul className="divide-y divide-line/70">
        {reports.map((rep) => {
          const isBusy = busy === keyOf(rep);
          const kind = rep.answerId ? "answer" : "question";
          return (
            <li key={keyOf(rep)} className="py-4">
              <p className="text-sm font-medium text-rose-700">{reportSummary(rep)}</p>
              {rep.notes?.map((n, i) => (
                <p key={i} className="mt-1 break-words text-xs text-slate-500">
                  “{n}”
                </p>
              ))}
              <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 text-sm">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <Link to={`/cities/${rep.cityId}#ask-a-local`} className="font-medium text-ink hover:underline">
                      {rep.cityName}
                    </Link>
                    <span className="text-slate-500">{kind === "answer" ? "Answer" : "Question"}</span>
                    {rep.post && (
                      <span className="text-slate-500" title={fmtDateTime(rep.post.createdAt)}>
                        {timeAgo(rep.post.createdAt)}
                      </span>
                    )}
                  </div>
                  {rep.post && (
                    <div className="mt-0.5 text-xs text-slate-500">
                      {rep.post.author ? (
                        <>
                          {rep.post.author.name || "No name"}
                          {rep.post.author.email ? ` · ${rep.post.author.email}` : ""}
                          {rep.post.author.suspended ? " · suspended" : ""}
                        </>
                      ) : (
                        <span title={rep.post.userId}>Deleted account</span>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 gap-2">
                  <RowButton
                    disabled={isBusy}
                    onClick={() => act(rep, adminApi.dismissQuestionReports, "Reports dismissed.")}
                  >
                    Dismiss
                  </RowButton>
                  {rep.post && (
                    <RowButton tone="danger" disabled={isBusy} onClick={() => setConfirm(rep)}>
                      Remove
                    </RowButton>
                  )}
                </div>
              </div>
              {rep.question && <p className="mt-2 break-words text-xs text-slate-500">In reply to: {rep.question}</p>}
              {rep.post ? (
                <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-slate-700">{rep.post.text}</p>
              ) : (
                <p className="mt-2 text-sm text-slate-500">Already gone (deleted by its author or with its question).</p>
              )}
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={confirm?.answerId ? "Remove this answer?" : "Remove this question and its answers?"}
        description={`It comes off ${confirm?.cityName ?? "the city"} for good and can't be restored.`}
        confirmLabel="Remove"
        onConfirm={() => {
          const rep = confirm;
          setConfirm(null);
          act(rep, adminApi.removeQuestionPost, rep.answerId ? "Answer removed." : "Question removed.");
        }}
      />
    </Panel>
  );
}
