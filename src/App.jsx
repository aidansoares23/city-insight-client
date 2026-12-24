import { lazy, Suspense } from "react";
import { Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import Layout from "./components/layout/Layout";
import { useApiStatus } from "./hooks/useApiStatus";
import ApiOverlay from "./components/layout/ApiOverlay";
import { retryWakeNow } from "./services/api";
import { loginState } from "@/lib/routing";
import { useAuth } from "./auth/authContext";
import { Loading } from "./components/ui/Loading.jsx";
import { isCitySlug } from "./lib/apiPath";

const Home = lazy(() => import("./pages/Home"));
const Cities = lazy(() => import("./pages/Cities"));
const CityDetail = lazy(() => import("./pages/CityDetail"));
const Login = lazy(() => import("./pages/Login"));
const Account = lazy(() => import("./pages/Account"));
const ReviewEditor = lazy(() => import("./pages/ReviewEditor"));
const Methodology = lazy(() => import("./pages/Methodology"));
const Compare = lazy(() => import("./pages/Compare"));
const AiQuery = lazy(() => import("./pages/AiQuery"));
const Quiz = lazy(() => import("./pages/Quiz"));
const NotFound = lazy(() => import("./pages/NotFound"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const Terms = lazy(() => import("./pages/Terms"));
const Admin = lazy(() => import("./pages/Admin"));
const YourCity = lazy(() => import("./pages/YourCity"));
const Plan = lazy(() => import("./pages/Plan"));
const PlanView = lazy(() => import("./pages/PlanView"));

/** Route guard that redirects unauthenticated users to `/login`, preserving the intended path in router state. */
function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return null;

  return user ? (
    children
  ) : (
    <Navigate
      to="/login"
      replace
      state={loginState(location)}
    />
  );
}

/** Shows Not Found for a malformed :slug, so a crafted URL never reaches a city page's API calls. */
function ValidCitySlug({ children }) {
  const { slug } = useParams();
  return isCitySlug(slug) ? children : <NotFound />;
}

/** "Try again" on the down notice: re-check, and reload so pages refetch their data. */
async function retryAndReload() {
  if (await retryWakeNow()) window.location.reload();
}

export default function App() {
  const { status, message } = useApiStatus();

  return (
    <div>
      <ApiOverlay
        show={status === "waking" || status === "down"}
        variant={status === "down" ? "down" : "waking"}
        onRetry={retryAndReload}
      />

      {status === "rate-limited" && (
        <div
          role="alert"
          className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-800 shadow-md"
        >
          {message || "Too many requests. Please slow down."}
        </div>
      )}

      <Suspense fallback={<Loading variant="page" />}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/cities" element={<Cities />} />
            <Route
              path="/cities/:slug"
              element={
                <ValidCitySlug>
                  <CityDetail />
                </ValidCitySlug>
              }
            />
            <Route path="/methodology" element={<Methodology />} />
            <Route path="/compare" element={<Compare />} />
            <Route path="/ask" element={<AiQuery />} />
            <Route path="/quiz" element={<Quiz />} />
            <Route path="/your-city" element={<YourCity />} />
            <Route path="/plan" element={<Plan />} />
            <Route
              path="/plans/:id"
              element={
                <RequireAuth>
                  <PlanView />
                </RequireAuth>
              }
            />

            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<Terms />} />

            <Route path="/login" element={<Login />} />

            <Route
              path="/account"
              element={
                <RequireAuth>
                  <Account />
                </RequireAuth>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireAuth>
                  <Admin />
                </RequireAuth>
              }
            />
            <Route
              path="/cities/:slug/review"
              element={
                <ValidCitySlug>
                  <RequireAuth>
                    <ReviewEditor />
                  </RequireAuth>
                </ValidCitySlug>
              }
            />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <Analytics />
    </div>
  );
}
