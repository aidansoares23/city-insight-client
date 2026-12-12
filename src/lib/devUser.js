/**
 * Local development only: sign in as a made-up user without Google, which only allows
 * the production domain. The server honours the `x-dev-user` header only when it runs
 * with DEV_AUTH_BYPASS=true, outside production, for requests from localhost.
 * Every caller checks `import.meta.env.DEV`, so none of this ships in a build.
 */
const KEY = "ci.devUser";

export const DEV_USERS = [
  { id: "dev-resident", label: "A resident" },
  { id: "dev-mover", label: "Someone thinking of moving" },
];

export function getDevUser() {
  if (!import.meta.env.DEV) return null;
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setDevUser(id) {
  if (!import.meta.env.DEV) return;
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
