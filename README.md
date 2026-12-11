# City Insight — Client

A React SPA for exploring and comparing California cities using objective metrics and community reviews.

**Live app:** https://city-insight-client.vercel.app/

---

## Table of Contents

- [What it does](#what-it-does)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [How to run locally](#how-to-run-locally)
- [Environment variables](#environment-variables)
- [Authentication flow](#authentication-flow)
- [Cold-start handling](#cold-start-handling)
- [Testing](#testing)
- [Linting](#linting)

---

## What it does

- **Browse cities** — photo cards for every California city (Wikimedia Commons photos, credited; a drawn skyline where there is none) with a livability pill; search by name; 12 sorts grouped by livability, safety, rent, reviews and name; toggle between photos and a map
- **City detail pages** — objective metrics (safety score, median rent, population), an interactive Leaflet map, paginated user reviews with averages, a photo gallery, a moving cost calculator, and a perception-vs-reality chart comparing community sentiment to public data
- **Write reviews** — authenticated users rate cities 1–10 across safety, affordability, walkability, and cleanliness; an overall score is derived automatically
- **Review reactions** — authenticated users can react to reviews as `helpful`, `agree`, or `disagree`; reactions update optimistically with rollback on error
- **Favorites** — authenticated users can save cities to a personal favorites list, accessible from the account page
- **Compare cities** — pick 2–4 cities side by side; see a radar chart and metric table with per-category winner highlighting; shareable via URL query params (`?a=slug&b=slug`)
- **City Match** — weighted preference quiz; adjust sliders for safety, affordability, walkability, cleanliness, and environment (0–10); server returns ranked top matches with a match percentage
- **Ask** — natural-language questions about the cities (e.g. "Which city is the safest?"), answered by Claude from the site's data; answers stream in as they are written with progress steps and a Stop button; multi-turn follow-ups; **past chats** listed on the start screen (reopen or delete) and in a "Past chats" menu inside a conversation; referenced-city chips and a compare shortcut; enabled unless `VITE_AI_ENABLED=false`; signed-out users see an in-page sign-in prompt
- **Account page** — view, edit, and delete your own reviews across all cities; manage your saved favorites; sign out on every device at once; option to delete your account entirely
- **Google OAuth** — sign in via Google; auth is backed by an httpOnly session cookie with no tokens in localStorage
- **How it works** (`/methodology`) — how every score is calculated, an interactive livability calculator that mirrors the server's v3 formula and loads the live ranges from `/api/livability/norms`, data sources, and photo credits
- **Admin** (`/admin`, allowlisted accounts only) — site overview with activity, AI spend and data freshness; review moderation (hide, restore, delete); dry-run-first livability recompute and Census/FBI re-sync for one city; users with Ask usage, quota reset and suspension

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
src/
├── App.jsx                   # Route definitions, auth guards
├── main.jsx                  # Entry point, providers
├── auth/
│   └── authContext.jsx       # AuthContext + useAuth hook (Google login, session bootstrap)
├── services/
│   ├── api.js                # Axios instance, CSRF header, waits for a waking server
│   ├── askStream.js          # Streams Ask answers (NDJSON over fetch) + tests
│   └── serverWake.js         # Wakes / keeps the Render server awake (+ tests)
├── state/
│   └── apiStatus.jsx         # Global API status atom (ok / waking / down / rate-limited)
├── hooks/
│   ├── useApiStatus.jsx      # Subscribes to API status state
│   └── usePageTitle.jsx      # Sets document.title per page
├── lib/
│   ├── admin.js              # Admin API calls + formatting helpers (+ tests)
│   ├── browse.js             # Explore sorts/groups, search suggestions, featured picks (+ tests)
│   ├── chartColors.js        # Recharts color constants (matches --chart-* theme tokens)
│   ├── cities.js             # prettyCityFromSlug, fetchAllCities
│   ├── cities.test.js
│   ├── city-photos.js        # Photo manifest + Commons credits for every city photo
│   ├── cost-estimates.js     # National average monthly cost constants for moving calculator
│   ├── datetime.js           # Date formatting (toDate, fmtDate, fmtDateTime, timeAgo)
│   ├── datetime.test.js
│   ├── favorites.js          # fetchMyFavorites, addFavorite, removeFavorite
│   ├── format.js             # Number/money/score formatters (fmtMoney, fmtNum, toOutOf10, …)
│   ├── format.test.js
│   ├── floating-pins.js      # Decorative map pins for the home page
│   ├── leafletIcon.js        # Leaflet default marker icon fix for Vite
│   ├── livabilityNorms.js    # Calculator math mirroring the server's v3 livability formula (+ tests)
│   ├── me.js                 # updateMyProfile (PATCH /me)
│   ├── ratings.js            # Rating utilities (clampRating10, derivedOverall, scoreColor, scoreLabel)
│   ├── ratings.test.js
│   ├── reactions.js          # upsertReaction, deleteReaction
│   ├── reviews.js            # fetchMyReviews, fetchMyReview, upsertMyReview, deleteMyReview, deleteMyAccount
│   ├── routing.js            # safeReturnTo — open-redirect prevention
│   ├── routing.test.js
│   ├── sanitize.js           # Strips ASCII control characters (mirrors backend AI input sanitization)
│   ├── supportRef.js         # Adds a short "ref" (from the request id) to server-error messages (+ tests)
│   ├── errors.js             # errorText: the server's message for a failed call, or a fallback
│   ├── safeMarkdown.jsx      # AI text: no images, only internal links (+ tests)
│   ├── askSession.js         # The open Ask chat id in sessionStorage; cleared on sign-out
│   └── sanitize.test.js
├── pages/
│   ├── Home.jsx              # Landing page
│   ├── Cities.jsx            # City list with search and grid/map toggle
│   ├── CityDetail.jsx        # Full city page (metrics, map, reviews, attractions, favorites)
│   ├── ReviewEditor.jsx      # Create / edit a review (protected)
│   ├── Account.jsx           # User profile, review management, favorites, sign out everywhere, account deletion (protected)
│   ├── Compare.jsx           # Side-by-side city comparison (2–4 cities, radar + table)
│   ├── Quiz.jsx              # City Match — weighted preference matcher
│   ├── AiQuery.jsx           # Ask: streaming chat, starters, past chats
│   ├── Admin.jsx             # Admin tabs (overview, reviews, data, users); admins only
│   ├── Login.jsx             # Google sign-in page
│   ├── Methodology.jsx       # How scores are calculated
│   ├── NotFound.jsx          # 404
│   ├── PrivacyPolicy.jsx     # Privacy policy page
│   └── Terms.jsx             # Terms of service page
├── utils/
│   └── utils.js              # cn() helper (clsx + tailwind-merge)
├── components/
│   ├── admin/                # AdminOverview, AdminReviews, AdminData, AdminUsers + shared parts
│   ├── ask/
│   │   ├── PastChats.jsx     # Past conversations list on the start screen (open / delete)
│   └── PastChatsMenu.jsx # "Past chats" menu in the conversation header
│   ├── layout/
│   │   ├── ApiOverlay.jsx    # Server wake-up / error overlay
│   │   ├── BrandMark.jsx     # Logo (pin + skyline + rising bars) with wordmark
│   │   ├── ErrorBoundary.jsx # React error boundary
│   │   ├── Footer.jsx        # Site footer with nav links (privacy, terms)
│   │   ├── Layout.jsx        # Main layout wrapper (navbar + outlet + footer)
│   │   ├── Navbar.jsx        # Sticky header with nav links, auth controls
│   │   ├── PageHero.jsx      # Page title/description banner
│   │   ├── PageNav.jsx       # Scroll-spy section navigator
│   │   └── SectionCard.jsx   # Wrapper card for page sections
│   ├── city/
│   │   ├── CityCard.jsx          # Photo card with livability pill and one fact line
│   │   ├── CityMap.jsx           # Leaflet single-city map
│   │   ├── CityPhotoGallery.jsx  # City photo gallery
│   │   ├── CityRadarChart.jsx    # Recharts radar chart (multiple cities, used in Compare)
│   │   ├── CitiesMap.jsx         # Leaflet multi-city map with markers
│   │   ├── CityArt.jsx           # Drawn skyline for cities without a photo
│   │   ├── CityImage.jsx         # A city's photo, or its CityArt
│   │   ├── CitySearch.jsx        # Search box with city suggestions
│   │   ├── CostCalculator.jsx    # Moving cost estimate calculator
│   │   ├── FavoriteButton.jsx    # Heart/favorite toggle button
│   │   ├── LivabilityBreakdown.jsx # Interactive livability calculator (live ranges)
│   │   └── PhotoCredits.jsx      # Attribution list for every city photo
│   ├── reviews/
│   │   ├── ReactionBar.jsx   # Reaction buttons (helpful / agree / disagree) with counts
│   │   └── ReviewCard.jsx    # Review display with scores, comment, reaction bar
│   └── ui/                   # Button, Dialog, ErrorMessage, Loading, RatingSlider
└── styles/
    └── theme.css             # CSS custom properties / theme tokens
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

# Optional — show the Ask AI page and nav link (default: enabled)
# VITE_AI_ENABLED=true
```

> **Note:** In development the Vite dev server proxies `/api/*` and `/health` to `localhost:3000` (see `vite.config.js`), so cookies work on the same origin. In production, `vercel.json` rewrites those same paths to the Render backend.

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
| `VITE_AI_ENABLED`       | No       | Set to `false` to hide the **Ask AI** nav link and `/ask` route (default: enabled). The backend must also have AI enabled; the app falls back gracefully if the `/api/ai/status` endpoint returns `enabled: false`. |

> API routing is handled entirely by the Vite dev proxy (`vite.config.js`) in development and by `vercel.json` rewrites in production — no API URL env var is needed.

---

## Routing

| Route                  | Page         | Auth     | Description                                                |
| ---------------------- | ------------ | -------- | ---------------------------------------------------------- |
| `/`                    | Home         | —        | Landing page with CTA                                      |
| `/cities`              | Cities       | —        | Browse, search, filter, sort; grid or map view             |
| `/cities/:slug`        | CityDetail   | —        | Metrics, reviews, attractions, photo gallery, map          |
| `/cities/:slug/review` | ReviewEditor | Required | Create or edit a review for this city                      |
| `/compare`             | Compare      | —        | Side-by-side comparison of 2–4 cities                      |
| `/quiz`                | Quiz         | —        | City Match — weighted preference matcher                   |
| `/ask`                 | AiQuery      | — (page gate) | Ask (hidden if `VITE_AI_ENABLED=false`); signed-out users see an in-page sign-in prompt |
| `/login`               | Login        | —        | Google OAuth sign-in                                       |
| `/account`             | Account      | Required | Profile, reviews, favorites, sign out everywhere, account deletion |
| `/admin`               | Admin        | Required + admin | Site overview, review moderation, data tools, users (server enforces `ADMIN_EMAILS`) |
| `/methodology`         | Methodology  | —        | Data sources and scoring formulas                          |
| `/privacy`             | PrivacyPolicy | —       | Privacy policy                                             |
| `/terms`               | Terms        | —        | Terms of service                                           |
| `*`                    | NotFound     | —        | 404 page                                                   |

Protected routes redirect unauthenticated users to `/login` with a `returnTo` value in router state so they land back where they started after signing in.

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

---

## Testing

```bash
npm run test        # run Vitest in watch mode
npm run test:run    # run once and exit
```

Unit tests live next to the files they cover in `src/lib/` and `src/services/`: ratings, formatters, dates, safe redirects, city slugs, input sanitization, Explore sorting and search (`browse.test.js`), the livability calculator math (`livabilityNorms.test.js`), admin formatting (`admin.test.js`), Ask streaming (`askStream.test.js`), server wake-up (`serverWake.test.js`), error refs (`supportRef.test.js`) and the AI-text link and image rules (`safeMarkdown.test.js`): 157 tests in 13 files.

GitHub Actions (`.github/workflows/ci.yml`) runs lint, the tests and a production build on every push and pull request to `main`. Vercel also builds a preview for each pull request.

---

## Linting

```bash
npm run lint
```

Uses ESLint 9 with `eslint-plugin-react-hooks` and `eslint-plugin-react-refresh`.
