import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/auth/authContext";
import { loginState } from "@/lib/routing";
import { errorText } from "@/lib/errors";
import { connectionLabel } from "@/lib/reviewPrompts";
import { QUESTION_MAX, ANSWER_MAX, askQuestion, answerQuestion, mergeQuestion, parseYears, reportQuestionPost } from "@/lib/questions";
import ReportButton from "@/components/reviews/ReportButton";
import BlockedWordNote from "@/components/ui/BlockedWordNote";
import { BLOCKED_FIELD, useBlockedWords } from "@/hooks/useWordFilter";
import { cn } from "@/utils/utils";

const FIELD =
  "w-full resize-y rounded-2xl border border-line bg-white px-4 py-3 text-[15px] leading-relaxed text-ink outline-none transition placeholder:text-slate-500 focus:border-[hsl(var(--ring))] focus:ring-4 focus:ring-sky-wash";

const CONNECTIONS = [
  { kind: "live", label: "I live here" },
  { kind: "lived", label: "I used to" },
  { kind: "visited", label: "I've visited" },
];

const chip = (selected) =>
  cn(
    "cursor-pointer rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition",
    selected ? "border-ink bg-ink text-white" : "border-line bg-white text-slate-600 hover:border-slate-300",
  );

/** "4 days ago", "today": coarse on purpose. */
function ago(iso) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (!Number.isFinite(days) || days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.round(days / 30);
  return months <= 1 ? "a month ago" : `${months} months ago`;
}

function Counter({ value, max }) {
  return <span className={cn("text-xs tabular-nums", value > max ? "text-rose-700" : "text-slate-500")}>{max - value}</span>;
}

/** The inline answer form under a question. */
function AnswerForm({ slug, question, onSaved, onCancel }) {
  const [text, setText] = useState("");
  const [kind, setKind] = useState("live");
  const [years, setYears] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const id = `answer-${question.id}`;
  const blocked = useBlockedWords(text);
  const y = kind === "visited" ? null : parseYears(years);
  const badYears = Number.isNaN(y);

  async function submit(e) {
    e.preventDefault();
    if (badYears) return;
    setSaving(true);
    setError(null);
    try {
      onSaved(await answerQuestion(slug, question.id, { text, connection: { kind, years: y } }));
    } catch (err) {
      setError(errorText(err, "Couldn't save your answer."));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-3">
      <label htmlFor={id} className="sr-only">Your answer</label>
      <textarea
        id={id}
        className={cn(FIELD, blocked && BLOCKED_FIELD)}
        aria-invalid={blocked || undefined}
        aria-describedby={`${id}-note`}
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="What would you tell a friend?"
      />
      <BlockedWordNote id={`${id}-note`} show={blocked} />
      <div className="flex flex-wrap items-center gap-2">
        {CONNECTIONS.map((c) => (
          <button key={c.kind} type="button" className={chip(kind === c.kind)} aria-pressed={kind === c.kind} onClick={() => setKind(c.kind)}>
            {c.label}
          </button>
        ))}
        {kind !== "visited" && (
          <label className="flex items-center gap-2 text-[13px] text-slate-600">
            for
            <input
              type="number"
              min={0}
              max={99}
              inputMode="numeric"
              className="h-8 w-16 rounded-full border border-line px-3 text-[13px] tabular-nums outline-none focus:border-[hsl(var(--ring))]"
              value={years}
              onChange={(e) => setYears(e.target.value)}
              aria-label="Years"
              aria-invalid={badYears || undefined}
            />
            years
          </label>
        )}
      </div>
      {badYears && <p className="text-sm text-rose-700">Years should be a whole number from 0 to 99.</p>}
      {error && <p className="text-sm text-rose-700">{error}</p>}
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={saving || !text.trim() || text.trim().length > ANSWER_MAX || blocked || badYears}>
          {saving ? "Saving…" : "Post answer"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Counter value={text.trim().length} max={ANSWER_MAX} />
      </div>
    </form>
  );
}

function QuestionItem({ slug, question, canAnswer, onChange }) {
  const [answering, setAnswering] = useState(false);
  const location = useLocation();
  const { user } = useAuth();
  const answers = question.answers ?? [];

  return (
    <li className="rounded-2xl bg-canvas px-5 py-5">
      <p className="whitespace-pre-wrap break-words text-[17px] font-medium leading-snug text-ink">{question.text}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
        <span>
          Asked {ago(question.createdAt)}
          {answers.length ? ` · ${answers.length} ${answers.length === 1 ? "answer" : "answers"}` : " · No answers yet"}
        </span>
        <ReportButton
          what="question"
          send={(report) => reportQuestionPost(slug, { questionId: question.id }, report)}
          currentUserId={user?.sub ?? null}
          returnHash="#ask-a-local"
        />
      </div>

      {answers.length > 0 && (
        <ul className="mt-4 space-y-4 border-l-2 border-sky-soft pl-4">
          {answers.map((a) => (
            <li key={a.id}>
              <p className="whitespace-pre-wrap break-words leading-relaxed text-slate-700">{a.text}</p>
              <div className="mt-1 flex flex-wrap items-center gap-x-2">
                {connectionLabel(a.connection) && (
                  <p className="text-xs font-medium text-sky-deep">{connectionLabel(a.connection)}</p>
                )}
                <ReportButton
                  what="answer"
                  send={(report) => reportQuestionPost(slug, { questionId: question.id, answerId: a.id }, report)}
                  currentUserId={user?.sub ?? null}
                  returnHash="#ask-a-local"
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {canAnswer &&
        (answering ? (
          <AnswerForm
            slug={slug}
            question={question}
            onCancel={() => setAnswering(false)}
            onSaved={(q) => {
              setAnswering(false);
              onChange(q);
            }}
          />
        ) : user ? (
          <button type="button" onClick={() => setAnswering(true)} className="mt-4 text-sm font-medium text-sky-deep underline-offset-4 hover:underline">
            Answer
          </button>
        ) : (
          <Link to="/login" state={loginState(location)} className="mt-4 inline-block text-sm font-medium text-sky-deep underline-offset-4 hover:underline">
            Sign in to answer
          </Link>
        ))}
    </li>
  );
}

/** The ask box: a sentence and a button. */
function AskForm({ slug, cityName, onAsked }) {
  const location = useLocation();
  // The move planner links here with a question to ask (?ask=...): start with it filled in.
  const [text, setText] = useState(() => (new URLSearchParams(location.search).get("ask") ?? "").slice(0, QUESTION_MAX));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const { user } = useAuth();
  const blocked = useBlockedWords(text);

  if (!user) {
    return (
      <p className="text-sm text-slate-600">
        <Link to="/login" state={loginState(location)} className="font-medium text-sky-deep underline-offset-4 hover:underline">
          Sign in
        </Link>{" "}
        to ask people in {cityName} something the numbers don't tell you.
      </p>
    );
  }

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      onAsked(await askQuestion(slug, text));
      setText("");
    } catch (err) {
      setError(errorText(err, "Couldn't post your question."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <label htmlFor="ask-local" className="text-sm font-medium text-slate-700">
        Ask people who live in {cityName}
      </label>
      <textarea
        id="ask-local"
        className={cn(FIELD, blocked && BLOCKED_FIELD)}
        aria-invalid={blocked || undefined}
        aria-describedby="ask-local-note"
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Is downtown lively on weeknights? How bad is the summer heat really?"
      />
      <BlockedWordNote id="ask-local-note" show={blocked} />
      {error && <p className="text-sm text-rose-700">{error}</p>}
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={saving || !text.trim() || text.trim().length > QUESTION_MAX || blocked}>
          {saving ? "Posting…" : "Ask"}
        </Button>
        <Counter value={text.trim().length} max={QUESTION_MAX} />
      </div>
    </form>
  );
}

/**
 * Questions people have asked about a city, with locals' answers. On a city page
 * (`showAsk`) it leads with the ask box; on Your city it leads with what's waiting.
 * `questions`/`onQuestionsChange` are owned by the parent so counts stay in step.
 */
export default function AskLocals({ slug, cityName, questions, onQuestionsChange, showAsk = true, canAnswer = true, limit }) {
  const [showAll, setShowAll] = useState(false);
  const list = questions ?? [];
  const shown = limit && !showAll ? list.slice(0, limit) : list;
  const update = (q) => onQuestionsChange((prev) => mergeQuestion(prev, q));

  return (
    <div className="max-w-3xl space-y-6">
      {showAsk && <AskForm slug={slug} cityName={cityName} onAsked={update} />}
      {shown.length > 0 && (
        <ul className="space-y-4">
          {shown.map((q) => (
            <QuestionItem key={q.id} slug={slug} question={q} canAnswer={canAnswer} onChange={update} />
          ))}
        </ul>
      )}
      {limit && list.length > limit && !showAll && (
        <button type="button" onClick={() => setShowAll(true)} className="text-sm font-medium text-sky-deep underline-offset-4 hover:underline">
          Show all {list.length} questions
        </button>
      )}
    </div>
  );
}
