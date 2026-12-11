import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useLocation } from "react-router-dom";
import api from "@/services/api";
import { errorText } from "@/lib/errors";
import { Button } from "@/components/ui/Button.jsx";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog.jsx";

const MAX = 2000;
const FIELD =
  "w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-[hsl(var(--ring))] focus:ring-2 focus:ring-[hsl(var(--ring))]/30";

const KINDS = [
  { key: "bug", label: "Something's broken" },
  { key: "data", label: "Data looks wrong" },
  { key: "idea", label: "Idea" },
  { key: "other", label: "Other" },
];
const IMPACTS = [
  { key: "minor", label: "Minor" },
  { key: "annoying", label: "Annoying" },
  { key: "blocking", label: "Stops me" },
];

/** A row of single-choice pills; pressing the chosen one again clears it (every detail is optional). */
function Choice({ label, options, value, onChange }) {
  return (
    <fieldset>
      <legend className="text-xs text-slate-600">{label}</legend>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.key}
            type="button"
            aria-pressed={value === o.key}
            onClick={() => onChange(value === o.key ? "" : o.key)}
            className={
              value === o.key
                ? "rounded-full border border-ink bg-ink px-3 py-1.5 text-sm text-white"
                : "rounded-full border border-line bg-white px-3 py-1.5 text-sm text-slate-700 hover:border-slate-400"
            }
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

const viewportSize = () => `${window.innerWidth}x${window.innerHeight}`;

/**
 * "Send feedback": only the message is required. "Add details" opens optional extras
 * for people who want to be specific; device info is sent only if they tick the box.
 */
export default function FeedbackDialog({ open, onOpenChange }) {
  const { pathname } = useLocation();
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [kind, setKind] = useState("");
  const [impact, setImpact] = useState("");
  const [steps, setSteps] = useState("");
  const [shareDevice, setShareDevice] = useState(false);
  const [state, setState] = useState("idle"); // idle | sending | sent
  const [error, setError] = useState("");

  // Closing resets the "sent" screen, so the next open starts at the form.
  function handleOpenChange(next) {
    if (!next) {
      setState("idle");
      setError("");
    }
    onOpenChange(next);
  }

  async function send(event) {
    event.preventDefault();
    setState("sending");
    setError("");
    try {
      await api.post("/feedback", {
        message,
        contact,
        page: pathname,
        ...(showDetails && {
          kind: kind || undefined,
          impact: impact || undefined,
          steps: steps.trim() || undefined,
          device: shareDevice ? { browser: navigator.userAgent, viewport: viewportSize() } : undefined,
        }),
      });
      setState("sent");
      setMessage("");
      setContact("");
      setKind("");
      setImpact("");
      setSteps("");
      setShareDevice(false);
      setShowDetails(false);
    } catch (err) {
      setState("idle");
      setError(errorText(err, "Couldn’t send that. Please try again."));
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{state === "sent" ? "Thanks!" : "Send feedback"}</DialogTitle>
          <DialogDescription>
            {state === "sent"
              ? "We read every message. It really helps."
              : "Something wrong, missing or confusing? A city that feels off? Tell us."}
          </DialogDescription>
        </DialogHeader>
        {state === "sent" ? (
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="primary">Close</Button>
            </DialogClose>
          </DialogFooter>
        ) : (
          <form onSubmit={send} className="space-y-3">
            <label className="block">
              <span className="sr-only">Your feedback</span>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value.slice(0, MAX))}
                rows={5}
                required
                minLength={3}
                placeholder="What’s on your mind?"
                className={FIELD}
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-500">If you’d like a reply, how can we reach you? (optional)</span>
              <input
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value.slice(0, 200))}
                autoComplete="email"
                className={`mt-1 ${FIELD}`}
              />
            </label>

            <div>
              <button
                type="button"
                aria-expanded={showDetails}
                aria-controls="feedback-details"
                onClick={() => setShowDetails((v) => !v)}
                className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-ink"
              >
                <ChevronDown className={`h-4 w-4 transition-transform ${showDetails ? "rotate-180" : ""}`} aria-hidden="true" />
                Add details <span className="text-slate-500">(optional)</span>
              </button>
              {showDetails && (
                <div id="feedback-details" className="mt-3 space-y-4 rounded-xl bg-canvas p-3">
                  <Choice label="What kind of feedback?" options={KINDS} value={kind} onChange={setKind} />
                  <Choice label="How much does it get in your way?" options={IMPACTS} value={impact} onChange={setImpact} />
                  <label className="block">
                    <span className="text-xs text-slate-600">What were you doing, and what did you expect?</span>
                    <textarea
                      value={steps}
                      onChange={(e) => setSteps(e.target.value.slice(0, MAX))}
                      rows={3}
                      className={`mt-1 ${FIELD}`}
                    />
                  </label>
                  <label className="flex items-start gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={shareDevice}
                      onChange={(e) => setShareDevice(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[hsl(var(--ring))]"
                    />
                    <span>
                      Include my browser and screen size
                      <span className="block text-xs text-slate-500">Helps us reproduce layout problems. Nothing else about your device is sent.</span>
                    </span>
                  </label>
                </div>
              )}
            </div>
            {error ? <p className="text-sm text-[hsl(var(--destructive))]">{error}</p> : null}
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="secondary">Cancel</Button>
              </DialogClose>
              <Button type="submit" variant="primary" disabled={state === "sending" || message.trim().length < 3}>
                {state === "sending" ? "Sending…" : "Send"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
