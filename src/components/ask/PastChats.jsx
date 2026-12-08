import { useState } from "react";
import { MessageSquare, Trash2 } from "lucide-react";
import { timeAgo } from "@/lib/datetime";
import { ConfirmDialog } from "@/components/ui/Dialog.jsx";

const SHOW_FIRST = 5;

/** Your earlier conversations: tap one to pick it back up. Quiet, and hidden when there are none. */
export default function PastChats({ sessions, onOpen, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const [confirm, setConfirm] = useState(null);
  if (!sessions?.length) return null;

  const shown = expanded ? sessions : sessions.slice(0, SHOW_FIRST);
  return (
    <section aria-labelledby="past-chats-title" className="mt-10">
      <h2 id="past-chats-title" className="text-sm font-medium text-slate-500">
        Past chats
      </h2>
      <ul className="mt-2 divide-y divide-line/70 rounded-2xl border border-line bg-white">
        {shown.map((s) => (
          <li key={s.sessionId} className="group flex items-center">
            <button
              type="button"
              onClick={() => onOpen(s.sessionId)}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-l-2xl px-4 py-3 text-left transition-colors hover:bg-canvas"
            >
              <MessageSquare className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="min-w-0 flex-1 truncate text-[15px] text-slate-700 group-hover:text-ink">{s.title}</span>
              <span className="shrink-0 text-xs text-slate-400">{timeAgo(s.lastActiveAt)}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirm(s)}
              aria-label={`Delete chat: ${s.title}`}
              className="mr-2 rounded-full p-2 text-slate-300 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
      {sessions.length > SHOW_FIRST && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-2 text-sm text-slate-500 hover:text-ink"
        >
          {expanded ? "Show fewer" : `Show all ${sessions.length}`}
        </button>
      )}

      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(open) => !open && setConfirm(null)}
        title="Delete this chat?"
        description={confirm ? `“${confirm.title}” will be removed for good.` : ""}
        confirmLabel="Delete"
        onConfirm={() => {
          const s = confirm;
          setConfirm(null);
          onDelete(s.sessionId);
        }}
      />
    </section>
  );
}
