import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import api from "@/services/api";
import { useAiStatus } from "@/hooks/useAiStatus";
import { updateAiStatus } from "@/state/aiStatus";
import { streamAsk } from "@/services/askStream";
import { track } from "@/lib/usageEvents";
import { sanitizeAiQuery } from "@/lib/sanitize";
import { fetchAllCities } from "@/lib/cities";
import { pickFeatured } from "@/lib/browse";
import { useAuth } from "@/auth/authContext";
import { usePageTitle } from "@/hooks/usePageTitle";
import { Button } from "@/components/ui/Button.jsx";
import PastChats from "@/components/ask/PastChats";
import PastChatsMenu from "@/components/ask/PastChatsMenu";
import { Answer, Composer, Question, StarterCard } from "@/components/ask/AskParts";
import { withSupportRef } from "@/lib/supportRef";
import { ASK_SESSION_KEY } from "@/lib/askSession";
import { Landmark, LogIn, RotateCcw, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import { useApiResource } from "@/hooks/useApiResource";
import { apiPath } from "@/lib/apiPath";

const SESSION_STORAGE_KEY = ASK_SESSION_KEY;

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
    // That a question was asked, never what it was.
    track("ask_question_submitted");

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
