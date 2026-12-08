import { useState, useEffect, useRef, useMemo } from "react";
import { Link } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import api from "@/services/api";
import { sanitizeAiQuery } from "@/lib/sanitize";
import { fetchAllCities } from "@/lib/cities";
import { pickFeatured } from "@/lib/browse";
import { useAuth } from "@/auth/authContext";
import { usePageTitle } from "@/hooks/usePageTitle";
import { Button } from "@/components/ui/Button.jsx";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";
import CityImage from "@/components/city/CityImage";
import { cn } from "@/utils/utils";
import { Sparkles, ChevronDown, ChevronUp, Send, GitCompareArrows, RotateCcw, LogIn, ArrowUpLeft } from "lucide-react";

const SESSION_STORAGE_KEY = "ci_ai_session_id";

/**
 * Suggested questions. The first few (shown before typing) mix general
 * questions with a handful of cities that change daily; the rest are there
 * for matching as you type.
 */
function buildSuggestions(cities) {
  const general = [
    "Which city is the most affordable?",
    "Which city is the safest?",
    "Which city has the best walkability?",
    "Which city has the best livability score?",
    "What are the most reviewed cities?",
  ];
  if (cities.length < 4) return general;

  const bySlug = new Map(cities.map((c) => [c.slug, c]));
  const [a, b, c, d] = pickFeatured([...bySlug.keys()], 4).map((slug) => bySlug.get(slug));
  const lead = [
    general[0],
    `Compare ${a.name} and ${b.name}`,
    `What do residents say about ${c.name}?`,
    general[1],
    `Is ${d.name} a good place to live?`,
  ];

  const more = [];
  for (const city of cities) {
    more.push(`Tell me about ${city.name}, ${city.state}`);
    more.push(`Is ${city.name} safe to live in?`);
    more.push(`How affordable is ${city.name}?`);
  }
  return [...new Set([...lead, ...general.slice(2), ...more])];
}

/** Filter suggestions to those containing all words in the query (case-insensitive). */
function filterSuggestions(suggestions, query) {
  const q = query.trim().toLowerCase();
  if (!q) return suggestions.slice(0, 6);
  const words = q.split(/\s+/);
  return suggestions
    .filter((s) => words.every((w) => s.toLowerCase().includes(w)))
    .slice(0, 6);
}

/** Extracts unique city references and an optional compare link from the tool call trace. */
function extractCitiesFromTrace(trace) {
  const seen = new Set();
  const cities = [];
  let compareLink = null;

  for (const step of trace) {
    const r = step.result;
    if (!r) continue;

    if (step.tool === "getCity" && r.found && Array.isArray(r.cities)) {
      for (const c of r.cities) {
        if (c.slug && !seen.has(c.slug)) {
          seen.add(c.slug);
          cities.push({ slug: c.slug, name: c.name, state: c.state });
        }
      }
    } else if (step.tool === "aggregateReviews" && r.found && r.city?.slug) {
      if (!seen.has(r.city.slug)) {
        seen.add(r.city.slug);
        cities.push({
          slug: r.city.slug,
          name: r.city.name,
          state: r.city.state,
        });
      }
    } else if (step.tool === "compareCities") {
      for (const c of [r.city1, r.city2]) {
        if (c?.slug && !seen.has(c.slug)) {
          seen.add(c.slug);
          cities.push({ slug: c.slug, name: c.name, state: c.state });
        }
      }
      if (r.city1?.slug && r.city2?.slug && !compareLink) {
        compareLink = `/compare?a=${r.city1.slug}&b=${r.city2.slug}`;
      }
    } else if (step.tool === "rankCities" && Array.isArray(r.cities)) {
      for (const c of r.cities) {
        if (c.slug && !seen.has(c.slug)) {
          seen.add(c.slug);
          cities.push({ slug: c.slug, name: c.name, state: c.state });
        }
      }
    }
  }

  return { cities, compareLink };
}

/** City links under an answer: a small photo, the name, and a compare link when two cities came up. */
function ReferencedCities({ trace }) {
  const { cities, compareLink } = extractCitiesFromTrace(trace);
  if (cities.length === 0) return null;

  return (
    <div className="mt-5 flex flex-wrap items-center gap-2">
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

const LOADING_MESSAGES = [
  "Looking through city data…",
  "Crunching the numbers…",
  "Comparing cities…",
  "Reading what residents said…",
  "Putting it together…",
  "Almost there…",
];

/** Small label above each answer. */
function AnswerLabel() {
  return (
    <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
      <Sparkles className="h-3.5 w-3.5 text-sky-deep" />
      City Insight
    </p>
  );
}

/** Quiet status line while an answer is being written. */
function InlineLoadingIndicator() {
  const [msgIdx, setMsgIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setMsgIdx((i) => Math.min(i + 1, LOADING_MESSAGES.length - 1)), 3500);
    return () => clearInterval(id);
  }, []);

  return (
    <div role="status">
      <AnswerLabel />
      <div className="flex items-center gap-2.5 text-[15px] text-slate-500">
        <span className="inline-flex gap-1">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-deep"
              style={{ animationDelay: `${i * 150}ms` }}
            />
          ))}
        </span>
        <span key={msgIdx} className="animate-in fade-in duration-500">
          {LOADING_MESSAGES[msgIdx]}
        </span>
      </div>
    </div>
  );
}

const MARKDOWN = {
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

/** An answer: plain text on the page, no bubble, then the cities it mentioned. */
function AssistantBubble({ message }) {
  return (
    <div className="animate-in fade-in duration-300">
      <AnswerLabel />
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN}>
        {message.content}
      </ReactMarkdown>
      {message.toolCallTrace && message.toolCallTrace.length > 0 && (
        <>
          <ReferencedCities trace={message.toolCallTrace} />
          <TracePanel trace={message.toolCallTrace} />
        </>
      )}
    </div>
  );
}

/** Your question, in a soft sky bubble on the right. */
function UserBubble({ message }) {
  return (
    <div className="flex justify-end animate-in fade-in duration-200">
      <div className="max-w-[85%] rounded-3xl rounded-br-lg bg-sky-wash px-5 py-3 text-[15px] leading-relaxed text-ink">
        {message.content}
      </div>
    </div>
  );
}

/** Rounded question box with the send button inside it. */
function AskBox({ inputRef, value, onChange, onSubmit, placeholder, disabled, sendDisabled, large }) {
  return (
    <form
      onSubmit={onSubmit}
      className={cn(
        "flex items-center gap-2 rounded-full border border-line bg-white pl-5 pr-1.5 shadow-sm shadow-slate-900/5 transition focus-within:border-[hsl(var(--ring))] focus-within:ring-4 focus-within:ring-sky-wash",
        large ? "h-14" : "h-12",
      )}
    >
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-label={placeholder}
        maxLength={1000}
        autoComplete="off"
        disabled={disabled}
        className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-slate-400 disabled:opacity-50"
      />
      <Button type="submit" variant="primary" size={large ? "default" : "sm"} disabled={sendDisabled} className="shrink-0">
        <Send className="mr-1.5 h-3.5 w-3.5" />
        Ask
      </Button>
    </form>
  );
}

export default function AiQuery() {
  usePageTitle("Ask");

  const { user, loading: authLoading } = useAuth();
  const [messages, setMessages] = useState([]);
  const [sessionId, setSessionId] = useState(
    () => sessionStorage.getItem(SESSION_STORAGE_KEY) || null,
  );
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [backendEnabled, setBackendEnabled] = useState(true);

  const [cities, setCities] = useState([]);
  const inputRef = useRef(null);
  const bottomRef = useRef(null);

  const hasMessages = messages.length > 0;

  useEffect(() => {
    api
      .get("/ai/status")
      .then((res) => setBackendEnabled(res.data?.enabled !== false))
      .catch(() => setBackendEnabled(false));
  }, []);

  useEffect(() => {
    fetchAllCities()
      .then((list) => setCities(list))
      .catch(() => {});
  }, []);

  // Restore prior session messages on mount if a sessionId exists
  useEffect(() => {
    if (!sessionId) return;
    api
      .get(`/ai/session/${sessionId}`)
      .then((res) => {
        const stored = res.data?.messages || [];
        const displayMessages = [];
        for (const msg of stored) {
          if (msg.role === "user" && typeof msg.content === "string") {
            displayMessages.push({ role: "user", content: msg.content });
          } else if (
            msg.role === "assistant" &&
            typeof msg.content === "string"
          ) {
            displayMessages.push({
              role: "assistant",
              content: msg.content,
              toolCallTrace: [],
            });
          }
        }
        if (displayMessages.length > 0) setMessages(displayMessages);
      })
      .catch(() => {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
        setSessionId(null);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const allSuggestions = useMemo(() => buildSuggestions(cities), [cities]);
  const suggestions = useMemo(
    () => filterSuggestions(allSuggestions, query),
    [allSuggestions, query],
  );

  function pickSuggestion(s) {
    setQuery(s);
    inputRef.current?.focus();
  }

  async function handleSubmit(e) {
    e?.preventDefault();
    const q = sanitizeAiQuery(query);
    if (!q || loading) return;

    setQuery("");
    setError("");

    setMessages((prev) => [...prev, { role: "user", content: q }]);
    setLoading(true);

    try {
      const res = await api.post(
        "/ai/query",
        { query: q, sessionId },
        { timeout: 90000 },
      );
      const { response, toolCallTrace, sessionId: newSessionId } = res.data;

      if (newSessionId && newSessionId !== sessionId) {
        setSessionId(newSessionId);
        sessionStorage.setItem(SESSION_STORAGE_KEY, newSessionId);
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: response,
          toolCallTrace: toolCallTrace ?? [],
        },
      ]);
    } catch (err) {
      const isTimeout =
        err.code === "ECONNABORTED" || err.message?.includes("timeout");
      const msg = isTimeout
        ? "The query timed out — try rephrasing or asking something more specific."
        : (err?.response?.status ?? 0) >= 500
          ? "Something went wrong on our end. Please try again."
          : err?.response?.data?.error?.message ||
            err?.response?.data?.message ||
            "Something went wrong. Please try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  function handleNewConversation() {
    setMessages([]);
    setSessionId(null);
    setError("");
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    inputRef.current?.focus();
  }

  // ── Auth gate ──────────────────────────────────────────────────────────────
  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-md py-16 text-center animate-in fade-in duration-300">
        <h1 className="text-3xl font-semibold text-ink sm:text-4xl">Ask about any city</h1>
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
      </div>
    );
  }

  // ── Empty state ────────────────────────────────────────────────────────────
  if (!hasMessages) {
    return (
      <div className="mx-auto max-w-2xl py-10 animate-in fade-in duration-300 sm:py-16">
        <h1 className="text-4xl font-semibold text-ink sm:text-5xl">Ask</h1>
        <p className="mt-3 text-lg text-slate-500">
          Ask about any city we cover: safety, rent, what residents say, or how two places compare.
        </p>

        {!backendEnabled && (
          <p className="mt-6 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Ask is switched off right now. Please check back later.
          </p>
        )}

        <div className="mt-8">
          <AskBox
            large
            inputRef={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onSubmit={handleSubmit}
            placeholder="Which city has the best livability score?"
            disabled={!backendEnabled}
            sendDisabled={!query.trim() || !backendEnabled}
          />
        </div>

        {suggestions.length > 0 && (
          <div className="mt-8">
            <p className="text-sm text-slate-500">Try asking</p>
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {suggestions.slice(0, 5).map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => pickSuggestion(s)}
                    className="group flex w-full items-center justify-between gap-3 py-3 text-left text-[15px] text-slate-600 transition-colors hover:text-ink"
                  >
                    {s}
                    <ArrowUpLeft className="h-4 w-4 shrink-0 text-slate-300 transition-colors group-hover:text-ink" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6">
          <ErrorMessage message={error} />
        </div>

        <p className="mt-10 text-xs leading-relaxed text-slate-400">
          Answers are written by AI (Claude) from City Insight’s data and can be wrong. Signed-in users get 50
          questions a day.
        </p>
      </div>
    );
  }

  // ── Chat state ─────────────────────────────────────────────────────────────
  return (
    <div className="mx-auto max-w-2xl animate-in fade-in duration-300">
      <div className="flex items-center justify-between pb-6 pt-2">
        <h1 className="text-2xl font-semibold text-ink">Ask</h1>
        <Button variant="ghost" size="sm" onClick={handleNewConversation}>
          <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
          New conversation
        </Button>
      </div>

      <div className="space-y-10">
        {messages.map((msg, idx) =>
          msg.role === "user" ? <UserBubble key={idx} message={msg} /> : <AssistantBubble key={idx} message={msg} />,
        )}
        {loading && <InlineLoadingIndicator />}
        {!loading && <ErrorMessage message={error} />}
        <div ref={bottomRef} />
      </div>

      {/* Question box stays at the bottom of the screen while reading */}
      <div className="sticky bottom-0 -mx-4 mt-10 bg-gradient-to-t from-white via-white to-white/0 px-4 pb-4 pt-6">
        <AskBox
          inputRef={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onSubmit={handleSubmit}
          placeholder="Ask a follow-up…"
          disabled={loading}
          sendDisabled={!query.trim() || loading}
        />
        <p className="mt-2 text-center text-xs text-slate-400">AI answers can be wrong. Check the city page for details.</p>
      </div>
    </div>
  );
}
