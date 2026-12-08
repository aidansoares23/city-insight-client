import { useEffect, useRef, useState } from "react";
import { History, MessageSquare } from "lucide-react";
import { timeAgo } from "@/lib/datetime";
import { cn } from "@/utils/utils";

/** "Past chats" button for the conversation header: a small menu to jump to another chat. */
export default function PastChatsMenu({ sessions, currentId, onOpen }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // Close on a click outside or Escape.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const others = (sessions ?? []).filter((s) => s.sessionId !== currentId);
  if (!others.length) return null;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={cn(
          "inline-flex items-center rounded-full px-3 py-1.5 text-sm text-slate-600 transition-colors hover:bg-canvas hover:text-ink",
          open && "bg-canvas text-ink",
        )}
      >
        <History className="mr-1.5 h-3.5 w-3.5" />
        Past chats
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-40 mt-2 max-h-80 w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-line bg-white py-1 shadow-lg shadow-slate-900/5"
        >
          {others.map((s) => (
            <button
              key={s.sessionId}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onOpen(s.sessionId);
              }}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition-colors hover:bg-canvas"
            >
              <MessageSquare className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="min-w-0 flex-1 truncate text-slate-700">{s.title}</span>
              <span className="shrink-0 text-xs text-slate-400">{timeAgo(s.lastActiveAt)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
