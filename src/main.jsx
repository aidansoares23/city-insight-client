import "./styles/theme.css";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { AuthProvider } from "./auth/authContext";
import { LivabilityWeightsProvider } from "./auth/livabilityWeights";
import ErrorBoundary from "./components/layout/ErrorBoundary";
import { serverWake } from "./services/api";
import { reloadOnceForStaleChunk } from "./lib/staleChunk";

// A tab opened before a deploy asks for chunks the new build replaced. Vite reports
// that here; reload once to pick up the new build instead of showing an error.
window.addEventListener("vite:preloadError", (event) => {
  if (reloadOnceForStaleChunk()) event.preventDefault();
});

// Start waking the API right away, on every route, before React renders.
// The free Render backend sleeps when idle; this gives it a head start.
serverWake.start();

ReactDOM.createRoot(document.getElementById("root")).render(
  <ErrorBoundary>
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
      <AuthProvider>
        <LivabilityWeightsProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </LivabilityWeightsProvider>
      </AuthProvider>
    </GoogleOAuthProvider>
  </ErrorBoundary>,
);
