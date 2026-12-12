import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowUp, Check, ChevronDown, ChevronUp, Copy, GitCompareArrows, Loader2, Sparkles, Square } from "lucide-react";
import CityImage from "@/components/city/CityImage";
import { SAFE_MARKDOWN } from "@/lib/safeMarkdown";
import { cn } from "@/utils/utils";

/** Longest question the server accepts (aiController MAX_QUERY_LENGTH). */
const MAX_QUERY = 1000;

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
export function Answer({ message }) {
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
export function Question({ message }) {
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
export function Composer({ inputRef, value, onChange, onSend, onStop, working, disabled, placeholder, large }) {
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
export function StarterCard({ starter, onPick }) {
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
