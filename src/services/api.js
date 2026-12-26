import axios from "axios";
import { setApiStatus } from "@/state/apiStatus";
import { createServerWake, GATEWAY_STATUSES } from "@/services/serverWake";
import { addRefToAxiosError } from "@/lib/supportRef";
import { getDevUser } from "@/lib/devUser";

const api = axios.create({
  baseURL: "/api",
  timeout: 15000,
  withCredentials: true,
});

// CSRF-lite header required by the backend for state-changing requests.
api.defaults.headers.common["X-Requested-With"] = "XMLHttpRequest";

/** Shared wake-up controller for the Render free-tier backend (see serverWake.js). */
export const serverWake = createServerWake({
  healthUrl: "/api/health",
  setStatus: setApiStatus,
});

const IDEMPOTENT_METHODS = new Set(["get", "head", "options", "put", "delete"]);

/** True if an axios error means the server never answered (asleep, booting, or unreachable). */
function looksLikeColdStart(err) {
  if (axios.isCancel(err) || err.code === "ERR_CANCELED") return false;
  const status = err.response?.status;
  return !status || GATEWAY_STATUSES.has(status);
}

/**
 * Whether a failed request is safe to send again after the server wakes.
 * Idempotent methods always are. POST/PATCH only when we know the request never
 * reached the app (gateway error or connection failure) — never after a timeout,
 * because a slow-but-awake server may already have processed it (e.g. an AI query).
 */
function canRetry(config, err) {
  const method = String(config?.method || "get").toLowerCase();
  if (IDEMPOTENT_METHODS.has(method)) return true;
  if (GATEWAY_STATUSES.has(err.response?.status)) return true;
  return !err.response && err.code !== "ECONNABORTED";
}

// Requests wait for an in-flight wake instead of each timing out separately.
api.interceptors.request.use(async (config) => {
  await serverWake.beforeRequest();
  if (import.meta.env.DEV) {
    const devUser = getDevUser();
    if (devUser) config.headers["x-dev-user"] = devUser;
  }
  return config;
});

let rateLimitTimer = null;

api.interceptors.response.use(
  (res) => {
    serverWake.markContact();
    return res;
  },
  async (error) => {
    const original = error.config;

    if (!looksLikeColdStart(error)) {
      // The server answered (even if with an error), so it's awake.
      if (error.response) serverWake.markContact();
      // Server failures get a short "ref" from the request id, for bug reports.
      addRefToAxiosError(error);

      // `background: true` marks a request the visitor didn't ask for: no message if it's refused.
      if (error.response?.status === 429 && !original?.background) {
        const retryAfter = parseInt(error.response.headers["retry-after"] || "60", 10);
        setApiStatus({
          status: "rate-limited",
          message: `Too many requests. Please wait ${retryAfter} seconds before trying again.`,
        });
        clearTimeout(rateLimitTimer);
        rateLimitTimer = setTimeout(() => {
          setApiStatus({ status: "ok", message: "" });
          rateLimitTimer = null;
        }, retryAfter * 1000);
      }
      return Promise.reject(error);
    }

    const ok = await serverWake.ensureAwake({ force: true });
    if (!ok || !original || original._wakeRetried || !canRetry(original, error)) {
      return Promise.reject(error);
    }

    original._wakeRetried = true;
    return api(original);
  },
);

/** Manually re-checks the server (e.g. from the "Try again" button). Resolves true if it's up. */
export function retryWakeNow() {
  return serverWake.ensureAwake({ force: true });
}

export default api;
