import { useState } from "react";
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

/** "Send feedback": a short message (and optional way to reply) sent to the admin overview. */
export default function FeedbackDialog({ open, onOpenChange }) {
  const { pathname } = useLocation();
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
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
      await api.post("/feedback", { message, contact, page: pathname });
      setState("sent");
      setMessage("");
      setContact("");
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
