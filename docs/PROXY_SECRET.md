# Draft: prove API traffic came through Vercel

Status: **draft, not live.** The server half is in place but does nothing until
`PROXY_SECRET` is set on Render. The Vercel half below is not in the repo as a live file.

## The problem

Rate limits key on the visitor's IP. Behind Vercel → Cloudflare → Render, the server
reads it from `X-Forwarded-For` whenever `x-vercel-id` is present
(`city-insight-server/src/middleware/rateLimiter.js`). Anyone calling
`city-insight-server.onrender.com` directly can send both headers with a new fake IP
on every request and skip every per-IP limit. On the free Firestore plan (50k reads a
day) that is enough to use up the quota and take the site down.

## The fix

Vercel adds a secret header to every `/api` request it forwards. The server only
believes `X-Forwarded-For` when that header matches. Direct callers fall back to
`CF-Connecting-IP`, their real address, so their limits hold.

Server side (done, in `rateLimiter.js` `fromOurProxy()`):
- `PROXY_SECRET` unset: same behavior as today.
- `PROXY_SECRET` set: `X-Forwarded-For` is trusted only when `X-CI-Proxy-Secret`
  matches (compared with `timingSafeEqual`).

Vercel side (draft): Routing Middleware at the client repo root, `middleware.js`.
It replaces the `/api/:path*` rewrite in `vercel.json`.

```js
// middleware.js (client repo root). Needs: npm i @vercel/functions
import { rewrite } from "@vercel/functions";

export const config = { matcher: "/api/:path*" };

const API_ORIGIN = "https://city-insight-server.onrender.com";

export default function middleware(request) {
  const url = new URL(request.url);
  const headers = new Headers(request.headers);
  // Overwrite, never append: a visitor must not be able to supply this header.
  headers.set("x-ci-proxy-secret", process.env.PROXY_SECRET ?? "");
  return rewrite(new URL(url.pathname + url.search, API_ORIGIN), { request: { headers } });
}
```

## Rollout (order matters)

1. `openssl rand -hex 32` → add it as `PROXY_SECRET` on **Vercel** (all environments).
2. Add `middleware.js`, remove the `/api/:path*` entry from `vercel.json`, deploy to a
   **preview** first. Check there:
   - sign in, post a review, react, delete a reaction (cookies + CSRF header pass through);
   - an Ask answer streams in pieces, not all at once (NDJSON isn't buffered);
   - `/api/health` answers.
3. Promote to production. Nothing changes yet: the server ignores the header.
4. Set the same `PROXY_SECRET` on **Render** and redeploy. From now on, forged headers
   no longer work.
5. Check: call `curl -si -H 'x-vercel-id: x' -H "x-forwarded-for: 1.2.3.$RANDOM" https://city-insight-server.onrender.com/api/cities`
   a few times. The `RateLimit` header's remaining count should keep dropping even
   though the fake IP changes each call. Before step 4 it resets every time.

Setting Render before Vercel (step 4 before 3) would put every real visitor on
Vercel's shared egress IPs, so they'd all share one rate limit. Do it in this order.

## Unverified

- That `rewrite()` from `@vercel/functions` passes modified request headers to an
  external destination. That's what the docs describe, but confirm on the preview (step 2). If
  it doesn't, the middleware can `fetch()` the destination itself and return the
  response, at the cost of Edge streaming limits on long Ask answers.

## Backstops already in place (no setup)

- First page of every city's review list is cached in memory and cleared on any
  review or reaction write, so repeated city visits cost no Firestore reads.
- Feedback has a site-wide ceiling of 200 a day on top of the per-IP limit.
