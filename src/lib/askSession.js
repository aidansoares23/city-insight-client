/** Where the open Ask chat's id is kept for this tab. */
export const ASK_SESSION_KEY = "ci_ai_session_id";

/** Forgets the open Ask chat (on sign-out, so the next person in this tab starts fresh). */
export function clearAskSession() {
  try {
    sessionStorage.removeItem(ASK_SESSION_KEY);
  } catch {
    // Storage can be unavailable (private mode); nothing to clear then.
  }
}
