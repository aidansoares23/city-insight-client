import { useEffect, useState } from "react";
import { Loader2, CloudOff } from "lucide-react";
import { Button } from "@/components/ui/Button";

const COPY = {
  waking: {
    pill: "Waking up",
    title: "Waking up the server…",
    message:
      "City Insight runs on a free server that naps when nobody's around. It usually takes 30–60 seconds to wake up, and then everything loads normally.",
  },
  down: {
    pill: "Can't connect",
    title: "We can't reach the server",
    message:
      "It might still be starting up, or it might be having a problem. Give it a moment and try again.",
  },
};

/** Live "Waiting 12s" line. Mounted only while waking, so it starts from zero each time. */
function ElapsedHint() {
  const [started] = useState(() => Date.now());
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSeconds(Math.round((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(id);
  }, [started]);

  return (
    <p className="text-xs text-slate-500" aria-live="polite">
      {seconds >= 45 ? "Taking a little longer than usual. Still trying…" : `Waiting ${seconds}s`}
    </p>
  );
}

/**
 * Full-screen notice shown while the backend wakes (`variant="waking"`) or when
 * it can't be reached (`variant="down"`, with a Try again button).
 * Locks body scroll while visible.
 */
export default function ApiOverlay({ show, variant = "waking", onRetry }) {
  const [retrying, setRetrying] = useState(false);
  const isDown = variant === "down";
  const copy = COPY[isDown ? "down" : "waking"];

  useEffect(() => {
    if (!show) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [show]);

  if (!show) return null;

  async function handleRetry() {
    setRetrying(true);
    try {
      await onRetry?.();
    } finally {
      setRetrying(false);
    }
  }

  const Icon = isDown ? CloudOff : Loader2;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center px-6 py-10"
      role={isDown ? "alertdialog" : "dialog"}
      aria-modal="true"
      aria-labelledby="api-overlay-title"
      aria-describedby="api-overlay-message"
    >
      <div className="absolute inset-0 bg-slate-950/20 backdrop-blur-sm" />

      <div className="relative w-full max-w-xl">
        <div className="relative overflow-hidden rounded-3xl border border-slate-400/80 bg-white/80 p-7 shadow-sm backdrop-blur sm:p-9">
          <div className="pointer-events-none absolute inset-0 rounded-3xl ring-1 ring-white/50" />

          <div className="relative flex gap-5">
            <div className="mt-1 inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-400 bg-white/80 shadow-sm">
              <Icon className={`h-5 w-5 text-slate-600 ${isDown ? "" : "animate-spin motion-reduce:animate-none"}`} />
            </div>

            <div className="min-w-0 space-y-3">
              <div className="inline-flex items-center rounded-full border border-slate-400 bg-white/70 px-4 py-1.5 text-sm font-medium text-slate-600 shadow-sm">
                {copy.pill}
              </div>

              <h2 id="api-overlay-title" className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                {copy.title}
              </h2>

              <p id="api-overlay-message" className="text-sm leading-relaxed text-slate-600 sm:text-base">
                {copy.message}
              </p>

              {isDown ? (
                <Button variant="primary" onClick={handleRetry} disabled={retrying}>
                  {retrying ? <Loader2 className="animate-spin" /> : null}
                  {retrying ? "Checking…" : "Try again"}
                </Button>
              ) : (
                <ElapsedHint />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
