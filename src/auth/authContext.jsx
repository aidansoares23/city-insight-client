import { setDevUser } from "@/lib/devUser";
import {
  createContext,
  useContext,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import api from "../services/api";
import { clearAskSession } from "@/lib/askSession";
import { COOKIES_BLOCKED } from "@/lib/signInErrors";

const AuthContext = createContext(null);

/** Context provider that manages the session user state and exposes auth methods to the component tree. */
export function AuthProvider({ children }) {
  const [sessionUser, setSessionUser] = useState(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  // Guards against setting state after unmount (or after a newer request finishes).
  const didUnmountRef = useRef(false);

  /**
   * Fetches the current session user from `/api/me` and updates state.
   * Session is stored in an httpOnly cookie JS can’t read, so this endpoint is the
   * only way to know who is logged in. Fail-closed: any error except 401 still
   * clears the user to avoid leaving stale auth state.
   */
  const refreshSessionUser = useCallback(async () => {
    try {
      const response = await api.get("/me");
      const rawUser = response.data?.user ?? null;
      // isAdmin only shows the admin link; the server checks every admin request itself.
      const userFromServer = rawUser ? { ...rawUser, isAdmin: response.data?.isAdmin === true } : null;

      if (!didUnmountRef.current) setSessionUser(userFromServer);
      return userFromServer;
    } catch (err) {
      if (!didUnmountRef.current) setSessionUser(null);

      if (err?.response?.status === 401) return null;
      throw err;
    }
  }, []);

  useEffect(() => {
    didUnmountRef.current = false;

    (async () => {
      try {
        await refreshSessionUser();
      } catch {
        // Non-401 errors are already fail-closed inside refreshSessionUser.
        // Swallow here so bootstrapping always finishes.
      } finally {
        if (!didUnmountRef.current) setIsBootstrapping(false);
      }
    })();

    return () => {
      didUnmountRef.current = true;
    };
  }, [refreshSessionUser]);

  /**
   * Exchanges a Google ID token for a server session, then refreshes the session user.
   * If the server accepted the login but `/me` still says signed out, the browser
   * dropped the session cookie (cookies blocked), so throw COOKIES_BLOCKED.
   */
  const loginWithGoogleIdToken = useCallback(async (googleIdToken) => {
    // A leftover local dev sign-in would be sent with every request and win over this session.
    if (import.meta.env.DEV) setDevUser(null);
    const res = await api.post("/auth/login", { idToken: googleIdToken });
    const user = await refreshSessionUser();
    if (!user) throw Object.assign(new Error("Session cookie was not kept"), { code: COOKIES_BLOCKED });
    return res.data;
  }, [refreshSessionUser]);

  /** Clears the server-side session cookie and resets local session state to null. */
  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      if (import.meta.env.DEV) setDevUser(null);
      clearAskSession();
      if (!didUnmountRef.current) setSessionUser(null);
    }
  }, []);

  /** Ends every session for this account (all devices), including this one. */
  const logoutEverywhere = useCallback(async () => {
    await api.post("/auth/logout-all");
    clearAskSession();
    if (!didUnmountRef.current) setSessionUser(null);
  }, []);

  const authValue = useMemo(
    () => ({
      user: sessionUser,
      loading: isBootstrapping,
      loginWithGoogleIdToken,
      logout,
      logoutEverywhere,
      refreshSessionUser,
    }),
    [sessionUser, isBootstrapping, loginWithGoogleIdToken, logout, logoutEverywhere, refreshSessionUser],
  );

  return (
    <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>
  );
}

/** Returns the auth context value; throws if called outside of `<AuthProvider>`. */
export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside <AuthProvider>");
  return auth;
}
