/** Error code for a login the server accepted but whose session cookie the browser didn't keep. */
export const COOKIES_BLOCKED = "COOKIES_BLOCKED";

export const COOKIES_BLOCKED_MESSAGE =
  "Signing in needs cookies. Allow cookies for this site, then try again. Browsing works without them.";

/** The message to show for an error thrown during Google sign-in. */
export function signInErrorMessage(err) {
  if (err?.code === COOKIES_BLOCKED) return COOKIES_BLOCKED_MESSAGE;
  return "Sign-in failed. Please try again.";
}

/** True when the browser reports that cookies are turned off entirely. */
export function cookiesDisabled(nav = globalThis.navigator) {
  return nav?.cookieEnabled === false;
}
