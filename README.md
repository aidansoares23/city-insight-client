# City Insight — Client

A React SPA for exploring and comparing California cities using objective metrics and community reviews.

**Live app:** https://city-insight-client.vercel.app/

The API is `city-insight-server` (its README has the endpoints, Firestore collections and data pipelines; `docs/SECURITY.md` there covers both repos). Docs in this repo: [`docs/PROXY_SECRET.md`](docs/PROXY_SECRET.md).

**Keeping this current:** when you add a page, route, env var or `src/lib` module, or change how the app reaches the API, update the matching section here in the same PR.

---

## Table of Contents

- [What it does](#what-it-does)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [How to run locally](#how-to-run-locally)
- [Environment variables](#environment-variables)
- [Routing](#routing)
- [How the app reaches the API](#how-the-app-reaches-the-api)
- [Authentication flow](#authentication-flow)
- [Server restarts and outages](#server-restarts-and-outages)
- [Error reporting and analytics](#error-reporting-and-analytics)
- [Testing](#testing)
- [Linting](#linting)

---

## What it does

- **Explore** (`/cities`) — California by region (Bay Area, Central Coast, ...) with photo cards for every city (Wikimedia Commons photos, credited; a drawn skyline where there is none), a livability pill, search by name, sort chips, and a map view
- **City pages** — an at-a-glance opening (livability, or "Your fit" when priorities are set), an AI summary in words, "What it's like" traits (weather, getting around, the coast), the numbers, photos, a Leaflet map, things to do from OpenStreetMap, and "What locals say" (reviews with paging and reactions)
- **Write reviews** — authenticated users rate cities 1–10 across safety, affordability, walkability, and cleanliness; an overall score is derived automatically
- **Review reactions** — authenticated users can react to reviews as `helpful`, `agree`, or `disagree`; reactions update optimistically with rollback on error
- **Favorites** — authenticated users can save cities to a personal favorites list, accessible from the account page
- **Compare cities** — 2–4 cities side by side: radar chart, metric table with per-row winners, traits, and "What rent would take" (real rent and income only); shareable via URL (`?a=slug&b=slug&c=…&d=…`)
- **City Match** (`/quiz`) — six quick questions (rent budget, ocean, weather, walkable / quiet / big city, plus two trade-offs); cities are compared by percentile in the browser (`src/lib/cityMatch.js`), with at most two results per region, reasons and catches for each, and a stretch pick. The answers also set "Your fit"
- **Your fit** — personal livability priorities (reviews, safety, affordability, air, climate) set from City Match or the Account sliders; signed-out visitors keep them in the browser, signed-in ones on their account. Explore and city pages show the personal score next to the balanced one (`src/lib/personalFit.js`)
- **Ask** — natural-language questions about the cities (e.g. "Which city is the safest?"), answered by Claude from the site's data; answers stream in as they are written with progress steps and a Stop button; multi-turn follow-ups; **past chats** listed on the start screen (reopen or delete) and in a "Past chats" menu inside a conversation; referenced-city chips and a compare shortcut; shown while the server's Ask switch is on (admin page); signed-out users see an in-page sign-in prompt
- **Account page** — view, edit, and delete your own reviews across all cities; manage your saved favorites; sign out on every device at once; option to delete your account entirely
- **Google OAuth** — sign in via Google; auth is backed by an httpOnly session cookie with no tokens in localStorage
- **Send feedback** — footer link opening a dialog: a message, optional details (kind, impact, steps, device info only if ticked) and optional contact
- **How it works** (`/methodology`) — how every score is calculated, an interactive livability calculator that mirrors the server's v6 formula and loads the live ranges from `/api/livability/norms`, data sources, and photo credits
- **Admin** (`/admin`, allowlisted accounts only) — Overview (AI switches for Ask and city summaries, activity, AI spend, data freshness, server errors, browser errors, feedback, admin actions); Reviews (hide, restore, delete); Data (dry-run-first livability recompute, Census/FBI/air re-sync for one city, rewrite a summary, refresh things to do); History (what each data sync changed); Users (Ask usage, quota reset, suspension)
- **Privacy and terms** (`/privacy`, `/terms`) — plain-language policy; keep it in step with what the server stores

---

## Tech stack

| Layer         | Technology                                                        |
| ------------- | ----------------------------------------------------------------- |
| Framework     | React 19 + Vite 7                                                 |
| Routing       | React Router v7                                                   |
| Styling       | Tailwind CSS v4 + @tailwindcss/typography                         |
| UI primitives | Radix UI + shadcn/ui components                                   |
| Charts        | Recharts                                                          |
| Maps          | Leaflet + React Leaflet                                           |
| HTTP client   | Axios                                                             |
| Auth          | Google OAuth (`@react-oauth/google`) + server-side session cookie |
| Markdown      | react-markdown + remark-gfm (AI response rendering)               |
| Icons         | Lucide React                                                      |
| Class utils   | clsx + tailwind-merge                                             |
| Testing       | Vitest                                                            |

---

## Project structure

```
middleware.js                 # Vercel Routing Middleware: /api/* -> Render, adds the proxy secret, opts in to CDN caching
vercel.json                   # Security headers (CSP etc.), the SPA fallback to index.html, no deploys for Dependabot branches
scripts/optimize-images.js    # npm run optimize-images: resizes city photos
scripts/make-banner-photos.mjs  # npm run banner-photos: phone-sized banner for new cities (-- --all after replacing a photo)
docs/PROXY_SECRET.md          # Why and how the proxy secret was rolled out
public/city-photos/, site-photos/  # Self-hosted Commons photos (credits in src/lib/city-photos.js, site-photos.js)
src/
├── App.jsx                   # Routes (lazy pages), auth guards, Vercel Analytics
├── main.jsx                  # Entry: providers, stale-chunk reload, error reporting, server wake
├── auth/
│   ├── authContext.jsx       # AuthContext + useAuth (Google login, session bootstrap)
│   └── livabilityWeights.jsx # "Your fit" priorities: browser storage, synced to the account when signed in
├── services/
│   ├── api.js                # Axios instance, CSRF header, waits for a restarting server
│   ├── askStream.js          # Streams Ask answers (NDJSON over fetch)
│   └── serverWake.js         # Notices when the server is unreachable and when it's back
├── state/apiStatus.jsx       # Global API status (ok / waking / down / rate-limited)
├── hooks/
│   ├── useApiResource.js     # Load-on-deps with loading/error, ignores stale responses
│   ├── useApiStatus.jsx      # Subscribes to API status
│   ├── useCityDetailsList.js # Details for several cities (Compare slots), no refetch of loaded ones
│   ├── useCityReviews.js     # A city's reviews: first page, "show more", reactions
│   └── usePageTitle.jsx      # document.title per page
├── lib/                      # Logic with no UI; most files have a .test.js beside them
│   ├── admin.js              # Admin API calls + formatting
│   ├── apiPath.js            # apiPath`...` tagged template: every API path, each value one encoded segment
│   ├── aqi.js                # EPA AQI category label + color
│   ├── askSession.js         # The open Ask chat id in sessionStorage; cleared on sign-out
│   ├── browse.js             # Explore sorts/groups, search suggestions
│   ├── chartColors.js        # Recharts colors (matches the --chart-* tokens)
│   ├── cities.js             # prettyCityFromSlug, fetchAllCities
│   ├── city-photos.js        # Photo manifest + Commons credits (city-photo-manifest.json)
│   ├── cityMatch.js          # City Match questions, percentile scoring, region cap, reasons and catches
│   ├── datetime.js           # toDate, fmtDate, fmtDateTime, timeAgo
│   ├── errorReporting.js     # Browser errors -> POST /api/client-errors (production only)
│   ├── errors.js             # errorText: the server's message for a failed call, or a fallback
│   ├── favorites.js          # Favorites API calls
│   ├── floating-pins.js      # Decorative map pins for the home page
│   ├── format.js             # fmtMoney, fmtNum, toOutOf10, ...
│   ├── leafletIcon.js        # Leaflet marker icon fix for Vite
│   ├── livabilityNorms.js    # Calculator math mirroring the server's v6 livability formula
│   ├── maps.js               # "Open in Google Maps" links
│   ├── me.js                 # Profile and priorities API calls
│   ├── personalFit.js        # Your fit: livability re-weighted for one person (mirrors the server)
│   ├── ratings.js            # clampRating10, derivedOverall, scoreColor, scoreLabel
│   ├── reactions.js          # Reaction API calls
│   ├── regions.js            # California regions by county, north to south
│   ├── rent.js               # Rent against income from the Census numbers
│   ├── reviews.js            # Review and account-deletion API calls
│   ├── routing.js            # safeReturnTo (open-redirect prevention) + sign-in return state
│   ├── safeMarkdown.jsx      # AI text: no images, only internal links
│   ├── sanitize.js           # Strips control characters (mirrors the server's AI input sanitizing)
│   ├── signInErrors.js       # "Cookies blocked" sign-in message
│   ├── site-photos.js        # Non-city photos and their credits
│   ├── staleChunk.js         # Reload once when an old tab asks for chunks a deploy replaced
│   ├── supportRef.js         # Short "ref" from the request id on server-error messages
│   └── traits.js             # Plain-language traits: weather, getting around, the coast
├── pages/                    # Home, Cities (Explore), CityDetail, ReviewEditor, Compare, Quiz (City Match),
│                             # AiQuery (Ask), Account, Admin, Login, Methodology, PrivacyPolicy, Terms, NotFound
├── components/
│   ├── account/              # LivabilityPriorities (sliders), PrioritiesButton
│   ├── admin/                # AdminOverview, AdminReviews, AdminData, AdminHistory, AdminUsers + shared parts
│   ├── ask/                  # PastChats, PastChatsMenu
│   ├── city/                 # CityCard, CityDetailParts, CityMap, CitiesMap, CityPhotoGallery, CityRadarChart,
│   │                         # CitySearch, CostCalculator (Compare), ExploreRegions, FavoriteButton,
│   │                         # LivabilityBreakdown, PhotoCredits, CityArt, CityImage
│   ├── layout/               # Navbar, Footer, Layout, PageHero, PageNav (scroll-spy), PageSection,
│   │                         # ErrorBoundary, ApiOverlay, FeedbackDialog, BrandMark
│   ├── reviews/              # ReviewCard, ReactionBar
│   └── ui/                   # Button, Dialog, ErrorMessage, Loading, RatingSlider
├── utils/utils.js            # cn() (clsx + tailwind-merge)
└── styles/theme.css          # Theme tokens
```

---

## How to run locally

### Prerequisites

- **Node.js** >= 20.19 (Vite 7; CI uses 22)
- **npm** (or your preferred package manager)
- The **City Insight backend** running at `http://localhost:3000`

### 1. Install dependencies

```bash
cd city-insight-client
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` in the `city-insight-client/` directory and fill in your values:

```env
# Your Google OAuth client ID (required for sign-in to work)
VITE_GOOGLE_CLIENT_ID=your-google-client-id-here
```

> **Note:** In development the Vite dev server proxies `/api/*` and `/health` to `localhost:3000` (see `vite.config.js`), so cookies work on the same origin. In production, `middleware.js` forwards `/api/*` to Render (see [How the app reaches the API](#how-the-app-reaches-the-api)).

### 3. Start the dev server

```bash
npm run dev
```

The app will be available at **http://localhost:5173** (default Vite port).

### 4. Build for production

```bash
npm run build      # outputs to dist/
npm run preview    # serve the production build locally
```

---

## Environment variables

| Variable                | Required | Description                                                                                                                                                                                     |
| ----------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_GOOGLE_CLIENT_ID` | Yes      | Google OAuth 2.0 client ID. Used by `@react-oauth/google` to render the sign-in button.                                                                                                         |

> No API URL env var: the Vite dev proxy (`vite.config.js`) handles `/api` in development and `middleware.js` in production (Render's URL is in that file).
>
> Set on Vercel only (not `VITE_`, never sent to the browser): `PROXY_SECRET`, read by `middleware.js`; must match Render. Vercel also provides `VERCEL_GIT_COMMIT_SHA`, which `vite.config.js` turns into the build id on error reports.

---

## Routing

| Route                  | Page         | Auth     | Description                                                |
| ---------------------- | ------------ | -------- | ---------------------------------------------------------- |
| `/`                    | Home         | —        | Landing page with CTA                                      |
| `/cities`              | Cities       | —        | Explore: regions, search, sort chips; photos or map        |
| `/cities/:slug`        | CityDetail   | —        | Metrics, reviews, attractions, photo gallery, map          |
| `/cities/:slug/review` | ReviewEditor | Required | Create or edit a review for this city                      |
| `/compare`             | Compare      | —        | Side-by-side comparison of 2–4 cities                      |
| `/quiz`                | Quiz         | —        | City Match: six questions, matches, sets Your fit          |
| `/ask`                 | AiQuery      | — (page gate) | Ask (link hidden and page shows a notice while the server's Ask switch is off); signed-out users see an in-page sign-in prompt |
| `/login`               | Login        | —        | Google OAuth sign-in                                       |
| `/account`             | Account      | Required | Profile, reviews, favorites, sign out everywhere, account deletion |
| `/admin`               | Admin        | Required + admin | Overview, reviews, data tools, history, users (server enforces `ADMIN_EMAILS`) |
| `/methodology`         | Methodology  | —        | Data sources and scoring formulas                          |
| `/privacy`             | PrivacyPolicy | —       | Privacy policy                                             |
| `/terms`               | Terms        | —        | Terms of service                                           |
| `*`                    | NotFound     | —        | 404 page                                                   |

Protected routes redirect unauthenticated users to `/login` with a `returnTo` value in router state so they land back where they started after signing in. Unknown or malformed city slugs show Not Found. Every API path is built with `apiPath` so a slug can't change which endpoint is called.

---

## How the app reaches the API

The browser only ever calls its own origin, so the session cookie is first-party.

- **Production:** `middleware.js` (Vercel Routing Middleware, matcher `/api/:path*`) rewrites each request to the Render API and adds `X-CI-Proxy-Secret`. The server trusts the visitor IP from Vercel only when that secret is present, so rate limits can't be dodged by forging headers ([`docs/PROXY_SECRET.md`](docs/PROXY_SECRET.md)).
- **CDN caching:** the middleware also sends `x-vercel-enable-rewrite-caching: 1` (needed because this Vercel project predates April 2026). With that, Vercel caches public city responses that the server marks with `Vercel-CDN-Cache-Control` (city list, details, summary, things to do, livability ranges). Reviews and anything per-user are never cached.
- **Static files (`vercel.json`):** browsers keep `/assets/*` for a year (file names change with their content) and photos for a week, then refresh them in the background. A photo replaced under the same file name can look old to returning visitors for a week or more; give it a new name if that matters. The HTML is always re-checked, so deploys show up at once.
- **Development:** Vite's proxy sends `/api` and `/health` to `localhost:3000`.

---

## Authentication flow

1. User clicks **Continue with Google** — Google returns an ID token to the browser.
2. Frontend POSTs the token to `POST /api/auth/login`.
3. Backend verifies the token and sets an **httpOnly session cookie** (`ci_session`, 7-day expiry).
4. Frontend calls `GET /api/me` to load the user record (plus `isAdmin`, which only decides whether the Admin link shows).
5. All subsequent requests include the cookie automatically (`withCredentials: true`).
6. Logging out calls `POST /api/auth/logout`, clearing the server-side session.

State-changing requests (POST/PUT/PATCH/DELETE) also send an `X-Requested-With: XMLHttpRequest` header as a lightweight CSRF guard.

Protected routes (`/account`, `/admin`, `/cities/:slug/review`) redirect unauthenticated users to `/login` with a `returnTo` value in router state, so users land back where they started after signing in. (`/ask` handles auth inline and shows a sign-in prompt rather than redirecting.)

---

## Server restarts and outages

The backend runs on Render's Starter plan, which doesn't sleep, but it restarts on every deploy and could be unreachable for other reasons. `src/services/serverWake.js` handles that:

1. Pings `GET /api/health` as soon as the app loads, so the server starts booting while the page renders.
2. API requests wait for an in-flight wake instead of each timing out (the axios interceptor in `src/services/api.js`).
3. The "waking" overlay appears only when something is actually waiting, after a short grace period, so a warm server never flashes it. If waking fails, a "down" notice offers **Try again**.
4. Re-checks when the tab becomes visible after a long break, and sends a light heartbeat while the tab is visible.

Rate-limit responses (429) show an alert that clears after the `Retry-After` window.

After a deploy, a tab opened earlier may ask for JavaScript chunks that no longer exist. `src/lib/staleChunk.js` reloads once to pick up the new build (guarded against loops), and `/assets/*` misses return a real 404 instead of the app shell.

---

## Error reporting and analytics

- **Errors:** `src/lib/errorReporting.js` sends uncaught errors, unhandled rejections and ErrorBoundary catches to `POST /api/client-errors`. Production builds only, at most five per page load, each distinct error once. Network failures, API status errors (the server logs its own 5xx), stale chunks and browser-extension errors are skipped. A report holds the page path, message, top of the stack, where it came from and the build id. They show under Admin > Overview > Recent browser errors.
- **Analytics:** Vercel Web Analytics (`<Analytics />` in `App.jsx`): anonymous, cookieless page views. No custom events yet.
- The privacy page describes both; change it if either changes.

---

## Testing

```bash
npm run test        # run Vitest in watch mode
npm run test:run    # run once and exit
```

Unit tests live next to the files they cover (`src/lib/`, `src/services/`, `src/hooks/`): 233 tests in 22 files as of 2026-12-11. They cover the logic rather than the components: City Match scoring, Your fit, the livability calculator, rent math, Explore sorting and search, API path encoding, safe redirects, sanitizing, AI-text link and image rules, Ask streaming, server wake-up, stale-chunk reload, error reporting and review paging.

GitHub Actions (`.github/workflows/ci.yml`) runs lint, the tests and a production build on every push and pull request to `main`. Vercel also builds a preview for each pull request, except Dependabot ones (`git.deploymentEnabled` in `vercel.json`): every deployment stores a full copy of the site, about 100 MB with the city photos, and the free plan keeps 10 GB in total.

---

## Linting

```bash
npm run lint
```

Uses ESLint 9 with `eslint-plugin-react-hooks` and `eslint-plugin-react-refresh`.
