# Prove API traffic came through Vercel

Status: **ready to roll out, not live.** The server half is committed on `feat/launch-prep`
and does nothing until `PROXY_SECRET` is set on Render. The Vercel half is `middleware.js`
on the client branch `feat/proxy-secret`, unpushed.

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

Vercel side (`middleware.js` on `feat/proxy-secret`): Routing Middleware that forwards
`/api/*` to Render with the header, replacing the `/api/:path*` rewrite in `vercel.json`.
It strips any visitor-supplied copy of the header, and sends none if `PROXY_SECRET` is
unset on Vercel. Local dev is unaffected (Vite's dev proxy handles `/api`).

## Rollout (order matters)

1. `openssl rand -hex 32` → add it as `PROXY_SECRET` on **Vercel** (all environments).
2. Push `feat/proxy-secret` so Vercel builds a **preview**. Check there:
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

## Checked vs. unverified

- Checked: `@vercel/functions` declares `rewrite(destination, { request: { headers } })`,
  documented as "overwrites the incoming headers to the origin request". Lint, tests and
  the Vite build pass with the middleware in place.
- Unverified until the preview: the edge runtime forwarding to an external origin with
  those headers, and Ask's NDJSON still streaming through it. If headers don't arrive,
  the middleware can `fetch()` the destination itself and return the response.

## Backstops already in place (no setup)

- First page of every city's review list is cached in memory and cleared on any
  review or reaction write, so repeated city visits cost no Firestore reads.
- Feedback has a site-wide ceiling of 200 a day on top of the per-IP limit.
