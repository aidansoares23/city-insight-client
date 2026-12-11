import { lazy, Suspense, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "@/auth/authContext";
import { usePageTitle } from "@/hooks/usePageTitle";
import { Loading } from "@/components/ui/Loading.jsx";
import { buttonVariants } from "@/components/ui/Button.jsx";
import { cn } from "@/utils/utils";

const Overview = lazy(() => import("@/components/admin/AdminOverview"));
const Reviews = lazy(() => import("@/components/admin/AdminReviews"));
const DataTools = lazy(() => import("@/components/admin/AdminData"));
const Users = lazy(() => import("@/components/admin/AdminUsers"));
const History = lazy(() => import("@/components/admin/AdminHistory"));

const TABS = [
  { key: "overview", label: "Overview", Component: Overview },
  { key: "reviews", label: "Reviews", Component: Reviews },
  { key: "data", label: "Data", Component: DataTools },
  { key: "history", label: "History", Component: History },
  { key: "users", label: "Users", Component: Users },
];

/** What a signed-in visitor sees here if they aren't an admin; one quip, picked once per visit. */
const QUIPS = [
  { title: "Nice try, {name}.", body: "This door is for admins. You are, sadly, not on the list." },
  { title: "Whoa there, {name}.", body: "Bold of you to type /admin. Bolder still to expect it to work." },
  { title: "Not today, {name}.", body: "The admin page has seen your request and politely declined." },
  { title: "{name}. Really?", body: "You found the secret door. It is locked. It was always locked." },
  { title: "Access denied, {name}.", body: "No amount of refreshing will make you an admin. We checked." },
];

function NotAnAdmin({ user }) {
  const [quip] = useState(() => QUIPS[Math.floor(Math.random() * QUIPS.length)]);
  const name = (user?.displayName || user?.name || "").trim().split(/\s+/)[0] || "friend";
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <p className="text-5xl" aria-hidden="true">🙅</p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-ink">{quip.title.replace("{name}", name)}</h1>
      <p className="mt-3 text-slate-600">{quip.body}</p>
      <p className="mt-1 text-sm text-slate-400">(The server checks too, so poking around won't help.)</p>
      <Link to="/cities" className={cn(buttonVariants({ variant: "primary" }), "mt-8")}>
        Fine, back to the cities
      </Link>
    </div>
  );
}

/** Plain console header: says you're in admin, as whom, and against which environment. */
function AdminHeader({ user }) {
  const env = import.meta.env.PROD ? "production" : "local";
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <div className="flex items-center gap-3">
        <span className="rounded bg-ink px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider text-white">
          Admin
        </span>
        <h1 className="text-2xl font-semibold text-ink">Site console</h1>
      </div>
      <p className="font-mono text-xs text-slate-500">
        {user?.email} · {env}
      </p>
    </header>
  );
}

/** Admin tools. Shown only to allowlisted accounts; the server enforces it on every call. */
export default function Admin() {
  usePageTitle("Admin");
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const active = TABS.find((t) => t.key === params.get("tab")) ?? TABS[0];

  if (!user?.isAdmin) return <NotAnAdmin user={user} />;

  return (
    <div className="pb-16 pt-2">
      <AdminHeader user={user} />

      <nav aria-label="Admin sections" className="mt-5 flex gap-6 overflow-x-auto border-b border-line">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-current={tab.key === active.key ? "page" : undefined}
            onClick={() => setParams(tab.key === "overview" ? {} : { tab: tab.key }, { replace: true })}
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 pb-2.5 text-sm transition-colors",
              tab.key === active.key
                ? "border-ink font-medium text-ink"
                : "border-transparent text-slate-500 hover:text-ink",
            )}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="mt-8">
        <Suspense fallback={<Loading />}>
          <active.Component />
        </Suspense>
      </div>
    </div>
  );
}
