# Kingshuk Majee — Portfolio

Personal portfolio website for Kingshuk Majee, bringing together Computer Science projects, live GitHub and LeetCode activity, a photography and artwork archive, and contact details in a responsive single-page application.

## Features

- **Editorial Intro & Hero**: Fast first-visit greeting transition (`নমস্কার` → `नमस्ते` → `Hello` → `KM`) shown once per browser session, with a visible **Skip** button, `Escape`/`Enter`/`Space` keyboard bypass, `?autostart=1` skip parameter, and instant bypass for `prefers-reduced-motion`.
- **Interactive Sketch Portrait**: Client-side graphite and cross-hatched charcoal sketch filter revealed beneath a drafting-pencil spotlight on desktop pointer hover.
- **Responsive Narrative & Works Sections**: Sticky card-deck transitions across desktop, tablet, laptop, mobile portrait, and mobile landscape viewports, with reduced-motion support and explicit image dimensions.
- **Swinging Lanyard ID Card**: Spring-damper drag/fling physics, 3D cursor tilt sheen, and a click-to-flip back face with LinkedIn and GitHub links. Idle motion pauses when hidden or on low-power/coarse-pointer devices.
- **3D Project Carousel & Photo Globe**: Lazy-loaded 3D cylindrical carousel of pinned GitHub repository templates and a 3D Fibonacci sphere of public Pinterest pins (`@kinxuk`) with keyboard-trapped detail modals.
- **Live Skills & Coding Activity**: Interactive GitHub contribution heatmap with month filtering, sliding pinned repository banner, and LeetCode problem-solving summary.
- **Studio & Infinite Gallery**: Monochrome Charminar banner leading into an interactive 3D concave gallery wall powered by live Pinterest RSS feeds with local progressive JPEG fallbacks.
- **Contact Form**: Client-side validated inquiry form generating a pre-filled `mailto:` draft with zero unauthenticated mail relays.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **Backend**: Node.js 22+, Express 4 (modular proxy, caching, rate limiting, security headers, and static SPA serving)
- **Testing**: Node's built-in test runner (`node:test` via `tsx --test`)
- **Live Data Proxies**:
  - `GET /api/health` — Lightweight server health check (`no-store`)
  - `GET /api/github/:username` — GitHub contribution calendar proxy
  - `GET /api/github/:username/pinned` — Pinned GitHub repositories, preview images, and language breakdown
  - `GET /api/leetcode/:username` — LeetCode submission stats and calendar
  - `GET /api/pinterest/:username` — Public Pinterest RSS feed parser with deduplication

## Project Structure

```text
.
├── .github/workflows/ci.yml      # npm ci, audit, type-check, unit tests, and production build
├── public/
│   ├── assets/
│   │   ├── pdf/                  # Portfolio photography & backdrop assets
│   │   └── profile_avatar.jpg    # ID card profile image
│   ├── favicon.svg               # Branded KM SVG favicon
│   ├── robots.txt                # Search crawler rules (overridden dynamically when APP_URL is set)
│   └── sitemap.xml               # Sitemap (overridden dynamically when APP_URL is set)
├── server/
│   ├── config.ts                 # Environment validation, cache TTLs, rate limits, upstream caps
│   ├── static.ts                 # Tiered static caching & runtime APP_URL SEO injection
│   ├── middleware/
│   │   ├── rateLimit.ts          # Bounded per-IP API rate limiter
│   │   └── securityHeaders.ts    # Production CSP, HSTS, and browser hardening headers
│   ├── routes/
│   │   └── api.ts                # Read-only /api/* proxy routes with validation & byte limits
│   └── utils/
│       ├── cache.ts              # Bounded TTL Map cache
│       ├── cache.test.ts         # Unit tests for TtlCache
│       ├── security.ts           # URL/username validation, HTML sanitizers, streaming read caps
│       └── security.test.ts      # Unit tests for security helpers
├── src/
│   ├── components/               # Section, gallery, modal, and interactive UI modules
│   ├── data/portfolioData.ts     # Profile copy, coding handles, skills, and gallery fallbacks
│   ├── hooks/
│   │   └── useDialogFocus.ts     # Accessible modal focus trapping & restoration
│   ├── utils/
│   │   ├── dataCache.ts          # Deduplicated in-memory API prefetch & cache
│   │   ├── portfolioLogic.ts     # Pure helpers for streaks, captions, dates, and LeetCode grid
│   │   └── portfolioLogic.test.ts # Unit tests for portfolio logic helpers
│   ├── App.tsx                   # App shell, semantic landmarks, scroll stacking, lazy modals
│   ├── index.css                 # Tailwind v4 styles, keyframes, responsive overrides
│   └── main.tsx                  # React root entry point
├── .env.example                  # Optional runtime configuration template
├── index.html                    # Metadata, fonts, preconnects, JSON-LD, noscript fallback
├── render.yaml                   # Render Web Service deployment blueprint
├── server.ts                     # Express composition entry point & graceful shutdown
├── tsconfig.json                 # TypeScript configuration
└── vite.config.ts                # Vite production build & manual chunk splitting
```

## Prerequisites

- Node.js `22+`
- `npm`

## Getting Started

1. **Install dependencies**

   ```bash
   npm ci
   ```

2. **Configure environment variables** (optional for local development)

   ```bash
   cp .env.example .env
   ```

   No API keys are required to run the portfolio or its public data proxies.

3. **Start the local development server**

   ```bash
   npm run dev
   ```

   The app runs at `http://localhost:3000`.

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts Express with Vite middleware for local development (`tsx server.ts`) |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm test` | Runs unit tests for server security, cache, and shared portfolio helpers |
| `npm run build` | Builds the optimized production client bundle (`NODE_ENV=production vite build`) |
| `npm start` | Starts the server directly with Node.js 22 native TypeScript support (`node server.ts`) |
| `npm run preview` | Previews the built `dist/` folder with Vite |
| `npm run clean` | Removes build and coverage output (`dist/`, `coverage/`) |

## Caching & Performance

- **Static Asset Headers** (`server/static.ts`):
  - Hashed JS/CSS/font bundles under `/assets/`: `public, max-age=31536000, immutable`
  - Unversioned images and media: `public, max-age=86400, stale-while-revalidate=604800`
  - `favicon.svg`, `robots.txt`, and `sitemap.xml`: `public, max-age=3600`
  - `index.html`: `no-cache`
  - `/api/health` and JSON API `404` responses: `no-store`
- **Code Splitting**: Heavy 3D modals (`ProjectsCarousel3DModal` and `PinterestGlobe3DModal`) are lazy-loaded, and React/Lucide are split into dedicated vendor chunks.
- **Asset Note**: Existing images are progressive JPEGs/PNGs (~1.5 MB total in `public/assets/`) with `loading="lazy"` and explicit `width`/`height` attributes. Compression in production is handled at the host CDN edge (e.g., Render).

## Deployment

Because the app includes an Express backend (`server.ts`) to proxy GitHub, LeetCode, and Pinterest requests without browser CORS issues, **Render Web Service** (free tier) is the recommended host. **Note**: Render free-tier web services sleep after idle periods and experience a brief cold start on the next incoming request.

Before deploying:

1. Replace `YOUR_DOMAIN_HERE` in `public/robots.txt`, `public/sitemap.xml`, and `.env.example` with your real production domain, **or** set `APP_URL=https://your-domain.com` in the environment so `server/static.ts` injects the canonical URL, OpenGraph URLs, `robots.txt`, and `sitemap.xml` dynamically at runtime.
2. Deploy using the included `render.yaml` blueprint or configure:
   - **Build command**: `npm ci && npm run build`
   - **Start command**: `NODE_ENV=production node server.ts`
   - **Health check path**: `/api/health`
3. Set `NODE_ENV=production` and optionally `APP_URL=https://your-domain.com` (and `PORT`, which Render supplies automatically).
4. **Optional GitHub rate-limit token**: Unauthenticated requests to `api.github.com` are limited to 60 requests/hour per shared IP. When exhausted, `/api/github/:username/pinned` automatically falls back to a 24-hour stale cache, then to GitHub profile HTML scraping (`source: "html-fallback"`), and finally to an empty graceful `200` payload (`rateLimited: true`) instead of a `502`. To raise the server-side quota to 5,000 requests/hour, create a **fine-grained personal access token** with **Public Repositories (read-only)** access and set it strictly as a server-side environment variable named `GITHUB_TOKEN` (never prefix with `VITE_` and never expose it to the frontend).

## Security Notes

- No secrets or API keys are hardcoded or bundled into the client.
- `server/middleware/securityHeaders.ts` sets `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, HSTS in production, and a strict production `Content-Security-Policy` (`script-src 'self'`).
- `server/routes/api.ts` restricts `/api/*` to read-only `GET`/`HEAD` requests (`405` otherwise), validates usernames with strict allowlist patterns, caps upstream response bytes and timeouts during streaming reads, validates parsed GitHub/Pinterest URLs against hostname allowlists, and returns JSON `404` responses without stack traces.
- `server/middleware/rateLimit.ts` enforces a bounded in-memory per-IP rate limit (`60 req/min` on `/api/*`, skipping `/api/health`). For multi-instance horizontal scaling, replace this with a shared store such as Redis.
- The contact form generates a client-side `mailto:` draft rather than storing or relaying user messages through an unauthenticated endpoint.

## License

MIT — see [LICENSE](./LICENSE).
