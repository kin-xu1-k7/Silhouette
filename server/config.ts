function parsePort(raw: string | undefined): number {
  const num = Number(raw);
  if (Number.isInteger(num) && num >= 1 && num <= 65535) {
    return num;
  }
  return 3000;
}

function parseAppUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed || trimmed.includes('YOUR_DOMAIN_HERE')) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function parseGithubToken(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes('YOUR_TOKEN_HERE')) return null;
  return trimmed;
}

export const CONFIG = {
  port: parsePort(process.env.PORT),
  isProd: process.env.NODE_ENV === 'production',
  appUrl: parseAppUrl(process.env.APP_URL),
  githubToken: parseGithubToken(process.env.GITHUB_TOKEN),
  disableHmr: process.env.DISABLE_HMR === 'true',
  jsonBodyLimit: '16kb',
  cache: {
    ttlMs: 10 * 60 * 1000,
    maxEntries: 80,
    publicMaxAgeSeconds: 300,
  },
  rateLimit: {
    windowMs: 60 * 1000,
    maxRequests: 60,
    maxBuckets: 2000,
  },
  upstream: {
    timeoutMs: 8000,
    secondaryTimeoutMs: 6000,
    pinterestTimeoutMs: 9000,
    maxJsonBytes: 1_500_000,
    maxHtmlBytes: 1_500_000,
    maxRepoHtmlBytes: 450_000,
    maxRssBytes: 2_000_000,
  },
  staticCache: {
    hashedAssetMaxAge: 'public, max-age=31536000, immutable',
    unversionedImageMaxAge: 'public, max-age=86400, stale-while-revalidate=604800',
    metadataMaxAge: 'public, max-age=3600',
    htmlMaxAge: 'no-cache',
  },
} as const;
