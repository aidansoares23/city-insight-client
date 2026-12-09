import { lazy, Suspense } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/auth/authContext";
import { usePageTitle } from "@/hooks/usePageTitle";
import { Loading } from "@/components/ui/Loading.jsx";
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

/** Admin tools. Shown only to allowlisted accounts; the server enforces it on every call. */
export default function Admin() {
  usePageTitle("Admin");
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const active = TABS.find((t) => t.key === params.get("tab")) ?? TABS[0];

  if (!user?.isAdmin) {
    return (
      <div className="mx-auto max-w-md py-24 text-center">
        <h1 className="text-2xl font-semibold text-ink">Nothing to see here</h1>
        <p className="mt-2 text-slate-500">This page is for site admins.</p>
      </div>
    );
  }

  return (
    <div className="pb-16 pt-2">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-ink sm:text-4xl">Admin</h1>
          <p className="mt-1 text-slate-500">Keep an eye on the site, its reviews and its data.</p>
        </div>
      </header>

      <nav
        aria-label="Admin sections"
        className="mt-6 inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-white p-1"
      >
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-current={tab.key === active.key ? "page" : undefined}
            onClick={() => setParams(tab.key === "overview" ? {} : { tab: tab.key }, { replace: true })}
            className={cn(
              "whitespace-nowrap rounded-full px-4 py-1.5 text-sm transition-colors",
              tab.key === active.key ? "bg-ink text-white" : "text-slate-600 hover:bg-canvas hover:text-ink",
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
