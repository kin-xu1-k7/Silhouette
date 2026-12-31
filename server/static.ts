import express, { type Express, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { CONFIG } from './config.ts';
import { escapeAttrValue } from './utils/security.ts';

const HASHED_ASSET_PATTERN = /-[A-Za-z0-9_-]{6,}\.(?:js|css|woff2?)$/;

function setStaticCacheHeaders(res: Response, filePath: string): void {
  const normalized = filePath.split(path.sep).join('/');
  const baseName = path.basename(normalized);

  if (baseName === 'index.html') {
    res.setHeader('Cache-Control', CONFIG.staticCache.htmlMaxAge);
    return;
  }

  if (HASHED_ASSET_PATTERN.test(baseName) && normalized.includes('/assets/')) {
    res.setHeader('Cache-Control', CONFIG.staticCache.hashedAssetMaxAge);
    return;
  }

  if (
    normalized.includes('/assets/pdf/') ||
    normalized.endsWith('/assets/profile_avatar.jpg') ||
    /\.(?:png|jpe?g|webp|avif)$/i.test(baseName)
  ) {
    res.setHeader('Cache-Control', CONFIG.staticCache.unversionedImageMaxAge);
    return;
  }

  if (
    baseName === 'favicon.svg' ||
    baseName === 'robots.txt' ||
    baseName === 'sitemap.xml'
  ) {
    res.setHeader('Cache-Control', CONFIG.staticCache.metadataMaxAge);
    return;
  }

  res.setHeader('Cache-Control', CONFIG.staticCache.metadataMaxAge);
}

function injectAppUrlMeta(html: string, appUrl: string): string {
  const safeOrigin = escapeAttrValue(appUrl);
  const absImage = `${safeOrigin}/assets/pdf/hero_portrait.png`;

  let updated = html
    .replace(
      /(<meta\s+property="og:image"\s+content=")\/assets\/pdf\/hero_portrait\.png("\s*\/?>)/i,
      `$1${absImage}$2`
    )
    .replace(
      /(<meta\s+name="twitter:image"\s+content=")\/assets\/pdf\/hero_portrait\.png("\s*\/?>)/i,
      `$1${absImage}$2`
    );

  const canonicalTags = `    <link rel="canonical" href="${safeOrigin}/" />\n    <meta property="og:url" content="${safeOrigin}/" />\n`;
  if (!/rel="canonical"/i.test(updated)) {
    updated = updated.replace('</head>', `${canonicalTags}  </head>`);
  }
  return updated;
}

export async function mountStaticAndSpa(app: Express, rootDir: string): Promise<void> {
  // Dynamic robots.txt and sitemap.xml when APP_URL is configured (keeps relative/placeholder cleanly otherwise)
  if (CONFIG.appUrl) {
    const appUrl = CONFIG.appUrl;
    app.get('/robots.txt', (_req: Request, res: Response) => {
      res.type('text/plain');
      res.setHeader('Cache-Control', CONFIG.staticCache.metadataMaxAge);
      res.send(`User-agent: *\nAllow: /\n\nSitemap: ${appUrl}/sitemap.xml\n`);
    });

    app.get('/sitemap.xml', (_req: Request, res: Response) => {
      res.type('application/xml');
      res.setHeader('Cache-Control', CONFIG.staticCache.metadataMaxAge);
      res.send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${escapeAttrValue(appUrl)}/</loc>\n    <changefreq>monthly</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`
      );
    });
  }

  if (!CONFIG.isProd) {
    // Shorter revalidation caching for unversioned local images in dev
    app.use('/assets', (_req, res, next) => {
      res.setHeader('Cache-Control', CONFIG.staticCache.unversionedImageMaxAge);
      next();
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !CONFIG.disableHmr,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    return;
  }

  const distPath = path.resolve(rootDir, 'dist');
  const indexPath = path.join(distPath, 'index.html');
  if (!fs.existsSync(distPath) || !fs.existsSync(indexPath)) {
    throw new Error('Production build not found in dist/. Run "npm run build" first.');
  }

  const rawIndexHtml = fs.readFileSync(indexPath, 'utf8');
  const servedIndexHtml = CONFIG.appUrl
    ? injectAppUrlMeta(rawIndexHtml, CONFIG.appUrl)
    : rawIndexHtml;

  app.use(
    express.static(distPath, {
      etag: true,
      index: false,
      setHeaders: setStaticCacheHeaders,
    })
  );

  app.get('*', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', CONFIG.staticCache.htmlMaxAge);
    res.type('html').send(servedIndexHtml);
  });
}
