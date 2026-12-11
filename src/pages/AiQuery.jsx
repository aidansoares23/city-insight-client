import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import api from "@/services/api";
import { useAiStatus } from "@/hooks/useAiStatus";
import { updateAiStatus } from "@/state/aiStatus";
import { streamAsk } from "@/services/askStream";
import { sanitizeAiQuery } from "@/lib/sanitize";
import { fetchAllCities } from "@/lib/cities";
import { pickFeatured } from "@/lib/browse";
import { useAuth } from "@/auth/authContext";
import { usePageTitle } from "@/hooks/usePageTitle";
import { Button } from "@/components/ui/Button.jsx";
import CityImage from "@/components/city/CityImage";
import PastChats from "@/components/ask/PastChats";
import PastChatsMenu from "@/components/ask/PastChatsMenu";
import { withSupportRef } from "@/lib/supportRef";
import { cn } from "@/utils/utils";
import { SAFE_MARKDOWN } from "@/lib/safeMarkdown";
import { ASK_SESSION_KEY } from "@/lib/askSession";
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  GitCompareArrows,
  Landmark,
  LogIn,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  Wallet,
} from "lucide-react";
import { useApiResource } from "@/hooks/useApiResource";
import { apiPath } from "@/lib/apiPath";

const SESSION_STORAGE_KEY = ASK_SESSION_KEY;
const MAX_QUERY = 1000;

/**
 * Four starter questions: two general ones and two about cities that change
 * daily. City questions carry the slug so the card can show the city's photo.
 */
function buildStarters(cities) {
  const general = [
    { text: "Which city is the most affordable?", icon: Wallet },
    { text: "Which city is the safest?", icon: ShieldCheck },
  ];
  if (cities.length < 2) {
    return [...general, { text: "Which city has the best livability score?", icon: Landmark }];
  }
  const bySlug = new Map(cities.map((c) => [c.slug, c]));
  const [a, b] = pickFeatured([...bySlug.keys()], 2).map((slug) => bySlug.get(slug));
  return [
    general[0],
    { text: `Is ${a.name} a good place to live?`, slug: a.slug },
    general[1],
    { text: `What do residents say about ${b.name}?`, slug: b.slug },
  ];
}

/** True when the scroll container is close enough to the bottom to keep following new text. */
function nearBottom(el) {
  return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 160;
}

const MARKDOWN = {
  ...SAFE_MARKDOWN,
  p: ({ children }) => <p className="mb-4 text-[15px] leading-relaxed text-slate-700 last:mb-0">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
  ul: ({ children }) => <ul className="mb-4 ml-5 list-disc space-y-1.5 text-[15px] text-slate-700">{children}</ul>,
  ol: ({ children }) => <ol className="mb-4 ml-5 list-decimal space-y-1.5 text-[15px] text-slate-700">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  h3: ({ children }) => <h3 className="mb-2 mt-6 text-lg font-semibold text-ink first:mt-0">{children}</h3>,
  h4: ({ children }) => <h4 className="mb-1.5 mt-4 font-semibold text-ink">{children}</h4>,
  code: ({ children }) => <code className="rounded bg-canvas px-1 py-0.5 text-[13px] text-slate-700">{children}</code>,
  table: ({ children }) => (
    <div className="my-4 overflow-x-auto">
      <table className="w-full text-sm">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="border-b border-line">{children}</thead>,
  th: ({ children }) => <th className="py-2.5 pr-4 text-left font-semibold text-ink">{children}</th>,
  tbody: ({ children }) => <tbody>{children}</tbody>,
  tr: ({ children }) => <tr className="border-b border-line/70">{children}</tr>,
  td: ({ children }) => <td className="py-2.5 pr-4 tabular-nums text-slate-700">{children}</td>,
};

/** Collapsible panel showing the tool-call trace from the AI run. Dev-only in production builds. */
function TracePanel({ trace }) {
  const [open, setOpen] = useState(false);
  if (import.meta.env.PROD) return null;
  if (!trace || trace.length === 0) return null;

  return (
    <div className="mt-4 rounded-2xl bg-canvas">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-left text-xs font-medium text-slate-500 transition-colors hover:text-ink"
      >
        <span>Tool calls ({trace.length})</span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>
      {open && (
        <div className="divide-y divide-line border-t border-line">
          {trace.map((step, idx) => (
            <div key={idx} className="px-4 py-3 text-xs">
              <p className="font-semibold text-ink">
                {idx + 1}. <span className="font-mono text-sky-deep">{step.tool}</span>
              </p>
              <p className="mt-1 text-slate-500">Input:</p>
              <pre className="mt-0.5 overflow-x-auto rounded-lg border border-line bg-white p-2 text-slate-700">
                {JSON.stringify(step.input, null, 2)}
              </pre>
              <p className="mt-2 text-slate-500">Result:</p>
              <pre className="mt-0.5 max-h-48 overflow-auto rounded-lg border border-line bg-white p-2 text-slate-700">
                {JSON.stringify(step.result, null, 2)}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** City links under an answer: a small photo and the name, plus Compare when two cities came up. */
function ReferencedCities({ cities = [], compare = null }) {
  if (cities.length === 0) return null;
  const compareLink = compare?.length >= 2 ? `/compare?a=${compare[0]}&b=${compare[1]}` : null;

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      {cities.map((c) => (
        <Link
          key={c.slug}
          to={`/cities/${c.slug}`}
          className="inline-flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-3 text-sm font-medium text-ink transition-colors hover:bg-canvas"
        >
          <span className="h-6 w-6 shrink-0 overflow-hidden rounded-full bg-sky-wash">
            <CityImage slug={c.slug} name="" />
          </span>
          {c.name}
        </Link>
      ))}
      {compareLink && (
        <Link
          to={compareLink}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-sky-deep transition-colors hover:bg-sky-wash hover:text-ink"
        >
          <GitCompareArrows className="h-4 w-4" />
          Compare them
        </Link>
      )}
    </div>
  );
}

/** What the assistant is doing right now: each step gets a check once the next one starts. */
function Steps({ steps, working }) {
  if (steps.length === 0) {
    return (
      <p className="flex items-center gap-2 text-[15px] text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-sky-deep" />
        Thinking…
      </p>
    );
  }
  return (
    <ul className="space-y-1.5 text-[15px]">
      {steps.map((step, i) => {
        const current = working && i === steps.length - 1;
        return (
          <li key={`${i}-${step}`} className={cn("flex items-center gap-2", current ? "text-slate-600" : "text-slate-500")}>
            {current ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-sky-deep" />
            ) : (
              <Check className="h-4 w-4 shrink-0 text-sky-deep" />
            )}
            {step}
            {current ? "…" : ""}
          </li>
        );
      })}
    </ul>
  );
}

/** Copies an answer's text, with a brief "Copied" confirmation. */
function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-canvas hover:text-ink"
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

/** An answer: plain text on the page (no bubble), progress while it's worked out, then its cities. */
function Answer({ message }) {
  const working = message.state === "working";
  const hasText = Boolean(message.content);

  return (
    <div className="animate-in fade-in duration-300">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
        <Sparkles className="h-3.5 w-3.5 text-sky-deep" />
        City Insight
      </p>

      {working && !hasText && <Steps steps={message.steps} working />}

      {hasText && (
        <div className={cn(working && "ask-caret")}>
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN}>
            {message.content}
          </ReactMarkdown>
        </div>
      )}

      {message.state === "stopped" && <p className="mt-2 text-sm text-slate-500">Stopped.</p>}

      {message.state === "done" && (
        <>
          <ReferencedCities cities={message.cities} compare={message.compare} />
          <div className="mt-3 flex items-center gap-1">
            <CopyButton text={message.content} />
          </div>
          <TracePanel trace={message.toolCallTrace} />
        </>
      )}
    </div>
  );
}

/** Your question, in a soft sky bubble on the right. */
function Question({ message }) {
  return (
    <div className="flex justify-end animate-in fade-in duration-200">
      <div className="max-w-[85%] whitespace-pre-wrap rounded-3xl rounded-br-lg bg-sky-wash px-5 py-3 text-[15px] leading-relaxed text-ink">
        {message.content}
      </div>
    </div>
  );
}

/**
 * The question box: grows with what you type, Enter sends and Shift+Enter adds a
 * line. While an answer is being written, the round button becomes Stop.
 */
function Composer({ inputRef, value, onChange, onSend, onStop, working, disabled, placeholder, large }) {
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value, inputRef]);

  const canSend = !disabled && !working && value.trim().length > 0;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSend) onSend();
      }}
      className={cn(
        "flex items-end gap-2 rounded-[28px] border border-line bg-white p-2 pl-5 shadow-lg shadow-slate-900/5 transition focus-within:border-[hsl(var(--ring))] focus-within:ring-4 focus-within:ring-sky-wash",
        disabled && "opacity-60",
      )}
    >
      <textarea
        ref={inputRef}
        rows={1}
        value={value}
        onChange={onChange}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (canSend) onSend();
          }
        }}
        placeholder={placeholder}
        aria-label="Your question"
        maxLength={MAX_QUERY}
        disabled={disabled}
        className={cn(
          "min-w-0 flex-1 resize-none bg-transparent text-ink outline-none placeholder:text-slate-500",
          large ? "py-2.5 text-base" : "py-2 text-[15px]",
        )}
      />
      {working ? (
        <button
          type="button"
          onClick={onStop}
          aria-label="Stop answering"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-colors hover:bg-ink-soft"
        >
          <Square className="h-3.5 w-3.5 fill-current" />
        </button>
      ) : (
        <button
          type="submit"
          aria-label="Ask"
          disabled={!canSend}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-colors hover:bg-ink-soft disabled:bg-slate-200 disabled:text-slate-400"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}
    </form>
  );
}

/** A starter question card: the city's photo (or an icon), and the question. One tap asks it. */
function StarterCard({ starter, onPick }) {
  const Icon = starter.icon ?? Sparkles;
  return (
    <button
      type="button"
      onClick={() => onPick(starter.text)}
      className="group flex items-center gap-3 rounded-2xl border border-line bg-white p-2.5 pr-4 text-left transition-colors hover:border-sky-soft hover:bg-canvas"
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-sky-wash text-sky-deep">
        {starter.slug ? <CityImage slug={starter.slug} name="" /> : <Icon className="h-5 w-5" />}
      </span>
      <span className="text-[15px] leading-snug text-slate-700 group-hover:text-ink">{starter.text}</span>
    </button>
  );
}

export default function AiQuery() {
  usePageTitle("Ask");

  const { user, loading: authLoading } = useAuth();
  const [messages, setMessages] = useState([]);
  const [sessionId, setSessionId] = useState(() => sessionStorage.getItem(SESSION_STORAGE_KEY) || null);
  const [query, setQuery] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [failedQuery, setFailedQuery] = useState(null);
  const [remainingToday, setRemainingToday] = useState(null);
  const { ask: backendEnabled } = useAiStatus();
  // For the starter questions; they fall back to generic ones if this fails.
  const cities = useApiResource(fetchAllCities, [], { initial: [] }).data;
  const [pastChats, setPastChats] = useState([]);

  const inputRef = useRef(null);
  const bottomRef = useRef(null);
  const abortRef = useRef(null);
  const followRef = useRef(true);

  const loadPastChats = useCallback(() => {
    api
      .get("/ai/sessions")
      .then((res) => setPastChats(Array.isArray(res.data?.sessions) ? res.data.sessions : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user) loadPastChats();
  }, [user, loadPastChats]);

  /** Loads a saved conversation into the page so you can keep going. */
  const openSession = useCallback((id, { quiet = false } = {}) => {
    if (!id) return Promise.resolve();
    return api
      .get(`/ai/session/${id}`)
      .then((res) => {
        const restored = (res.data?.messages || [])
          .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
          .map((m) =>
            m.role === "user"
              ? { role: "user", content: m.content }
              : {
                  role: "assistant",
                  state: "done",
                  content: m.content,
                  steps: [],
                  cities: Array.isArray(m.cities) ? m.cities : [],
                  compare: Array.isArray(m.compare) ? m.compare : null,
                },
          );
        if (restored.length === 0) return;
        setMessages(restored);
        setSessionId(id);
        setError("");
        setFailedQuery(null);
        sessionStorage.setItem(SESSION_STORAGE_KEY, id);
        followRef.current = true;
      })
      .catch(() => {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
        setSessionId(null);
        if (!quiet) setError("That chat couldn’t be opened. It may have been deleted.");
      });
  }, []);

  // Restore this tab's conversation after a reload.
  useEffect(() => {
    if (sessionId) openSession(sessionId, { quiet: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function deletePastChat(id) {
    setPastChats((prev) => prev.filter((s) => s.sessionId !== id));
    try {
      await api.delete(apiPath`/ai/session/${id}`);
    } catch {
      loadPastChats(); // put it back if the delete didn't go through
    }
  }

  // Follow the answer as it grows, unless you've scrolled up to read.
  useEffect(() => {
    const scroller = bottomRef.current?.closest(".overflow-y-auto");
    if (!scroller) return;
    const onScroll = () => {
      followRef.current = nearBottom(scroller);
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, [messages.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (followRef.current) bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, error]);

  // Stop any answer in progress when leaving the page.
  useEffect(() => () => abortRef.current?.abort(), []);

  const starters = useMemo(() => buildStarters(cities), [cities]);

  /** Updates the answer being written (always the last message). */
  const updateAnswer = useCallback((patch) => {
    setMessages((prev) => {
      const last = prev.at(-1);
      if (last?.role !== "assistant") return prev;
      const next = typeof patch === "function" ? patch(last) : { ...last, ...patch };
      return [...prev.slice(0, -1), next];
    });
  }, []);

  async function ask(q, { addQuestion = true } = {}) {
    if (!q || working) return;
    setError("");
    setFailedQuery(null);
    setWorking(true);
    followRef.current = true;

    setMessages((prev) => [
      ...prev,
      ...(addQuestion ? [{ role: "user", content: q }] : []),
      { role: "assistant", state: "working", content: "", steps: [], cities: [], compare: null },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await streamAsk({
        query: q,
        sessionId,
        signal: controller.signal,
        onEvent: (event) => {
          if (event.type === "status") updateAnswer((m) => ({ ...m, steps: [...m.steps, event.text] }));
          else if (event.type === "text") updateAnswer((m) => ({ ...m, content: m.content + event.text }));
          else if (event.type === "reset") updateAnswer({ content: "" });
        },
      });

      if (result.sessionId && result.sessionId !== sessionId) {
        setSessionId(result.sessionId);
        sessionStorage.setItem(SESSION_STORAGE_KEY, result.sessionId);
      }
      if (typeof result.remainingToday === "number") setRemainingToday(result.remainingToday);

      updateAnswer({
        state: "done",
        content: result.response,
        cities: Array.isArray(result.cities) ? result.cities : [],
        compare: Array.isArray(result.compare) ? result.compare : null,
        toolCallTrace: result.toolCallTrace ?? [],
      });
    } catch (err) {
      if (err?.name === "AbortError") {
        // Keep what was written so far; drop an answer that hadn't started.
        setMessages((prev) => {
          const last = prev.at(-1);
          if (last?.role !== "assistant") return prev;
          return last.content ? [...prev.slice(0, -1), { ...last, state: "stopped" }] : prev.slice(0, -1);
        });
        return;
      }

      setMessages((prev) => (prev.at(-1)?.role === "assistant" ? prev.slice(0, -1) : prev));
      const { status = 0, code = null, message = "", requestId = null } = err ?? {};
      if (code === "DAILY_AI_LIMIT") setRemainingToday(0);
      // Switched off since the page loaded: show the page's off state from now on.
      if (code === "AI_DISABLED") updateAiStatus({ ask: false });
      const text =
        ["DAILY_AI_LIMIT", "AI_BUDGET_REACHED", "AI_UNAVAILABLE", "AI_DISABLED"].includes(code)
          ? message
          : status === 429
            ? "You’re asking a little fast. Wait a minute and try again."
            : status === 401
              ? "Your sign-in has expired. Please sign in again."
              : status >= 400 && status < 500 && message
                ? message
                : "Something went wrong on our end. Please try again.";
      // Server failures show a short ref so a bug report can point at the request.
      setError(status >= 500 ? withSupportRef(text, requestId) : text);
      // No "try again" when retrying can't help before tomorrow.
      if (!["DAILY_AI_LIMIT", "AI_BUDGET_REACHED", "AI_DISABLED"].includes(code) && status !== 401) setFailedQuery(q);
    } finally {
      abortRef.current = null;
      setWorking(false);
    }
  }

  function send(text = query) {
    const q = sanitizeAiQuery(text);
    if (!q || working) return;
    setQuery("");
    ask(q);
  }

  function stop() {
    abortRef.current?.abort();
  }

  function newConversation() {
    abortRef.current?.abort();
    setMessages([]);
    setSessionId(null);
    setError("");
    setFailedQuery(null);
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    loadPastChats(); // the chat you just left is now a past chat
    inputRef.current?.focus();
  }

  const outOfQuestions = remainingToday === 0;
  const composerProps = {
    inputRef,
    value: query,
    onChange: (e) => setQuery(e.target.value),
    onSend: () => send(),
    onStop: stop,
    working,
    disabled: !backendEnabled || outOfQuestions,
  };

  // ── Signed out ─────────────────────────────────────────────────────────────
  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-md py-16 text-center animate-in fade-in duration-300">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-wash text-sky-deep">
          <Sparkles className="h-6 w-6" />
        </span>
        <h1 className="mt-5 text-3xl font-semibold text-ink sm:text-4xl">Ask about any city</h1>
        {backendEnabled ? (
          <>
            <p className="mt-3 text-slate-500">
              Ask in plain words, like “Which is cheaper, Fresno or Sacramento?”, and get an answer from our data
              and residents’ reviews. Sign in to start.
            </p>
            <Button asChild variant="primary" size="lg" className="mt-8">
              <Link to="/login" state={{ returnTo: "/ask" }}>
                <LogIn className="mr-1.5 h-4 w-4" />
                Sign in to ask
              </Link>
            </Button>
          </>
        ) : (
          <>
            <p className="mt-3 text-slate-500">Ask is switched off right now. Everything else works as usual.</p>
            <Button asChild variant="primary" size="lg" className="mt-8">
              <Link to="/cities">Browse cities</Link>
            </Button>
          </>
        )}
      </div>
    );
  }

  // ── Start ──────────────────────────────────────────────────────────────────
  if (messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col animate-in fade-in duration-300">
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center py-8 sm:py-12">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-wash text-sky-deep">
            <Sparkles className="h-5 w-5" />
          </span>
          <h1 className="mt-5 text-3xl font-semibold text-ink sm:text-4xl">What would you like to know?</h1>
          <p className="mt-2 text-slate-500">
            Ask about rent, safety, air, what residents say, or how two cities compare.
          </p>

          {!backendEnabled && (
            <p className="mt-6 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Ask is switched off right now. Your past chats are still here to read.
            </p>
          )}

          <div className="mt-7">
            <Composer {...composerProps} large placeholder="Ask about a city…" />
          </div>

          {error && <p className="mt-4 text-sm text-rose-700">{error}</p>}

          {backendEnabled && (
            <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {starters.map((s) => (
                <StarterCard key={s.text} starter={s} onPick={(text) => send(text)} />
              ))}
            </div>
          )}

          <PastChats
            sessions={pastChats}
            onOpen={(id) => openSession(id)}
            onDelete={deletePastChat}
          />

          <p className="mt-8 text-xs leading-relaxed text-slate-500">
            Answers are written by AI (Claude) from City Insight’s data and can be wrong. You can ask 10 questions a
            day.
          </p>
        </div>
      </div>
    );
  }

  // ── Conversation ───────────────────────────────────────────────────────────
  return (
    <div className="flex flex-1 flex-col animate-in fade-in duration-300">
      <div className="mx-auto w-full max-w-2xl flex-1">
        <div className="flex items-center justify-between pb-4">
          <h1 className="text-lg font-semibold text-ink">Ask</h1>
          <div className="flex items-center gap-1">
            <PastChatsMenu
              sessions={pastChats}
              currentId={sessionId}
              onOpen={(id) => {
                abortRef.current?.abort();
                openSession(id).then(loadPastChats);
              }}
            />
            <Button variant="ghost" size="sm" onClick={newConversation}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              New conversation
            </Button>
          </div>
        </div>

        <div className="space-y-8 pb-6">
          {messages.map((m, i) => (m.role === "user" ? <Question key={i} message={m} /> : <Answer key={i} message={m} />))}

          {error && (
            <div role="alert" className="rounded-2xl bg-canvas px-5 py-4 text-[15px] text-slate-600">
              <p>{error}</p>
              {failedQuery && (
                <Button variant="secondary" size="sm" className="mt-3" onClick={() => ask(failedQuery, { addQuestion: false })}>
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  Try again
                </Button>
              )}
            </div>
          )}
          {/* Scrolling lands this far above the pinned question box, not under it. */}
          <div ref={bottomRef} style={{ scrollMarginBottom: 150 }} />
        </div>
      </div>

      {/* The question box stays at the bottom of the screen. */}
      <div className="sticky bottom-0 -mx-4 bg-gradient-to-t from-white via-white to-white/0 px-4 pb-4 pt-6 sm:-mx-6 sm:px-6">
        <div className="mx-auto max-w-2xl">
          <Composer {...composerProps} placeholder={outOfQuestions ? "No questions left today" : "Ask a follow-up…"} />
          <p className="mt-2 text-center text-xs text-slate-500">
            {outOfQuestions
              ? "You’ve used today’s questions. More after midnight UTC."
              : remainingToday != null && remainingToday <= 3
                ? `${remainingToday} ${remainingToday === 1 ? "question" : "questions"} left today · AI answers can be wrong`
                : "AI answers can be wrong. Check the city page for details."}
          </p>
        </div>
      </div>
    </div>
  );
}
