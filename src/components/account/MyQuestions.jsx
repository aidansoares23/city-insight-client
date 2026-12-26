import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useApiResource } from "@/hooks/useApiResource";
import { usePersonal } from "@/auth/personal";
import { fetchMyQuestions } from "@/lib/me";
import { prettyCityFromSlug } from "@/lib/cities";
import { connectionLabel } from "@/lib/reviewPrompts";
import { Loading } from "@/components/ui/Loading.jsx";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";

const cityLink = "font-medium text-sky-deep underline-offset-4 hover:underline";

/**
 * Questions you've asked (with their answers) and answers you've written. Opening it
 * clears the "new answers" marker; the count stays on screen for this visit.
 */
export default function MyQuestions() {
  const { unreadAnswers, markAnswersSeen } = usePersonal();
  const [newCount] = useState(unreadAnswers);
  const { data, loading, error } = useApiResource(fetchMyQuestions, [], { initial: { asked: [], answered: [] } });

  useEffect(() => {
    if (!loading && !error) markAnswersSeen();
  }, [loading, error, markAnswersSeen]);

  if (loading) return <Loading />;
  if (error) return <ErrorMessage message="Couldn't load your questions." />;

  const { asked, answered } = data;
  if (!asked.length && !answered.length) {
    return (
      <p className="max-w-2xl text-slate-600">
        Ask locals something from the bottom of any city page, or answer questions about{" "}
        <Link to="/your-city" className={cityLink}>
          your city
        </Link>
        . Both show up here.
      </p>
    );
  }

  return (
    <div className="max-w-3xl space-y-10">
      {newCount > 0 && (
        <p className="rounded-2xl bg-sky-wash/60 px-5 py-3 text-sm text-slate-700">
          {newCount} new {newCount === 1 ? "answer" : "answers"} since you last looked.
        </p>
      )}

      {asked.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-slate-500">You asked</h3>
          <ul className="mt-3 space-y-4">
            {asked.map((q) => (
              <li key={q.id} className="rounded-2xl bg-canvas px-5 py-5">
                <p className="whitespace-pre-wrap break-words text-[17px] font-medium leading-snug text-ink">{q.text}</p>
                <p className="mt-1 text-xs text-slate-500">
                  <Link to={`/cities/${q.cityId}#ask-a-local`} className={cityLink}>
                    {prettyCityFromSlug(q.cityId)}
                  </Link>
                  {q.answers.length ? ` · ${q.answers.length} ${q.answers.length === 1 ? "answer" : "answers"}` : " · Waiting for a local"}
                </p>
                {q.answers.length > 0 && (
                  <ul className="mt-4 space-y-4 border-l-2 border-sky-soft pl-4">
                    {q.answers.map((a) => (
                      <li key={a.id}>
                        <p className="whitespace-pre-wrap break-words leading-relaxed text-slate-700">{a.text}</p>
                        {connectionLabel(a.connection) && (
                          <p className="mt-1 text-xs font-medium text-sky-deep">{connectionLabel(a.connection)}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {answered.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-slate-500">You answered</h3>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {answered.map((a) => (
              <li key={`${a.cityId}:${a.questionId}`} className="py-4">
                <p className="whitespace-pre-wrap break-words font-medium text-ink">{a.question}</p>
                <p className="mt-1 whitespace-pre-wrap break-words text-slate-600">{a.answer}</p>
                <p className="mt-1 text-xs text-slate-500">
                  <Link to={`/cities/${a.cityId}#ask-a-local`} className={cityLink}>
                    {prettyCityFromSlug(a.cityId)}
                  </Link>
                  {a.otherAnswers > 0 ? ` · ${a.otherAnswers} other ${a.otherAnswers === 1 ? "answer" : "answers"}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
