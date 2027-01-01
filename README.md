# Kingshuk Majee — Portfolio

Personal portfolio website for Kingshuk Majee, bringing together Computer Science projects, live GitHub and LeetCode activity, a photography and artwork archive, and contact details in a responsive single-page application.

## Live Preview

[**Visit Live Portfolio**](https://silhouette-zeta.vercel.app)

![Portfolio Dashboard](./dashboard.png)

## Features

- **Editorial Intro & Hero**: Fast first-visit greeting transition (`নমস্কার` → `नमस्ते` → `Hello` → `KM`) shown once per browser session, with a visible **Skip** button, `Escape`/`Enter`/`Space` keyboard bypass, `?autostart=1` skip parameter, and instant bypass for `prefers-reduced-motion`.
- **Interactive Sketch Portrait**: Client-side graphite and cross-hatched charcoal sketch filter revealed beneath a drafting-pencil spotlight on desktop pointer hover.
- **Responsive Narrative & Works Sections**: Sticky card-deck transitions across desktop, tablet, laptop, mobile portrait, and mobile landscape viewports, with reduced-motion support and explicit image dimensions.
- **Swinging Lanyard ID Card**: Spring-damper drag/fling physics, 3D cursor tilt sheen, and a click-to-flip back face with LinkedIn and GitHub links. Idle motion pauses when hidden or on low-power/coarse-pointer devices.
- **3D Project Carousel & Photo Globe**: Lazy-loaded 3D cylindrical carousel of pinned GitHub repository templates and a 3D Fibonacci sphere of public Pinterest pins (`@kinxuk`) with keyboard-trapped detail modals.
- **Live Skills & Coding Activity**: Interactive GitHub contribution heatmap with month filtering, sliding pinned repository banner, and LeetCode problem-solving summary.
- **Studio & Infinite Gallery**: Monochrome Charminar banner leading into an interactive 3D concave gallery wall powered by live Pinterest RSS feeds with local progressive JPEG fallbacks.
- **Contact Form**: Client-side validated inquiry form generating a pre-filled `mailto:` draft with zero unauthenticated mail relays.
- **Custom Social Sharing Preview**: Dedicated Open Graph image (`og-image.png`) and Open Graph/Twitter Card metadata for branded link previews across supported platforms, including LinkedIn, WhatsApp, Discord, and X.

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
├── .github/workflows/ci.yml
├── public/
│   ├── assets/
│   │   ├── pdf/
│   │   └── profile_avatar.jpg
│   ├── favicon.svg
│   ├── og-image.png
│   ├── robots.txt
│   └── sitemap.xml
├── server/
│   ├── config.ts
│   ├── static.ts
│   ├── middleware/
│   │   ├── rateLimit.ts
│   │   └── securityHeaders.ts
│   ├── routes/
│   │   └── api.ts
│   └── utils/
│       ├── cache.ts
│       ├── cache.test.ts
│       ├── security.ts
│       └── security.test.ts
├── src/
│   ├── components/
│   ├── data/portfolioData.ts
│   ├── hooks/
│   │   └── useDialogFocus.ts
│   ├── utils/
│   │   ├── dataCache.ts
│   │   ├── portfolioLogic.ts
│   │   └── portfolioLogic.test.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── dashboard.png
├── .env.example
├── index.html
├── render.yaml
├── server.ts
├── tsconfig.json
└── vite.config.ts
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
| `npm run dev` | Starts Express with Vite middleware for local development |
| `npm run lint` | Runs TypeScript type-checking |
| `npm test` | Runs unit tests for server security, cache, and portfolio helpers |
| `npm run build` | Builds the optimized production client bundle |
| `npm start` | Starts the server directly with Node.js 22 native TypeScript support |
| `npm run preview` | Previews the built `dist/` folder with Vite |
| `npm run clean` | Removes build and coverage output |

## Caching & Performance

- **Static Asset Headers** (`server/static.ts`):
  - Hashed JS/CSS/font bundles under `/assets/`: `public, max-age=31536000, immutable`
  - Unversioned images and media: `public, max-age=86400, stale-while-revalidate=604800`
  - `favicon.svg`, `robots.txt`, and `sitemap.xml`: `public, max-age=3600`
  - `index.html`: `no-cache`
  - `/api/health` and JSON API `404` responses: `no-store`
- **Code Splitting**: Heavy 3D modals (`ProjectsCarousel3DModal` and `PinterestGlobe3DModal`) are lazy-loaded, and React/Lucide are split into dedicated vendor chunks.
- **Asset Note**: Existing images are progressive JPEGs/PNGs (~1.5 MB total in `public/assets/`) with `loading="lazy"` and explicit `width`/`height` attributes. Production assets are delivered through the hosting platform's CDN.

## Deployment

The portfolio is deployed on **Vercel**, with the React frontend delivered through Vercel's CDN and the Express API running as a serverless function.

**Primary live deployment:** https://silhouette-zeta.vercel.app

The Vercel deployment uses the dedicated `vercel-deploy` branch. The original Render deployment and its configuration are retained separately on `main`.

**Render deployment:** https://kingshuk-portfolio-o81u.onrender.com

Social sharing previews are configured through Open Graph and Twitter Card metadata in `index.html`.

- **Preview image:** `public/og-image.png`
- **Image URL:** https://silhouette-zeta.vercel.app/og-image.png
- **Preview title:** `Kingshuk Majee — Portfolio`
- **Image dimensions:** `1200 × 630 px`
