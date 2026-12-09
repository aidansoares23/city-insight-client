import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "@/services/api";
import { useAuth } from "@/auth/authContext";
import { WEIGHT_KEYS } from "@/lib/personalFit";

const STORAGE_KEY = "ci.livabilityWeights";
const WeightsContext = createContext(null);

function readLocal() {
  try {
    const w = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return w && WEIGHT_KEYS.every((k) => Number.isFinite(Number(w[k]))) ? w : null;
  } catch {
    return null;
  }
}

function writeLocal(weights) {
  try {
    if (weights) localStorage.setItem(STORAGE_KEY, JSON.stringify(weights));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private mode or storage full: the weights just won't outlast the tab.
  }
}

const putWeights = (weights) =>
  api.put("/me/livability-weights", { weights }).then((r) => r.data?.livabilityWeights ?? null);

/**
 * A person's livability priorities, or null for the site's balanced score.
 * Signed in, they live on the account; signed out, in this browser. Signing in with
 * browser weights and none on the account moves them to the account.
 */
export function LivabilityWeightsProvider({ children }) {
  const { user } = useAuth();
  const [localWeights, setLocalWeights] = useState(readLocal);
  // What this tab last saved for a user, so it shows before /me is fetched again.
  const [saved, setSaved] = useState(null); // { uid, weights }

  const uid = user?.uid ?? user?.sub ?? null;
  const weights = uid
    ? saved?.uid === uid
      ? saved.weights
      : (user.livabilityWeights ?? null)
    : localWeights;

  // Carry browser weights over on sign-in.
  const accountHasWeights = Boolean(user?.livabilityWeights);
  useEffect(() => {
    if (!uid || accountHasWeights || !localWeights) return;
    let alive = true;
    putWeights(localWeights)
      .then((w) => {
        writeLocal(null);
        if (!alive) return;
        setLocalWeights(null);
        setSaved({ uid, weights: w });
      })
      .catch(() => {}); // stays in the browser; the next sign-in tries again
    return () => {
      alive = false;
    };
  }, [uid, accountHasWeights, localWeights]);

  /** Saves new priorities (null resets to balanced). Resolves when stored. */
  const setWeights = useCallback(
    async (next) => {
      if (uid) {
        const stored = await putWeights(next);
        setSaved({ uid, weights: stored });
      } else {
        writeLocal(next);
        setLocalWeights(next);
      }
    },
    [uid],
  );

  const value = useMemo(() => ({ weights, setWeights, signedIn: Boolean(uid) }), [weights, setWeights, uid]);
  return <WeightsContext.Provider value={value}>{children}</WeightsContext.Provider>;
}

/** { weights, setWeights, signedIn }; weights is null when the person hasn't set any. */
export function useLivabilityWeights() {
  const ctx = useContext(WeightsContext);
  if (!ctx) throw new Error("useLivabilityWeights must be used inside <LivabilityWeightsProvider>");
  return ctx;
}
