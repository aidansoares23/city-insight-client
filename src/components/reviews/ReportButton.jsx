import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Flag } from "lucide-react";
import { Button } from "@/components/ui/Button.jsx";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog.jsx";
import { REPORT_NOTE_MAX, REPORT_REASONS } from "@/lib/reactions";
import { loginState } from "@/lib/routing";
import { errorText } from "@/lib/errors";

/**
 * A quiet "Report" link on someone else's post (a review, a question, an answer).
 * Signed-out visitors go to sign in first, coming back to `returnHash`. Opens a short
 * form (reason + optional note); `send({ reason, note })` files it. A report goes to
 * the admins and never hides anything by itself.
 */
export default function ReportButton({ what = "review", send, currentUserId, returnHash = "#reviews" }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [state, setState] = useState("idle"); // idle | sending | sent
  const [error, setError] = useState("");

  const onOpen = () => {
    if (!currentUserId) {
      navigate("/login", { state: loginState(location, { hash: returnHash }) });
      return;
    }
    setOpen(true);
  };

  const onOpenChange = (next) => {
    setOpen(next);
    if (!next) {
      setReason("");
      setNote("");
      setError("");
      if (state !== "sent") setState("idle");
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!reason) return;
    setState("sending");
    setError("");
    try {
      await send({ reason, note });
      setState("sent");
    } catch (err) {
      setError(errorText(err, "Couldn't send the report. Please try again."));
      setState("idle");
    }
  };

  if (state === "sent") {
    return <span className="text-xs text-slate-500">Reported. Thanks.</span>;
  }

  return (
    <>
      <button
        type="button"
        onClick={onOpen}
        className="inline-flex min-h-9 min-w-9 items-center justify-center gap-1 rounded-full px-2 text-xs text-slate-500 transition-colors hover:bg-canvas hover:text-ink sm:min-h-8"
      >
        <Flag className="h-3.5 w-3.5 sm:h-3 sm:w-3" aria-hidden="true" />
        {/* Icon only on phones, so the reactions and Report share one line. */}
        <span className="sr-only sm:not-sr-only">Report</span>
      </button>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <form onSubmit={onSubmit} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Report this {what}</DialogTitle>
              <DialogDescription>
                It goes to the people who run City Insight. Nothing is removed until someone has looked at it.
              </DialogDescription>
            </DialogHeader>
            {error ? <ErrorMessage message={error} /> : null}
            <fieldset className="grid gap-2">
              <legend className="sr-only">Reason</legend>
              {REPORT_REASONS.map((r) => (
                <label key={r.key} className="flex cursor-pointer items-center gap-3 text-sm text-slate-700">
                  <input
                    type="radio"
                    name="report-reason"
                    value={r.key}
                    checked={reason === r.key}
                    onChange={() => setReason(r.key)}
                    className="h-4 w-4 accent-[hsl(var(--ink))]"
                  />
                  {r.label}
                </label>
              ))}
            </fieldset>
            <label className="grid gap-1.5 text-sm text-slate-600">
              Anything to add? (optional)
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={REPORT_NOTE_MAX}
                rows={2}
                className="w-full resize-y rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-[hsl(var(--ring))] focus:ring-4 focus:ring-sky-wash"
              />
            </label>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="secondary">Cancel</Button>
              </DialogClose>
              <Button type="submit" variant="primary" disabled={!reason || state === "sending"}>
                {state === "sending" ? "Sending…" : "Send report"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
