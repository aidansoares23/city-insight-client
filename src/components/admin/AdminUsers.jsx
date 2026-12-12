import { useEffect, useState } from "react";
import { useAuth } from "@/auth/authContext";
import { adminApi, errorText, fmtUsd } from "@/lib/admin";
import { fmtDate } from "@/lib/datetime";
import { initialsFromUser } from "@/lib/format";
import { ConfirmDialog } from "@/components/ui/Dialog.jsx";
import { Loading } from "@/components/ui/Loading.jsx";
import { Notice, Panel, RowButton } from "./AdminParts";

function Avatar({ user }) {
  return user.picture ? (
    <img src={user.picture} alt="" referrerPolicy="no-referrer" className="h-9 w-9 shrink-0 rounded-full object-cover" />
  ) : (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-wash text-xs font-semibold text-ink">
      {initialsFromUser({ displayName: user.name, email: user.email })}
    </div>
  );
}

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState({ kind: "ok", text: "" });
  const [confirm, setConfirm] = useState(null);

  // State changes only once the request settles (no synchronous setState when called from the effect).
  function load() {
    return adminApi.users().then(
      (res) => setUsers(res.users),
      (err) => setNotice({ kind: "error", text: errorText(err, "Couldn't load users.") }),
    );
  }
  useEffect(() => {
    load();
  }, []);

  async function act(uid, fn, done) {
    setBusy(uid);
    setNotice({ kind: "ok", text: "" });
    try {
      await fn();
      setNotice({ kind: "ok", text: done });
      await load();
    } catch (err) {
      setNotice({ kind: "error", text: errorText(err) });
    } finally {
      setBusy("");
    }
  }

  if (!users) return notice.text ? <Notice kind="error">{notice.text}</Notice> : <Loading />;

  return (
    <>
      <Notice kind={notice.kind}>{notice.text}</Notice>
      <Panel
        title={`${users.length} ${users.length === 1 ? "person" : "people"}`}
        note="Suspended accounts can still sign in and read, but can't post reviews, react or use Ask."
        className="mt-3"
      >
        <ul className="divide-y divide-line/70">
          {users.map((u) => {
            const isMe = u.uid === me?.sub || u.uid === me?.id;
            return (
              <li key={u.uid} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
                <Avatar user={u} />
                <div className="min-w-[12rem] flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium text-ink">{u.name || "No name"}</span>
                    {u.isAdmin && <span className="rounded-full bg-sky-wash px-2 py-0.5 text-[11px] text-ink">admin</span>}
                    {u.suspended && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] text-rose-700">suspended</span>}
                  </div>
                  <div className="truncate text-xs text-slate-500">
                    {u.email || "No email"}
                    {u.createdAt ? ` · joined ${fmtDate(u.createdAt)}` : ""}
                  </div>
                </div>
                <dl className="flex gap-5 text-xs tabular-nums text-slate-500">
                  <div>
                    <dt className="sr-only">Reviews</dt>
                    <dd>
                      <span className="text-sm text-ink">{u.reviews}</span> {u.reviews === 1 ? "review" : "reviews"}
                      {u.hiddenReviews ? ` (+${u.hiddenReviews} hidden)` : ""}
                    </dd>
                  </div>
                  <div title="Ask questions today / last 30 days (30-day count starts when tracking shipped)">
                    <dt className="sr-only">Ask usage</dt>
                    <dd>
                      <span className="text-sm text-ink">{u.asksToday}</span> Ask today · {u.asks30} in 30d
                      {u.askCost30 ? ` · ${fmtUsd(u.askCost30)}` : ""}
                    </dd>
                  </div>
                </dl>
                <div className="flex gap-2">
                  <RowButton
                    disabled={busy === u.uid || u.asksToday === 0}
                    title={u.asksToday === 0 ? "Nothing used today" : "Let them ask again today"}
                    onClick={() => act(u.uid, () => adminApi.resetQuota(u.uid), `Ask quota reset for ${u.name || "that user"}.`)}
                  >
                    Reset Ask
                  </RowButton>
                  {u.suspended ? (
                    <RowButton
                      disabled={busy === u.uid}
                      onClick={() => act(u.uid, () => adminApi.suspend(u.uid, false), `${u.name || "User"} can post again.`)}
                    >
                      Unsuspend
                    </RowButton>
                  ) : (
                    <RowButton
                      tone="danger"
                      disabled={busy === u.uid || u.isAdmin || isMe}
                      title={u.isAdmin || isMe ? "Admins can't be suspended" : undefined}
                      onClick={() => setConfirm(u)}
                    >
                      Suspend
                    </RowButton>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>

      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Suspend ${confirm?.name || "this user"}?`}
        description="They'll still be able to sign in and read, but not post reviews, react or use Ask. Their existing reviews stay up; hide them separately if needed. You can undo this."
        confirmLabel="Suspend"
        onConfirm={() => {
          const u = confirm;
          setConfirm(null);
          act(u.uid, () => adminApi.suspend(u.uid, true), `${u.name || "User"} is suspended.`);
        }}
      />
    </>
  );
}
