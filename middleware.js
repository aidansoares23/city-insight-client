import { rewrite } from "@vercel/functions";

/**
 * Vercel Routing Middleware: forwards /api/* to the Render API with a shared secret
 * (X-CI-Proxy-Secret), so the server can tell real visitor traffic from direct callers
 * forging Vercel's headers. Replaces the /api rewrite that used to live in vercel.json.
 * Rollout and why: docs/PROXY_SECRET.md.
 */
export const config = { matcher: "/api/:path*" };

const API_ORIGIN = "https://city-insight-server.onrender.com";

export default function middleware(request) {
  const url = new URL(request.url);
  const headers = new Headers(request.headers);
  // Overwrite, never append: a visitor must not be able to supply this header.
  headers.delete("x-ci-proxy-secret");
  if (process.env.PROXY_SECRET) headers.set("x-ci-proxy-secret", process.env.PROXY_SECRET);
  return rewrite(new URL(url.pathname + url.search, API_ORIGIN), {
    request: { headers },
    // Lets Vercel's CDN keep responses the API marks shareable (Vercel-CDN-Cache-Control:
    // public city data only). Projects created before April 2026 must opt in to caching
    // external rewrites. Responses without that header are never cached.
    headers: { "x-vercel-enable-rewrite-caching": "1" },
  });
}
