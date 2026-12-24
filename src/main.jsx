import "./styles/theme.css";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { AuthProvider } from "./auth/authContext";
import { LivabilityWeightsProvider } from "./auth/livabilityWeights";
import { PersonalProvider } from "./auth/personal";
import ErrorBoundary from "./components/layout/ErrorBoundary";
import { serverWake } from "./services/api";
import { reloadOnceForStaleChunk } from "./lib/staleChunk";
import { installGlobalErrorReporting } from "./lib/errorReporting";

// A tab opened before a deploy asks for chunks the new build replaced. Vite reports
// that here; reload once to pick up the new build instead of showing an error.
window.addEventListener("vite:preloadError", (event) => {
  if (reloadOnceForStaleChunk()) event.preventDefault();
});

// Uncaught errors and unhandled rejections go to Admin > Overview (production only).
installGlobalErrorReporting();

// Start waking the API right away, on every route, before React renders.
// After a deploy or restart this tells us as early as possible when it answers.
serverWake.start();

ReactDOM.createRoot(document.getElementById("root")).render(
  <ErrorBoundary>
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
      <AuthProvider>
        <LivabilityWeightsProvider>
          <PersonalProvider>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </PersonalProvider>
        </LivabilityWeightsProvider>
      </AuthProvider>
    </GoogleOAuthProvider>
  </ErrorBoundary>,
);
