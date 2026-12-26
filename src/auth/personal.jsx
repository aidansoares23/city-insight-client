import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "@/services/api";
import { useAuth } from "@/auth/authContext";
import { parseInterests } from "@/lib/interests";

const HOME_KEY = "ci.yourCity";
const INTERESTS_KEY = "ci.interests";
const PersonalContext = createContext(null);

function read(key, parse) {
  try {
    return parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Private mode: it lasts for this visit only.
  }
}

const readHome = () => read(HOME_KEY, (v) => v || null);
const readInterests = () => read(INTERESTS_KEY, (v) => (v ? parseInterests(JSON.parse(v)) : null));

const putHome = (slug) => api.put("/me/home-city", { slug }).then((r) => r.data?.homeCity ?? null);
const putInterests = (interests) => api.put("/me/interests", { interests }).then((r) => parseInterests(r.data?.interests) ?? []);

/**
 * The person's home city, interests and new-answer count. Signed in, they live on the
 * account (and come with /me, so no extra request); signed out, home city and interests
 * live in this browser. Signing in moves browser values to an account that has none.
 */
export function PersonalProvider({ children }) {
  const { user } = useAuth();
  const uid = user?.uid ?? user?.sub ?? null;
  const [local, setLocal] = useState(() => ({ homeCity: readHome(), interests: readInterests() }));
  // What this tab last saved for a user, so changes show before /me is fetched again.
  const [saved, setSaved] = useState({ uid: null });
  const [seenAnswers, setSeenAnswers] = useState(null); // uid whose answers were marked seen

  const mine = saved.uid === uid ? saved : {};
  const homeCity = uid ? ("homeCity" in mine ? mine.homeCity : user.homeCity ?? null) : local.homeCity;
  const savedInterests = "interests" in mine ? mine.interests : undefined;
  const accountInterests = user?.interests;
  const interests = useMemo(
    () => (uid ? savedInterests ?? parseInterests(accountInterests) ?? [] : local.interests ?? []),
    [uid, savedInterests, accountInterests, local.interests],
  );
  const unreadAnswers = uid && seenAnswers !== uid ? Number(user.unreadAnswers ?? 0) : 0;

  // Carry browser values over on sign-in, when the account has none.
  const accountHasHome = Boolean(user?.homeCity);
  const accountHasInterests = Array.isArray(user?.interests);
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    if (!accountHasHome && local.homeCity) {
      putHome(local.homeCity)
        .then((h) => alive && setSaved((s) => ({ ...(s.uid === uid ? s : {}), uid, homeCity: h })))
        .catch(() => {});
    }
    if (!accountHasInterests && local.interests?.length) {
      putInterests(local.interests)
        .then((i) => alive && setSaved((s) => ({ ...(s.uid === uid ? s : {}), uid, interests: i })))
        .catch(() => {});
    }
    return () => {
      alive = false;
    };
  }, [uid, accountHasHome, accountHasInterests, local.homeCity, local.interests]);

  const setHomeCity = useCallback(
    async (slug) => {
      write(HOME_KEY, slug);
      setLocal((l) => ({ ...l, homeCity: slug }));
      if (uid) {
        const h = await putHome(slug);
        setSaved((s) => ({ ...(s.uid === uid ? s : {}), uid, homeCity: h }));
      }
    },
    [uid],
  );

  const setInterests = useCallback(
    async (next) => {
      write(INTERESTS_KEY, JSON.stringify(next));
      setLocal((l) => ({ ...l, interests: next }));
      if (uid) {
        const i = await putInterests(next);
        setSaved((s) => ({ ...(s.uid === uid ? s : {}), uid, interests: i }));
      }
    },
    [uid],
  );

  const markAnswersSeen = useCallback(async () => {
    if (!uid || !Number(user?.unreadAnswers)) return;
    setSeenAnswers(uid);
    await api.post("/me/questions/seen").catch(() => {});
  }, [uid, user?.unreadAnswers]);

  const value = useMemo(
    () => ({ homeCity, setHomeCity, interests, setInterests, unreadAnswers, markAnswersSeen, signedIn: Boolean(uid) }),
    [homeCity, setHomeCity, interests, setInterests, unreadAnswers, markAnswersSeen, uid],
  );
  return <PersonalContext.Provider value={value}>{children}</PersonalContext.Provider>;
}

/** `{ homeCity, setHomeCity, interests, setInterests, unreadAnswers, markAnswersSeen, signedIn }`. */
export function usePersonal() {
  const ctx = useContext(PersonalContext);
  if (!ctx) throw new Error("usePersonal must be used inside <PersonalProvider>");
  return ctx;
}
