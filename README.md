# Kingshuk Majee — Portfolio

An interactive personal portfolio bringing together Computer Science projects, live GitHub and LeetCode activity, photography, artwork, and personal information. Designed as an immersive, responsive experience that reflects both my technical work and creative interests.

## Live Preview

**[Visit Live Portfolio](https://silhouette-zeta.vercel.app)**

![Portfolio Dashboard](./dashboard.png)

## Features

- **Editorial Intro & Hero**: Fast first-visit greeting transition (`নমস্কার` → `नमस्ते` → `Hello` → `KM`) shown once per browser session, with a visible Skip button, keyboard bypass, `?autostart=1` skip parameter, and instant bypass for `prefers-reduced-motion`.
- **Interactive Sketch Portrait**: Client-side graphite and cross-hatched charcoal sketch filter revealed beneath a drafting-pencil spotlight on desktop pointer hover.
- **Responsive Narrative & Works Sections**: Sticky card-deck transitions across desktop, tablet, laptop, mobile portrait, and mobile landscape viewports, with reduced-motion support and explicit image dimensions.
- **Swinging Lanyard ID Card**: Spring-damper drag/fling physics, 3D cursor tilt sheen, and a click-to-flip back face with LinkedIn and GitHub links.
- **3D Project Carousel & Photo Globe**: Lazy-loaded 3D cylindrical carousel of pinned GitHub repository templates and a 3D Fibonacci sphere of public Pinterest pins (`@kinxuk`) with keyboard-trapped detail modals.
- **Live Skills & Coding Activity**: Interactive GitHub contribution heatmap with month filtering, sliding pinned repository banner, and LeetCode problem-solving summary.
- **Studio & Infinite Gallery**: Monochrome Charminar banner leading into an interactive 3D concave gallery wall powered by live Pinterest RSS feeds with local progressive JPEG fallbacks.
- **Contact Form**: Client-side validated inquiry form generating a pre-filled `mailto:` draft with zero unauthenticated mail relays.
- **Custom Social Sharing Preview**: Dedicated Open Graph image (`og-image.png`) and Open Graph/Twitter Card metadata for branded link previews across supported platforms, including LinkedIn, WhatsApp, Discord, and X.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **Backend**: Node.js 22+, Express 4, deployed as a Vercel serverless function
- **Backend Features**: Modular API routes, caching, rate limiting, security headers
- **Testing**: Node's built-in test runner (`node:test` via `tsx --test`)
- **Deployment**: Vercel (frontend and backend)

### Live Data APIs

- `GET /api/health` — Lightweight server health check
- `GET /api/github/:username` — GitHub contribution calendar proxy
- `GET /api/github/:username/pinned` — Pinned GitHub repositories, preview images, and language breakdown
- `GET /api/leetcode/:username` — LeetCode submission stats and calendar
- `GET /api/pinterest/:username` — Public Pinterest RSS feed parser with deduplication

## Project Structure

```text
.
├── api/
│   └── index.ts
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
├── package.json
├── package-lock.json
├── vercel.json
├── render.yaml
├── server.ts
├── tsconfig.json
└── vite.config.ts
```

## Prerequisites

- Node.js `22+`
- npm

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

- **Static Asset Delivery**:
  - Hashed JS/CSS/font bundles: `public, max-age=31536000, immutable`
  - Unversioned images and media: `public, max-age=86400, stale-while-revalidate=604800`
  - `favicon.svg`, `robots.txt`, and `sitemap.xml`: `public, max-age=3600`
  - `index.html`: `no-cache`
  - `/api/health` and JSON API 404 responses: `no-store`
- **Code Splitting**: Heavy 3D modals (`ProjectsCarousel3DModal` and `PinterestGlobe3DModal`) are lazy-loaded, and React/Lucide are split into dedicated vendor chunks.
- **Asset Optimization**: Existing progressive JPEGs and PNGs total approximately 1.5 MB in `public/assets/`, with lazy loading and explicit image dimensions. Production assets are delivered through Vercel's CDN.

## Deployment

The application is deployed on **Vercel**, with the React frontend served through Vercel's CDN and the Express API exposed through a serverless function.

**Live deployment:** https://silhouette-zeta.vercel.app

### Vercel Configuration

- Production branch: `vercel-deploy`
- Frontend build output: `dist/`
- Backend entry point: `api/index.ts`
- API routing: configured through `vercel.json`

The original Render deployment configuration (`render.yaml` and `server.ts`) is retained separately. The Vercel deployment uses the `vercel-deploy` branch, keeping the existing Render deployment workflow isolated.

### Social Sharing Preview

Social sharing previews are configured through Open Graph and Twitter Card metadata in `index.html`.

- **Preview image:** `public/og-image.png`
- **Image URL:** `https://silhouette-zeta.vercel.app/og-image.png`
- **Preview title:** `Kingshuk Majee — Portfolio`
- **Image dimensions:** `1200 × 630 px`
