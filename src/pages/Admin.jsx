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

const CAUTION_TAPE = {
  backgroundImage: "repeating-linear-gradient(-45deg, #fbbf24 0 14px, #0f172a 14px 28px)",
};

function greeting(hour = new Date().getHours()) {
  if (hour < 5) return "Up late";
  if (hour < 12) return "Morning";
  if (hour < 18) return "Afternoon";
  return "Evening";
}

/** The dark "control room" header that makes it obvious you're on the admin side. */
function AdminBanner({ user }) {
  const name = (user?.displayName || user?.name || "").trim().split(/\s+/)[0] || "boss";
  return (
    <header className="overflow-hidden rounded-3xl bg-ink text-white shadow-lg">
      <div className="h-3" style={CAUTION_TAPE} aria-hidden="true" />
      <div className="flex flex-wrap items-end justify-between gap-6 px-6 py-7 sm:px-8">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.2em] text-amber-300">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            Admin mode
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            {greeting()}, {name}. 🛠️
          </h1>
          <p className="mt-1 text-slate-300">You have the keys. Keep an eye on the site, its reviews and its data.</p>
        </div>
        <p className="font-mono text-xs text-slate-400">changes here are real · be nice</p>
      </div>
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
      <AdminBanner user={user} />

      <nav
        aria-label="Admin sections"
        className="mt-6 inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-ink/15 bg-white p-1 shadow-sm"
      >
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-current={tab.key === active.key ? "page" : undefined}
            onClick={() => setParams(tab.key === "overview" ? {} : { tab: tab.key }, { replace: true })}
            className={cn(
              "whitespace-nowrap rounded-full px-4 py-1.5 text-sm transition-colors",
              tab.key === active.key ? "bg-amber-300 font-medium text-ink" : "text-slate-600 hover:bg-canvas hover:text-ink",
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
