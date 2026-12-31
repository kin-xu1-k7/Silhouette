import { Router, type Request, type Response } from 'express';
import { CONFIG } from '../config.ts';
import { TtlCache } from '../utils/cache.ts';
import {
  isValidGithubUsername,
  isValidLeetCodeUsername,
  isValidPinterestUsername,
  decodeHtmlEntities,
  readResponseJsonWithLimit,
  readResponseTextWithLimit,
  safeHttpUrl,
  stripHtmlTags,
} from '../utils/security.ts';

interface GitHubRepoApi {
  name: string;
  full_name: string;
  description: string | null;
  language: string | null;
  topics?: string[];
  stargazers_count: number;
  forks_count: number;
  html_url: string;
  homepage: string | null;
  pushed_at: string | null;
  updated_at: string | null;
  fork: boolean;
}

interface LeetCodeGraphqlResponse {
  data?: {
    matchedUser?: {
      username?: string;
      submitStats?: {
        acSubmissionNum?: Array<{ difficulty: string; count: number }>;
      };
      userCalendar?: {
        streak?: number;
        totalActiveDays?: number;
        submissionCalendar?: string;
      };
    } | null;
    allQuestionsCount?: Array<{ difficulty: string; count: number }>;
  };
}

function setPublicCacheHeaders(res: Response): void {
  res.setHeader('Cache-Control', `public, max-age=${CONFIG.cache.publicMaxAgeSeconds}`);
}

export function createApiRouter(): Router {
  const router = Router();
  const cache = new TtlCache<unknown>(CONFIG.cache.ttlMs, CONFIG.cache.maxEntries);
  const staleCache = new TtlCache<unknown>(24 * 60 * 60 * 1000, CONFIG.cache.maxEntries);

  function githubApiHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'User-Agent': 'portfolio-app',
      Accept: 'application/vnd.github+json',
    };
    if (CONFIG.githubToken) {
      headers.Authorization = `Bearer ${CONFIG.githubToken}`;
    }
    return headers;
  }

  function isGitHubRateLimited(response: globalThis.Response): boolean {
    if (response.status === 429) return true;
    return response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0';
  }

  // Restrict all proxy endpoints strictly to read-only GET / HEAD requests
  router.use((req: Request, res: Response, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      res.setHeader('Cache-Control', 'no-store');
      res.status(405).json({ error: 'Method not allowed.' });
      return;
    }
    next();
  });

  router.get('/health', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ status: 'ok', uptime: Math.round(process.uptime()) });
  });

  router.get('/github/:username', async (req: Request, res: Response) => {
    const username = req.params.username;
    if (!isValidGithubUsername(username)) {
      res.status(400).json({ error: 'Invalid GitHub username.' });
      return;
    }

    const cacheKey = `github:${username.toLowerCase()}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      setPublicCacheHeaders(res);
      res.json(cached);
      return;
    }

    try {
      const response = await fetch(
        `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(username)}?y=last`,
        {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(CONFIG.upstream.timeoutMs),
        }
      );
      if (!response.ok) {
        const stale = staleCache.get(cacheKey);
        if (stale) {
          res.setHeader('X-Data-Source', 'stale-cache');
          res.setHeader('Cache-Control', 'public, max-age=60');
          res.json(stale);
          return;
        }
        res.setHeader('Cache-Control', 'no-store');
        res.status(response.status === 429 ? 429 : 502).json({
          error: 'Unable to load GitHub contributions.',
        });
        return;
      }
      const data = await readResponseJsonWithLimit(response, CONFIG.upstream.maxJsonBytes);
      cache.set(cacheKey, data);
      staleCache.set(cacheKey, data);
      setPublicCacheHeaders(res);
      res.json(data);
    } catch {
      const stale = staleCache.get(cacheKey);
      if (stale) {
        res.setHeader('X-Data-Source', 'stale-cache');
        res.setHeader('Cache-Control', 'public, max-age=60');
        res.json(stale);
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.status(502).json({ error: 'GitHub service temporarily unavailable.' });
    }
  });

  router.get('/github/:username/pinned', async (req: Request, res: Response) => {
    const username = req.params.username;
    if (!isValidGithubUsername(username)) {
      res.status(400).json({ error: 'Invalid GitHub username.' });
      return;
    }

    const cacheKey = `github-pinned:${username.toLowerCase()}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      setPublicCacheHeaders(res);
      res.json(cached);
      return;
    }

    try {
      const [profileRes, reposRes] = await Promise.all([
        fetch(`https://github.com/${encodeURIComponent(username)}`, {
          headers: { 'User-Agent': 'portfolio-app', Accept: 'text/html' },
          signal: AbortSignal.timeout(CONFIG.upstream.timeoutMs),
        }),
        fetch(
          `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`,
          {
            headers: githubApiHeaders(),
            signal: AbortSignal.timeout(CONFIG.upstream.timeoutMs),
          }
        ),
      ]);

      const rateLimited = isGitHubRateLimited(reposRes);
      const resetRaw = Number(reposRes.headers.get('x-ratelimit-reset'));
      const retryAfterSec =
        rateLimited && Number.isFinite(resetRaw)
          ? Math.max(60, Math.round(resetRaw - Date.now() / 1000))
          : 300;

      const pinnedSlugs: string[] = [];
      if (profileRes.ok) {
        const html = await readResponseTextWithLimit(profileRes, CONFIG.upstream.maxHtmlBytes, {
          truncate: true,
        });
        const listStart = html.indexOf('js-pinned-items-reorder-list');
        if (listStart >= 0) {
          const listSlice = html.slice(listStart, listStart + 24000);
          const listEnd = listSlice.indexOf('</ol>');
          const pinnedHtml = listEnd >= 0 ? listSlice.slice(0, listEnd) : listSlice;
          const escapedUser = username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const hrefRegex = new RegExp(`href="/${escapedUser}/([A-Za-z0-9._-]+)"`, 'gi');
          const seen = new Set<string>();
          for (const match of pinnedHtml.matchAll(hrefRegex)) {
            const slug = match[1];
            if (slug && !seen.has(slug.toLowerCase())) {
              seen.add(slug.toLowerCase());
              pinnedSlugs.push(slug);
            }
          }
        }
      }

      let allRepos: GitHubRepoApi[] = [];
      if (reposRes.ok) {
        const raw = await readResponseJsonWithLimit<unknown>(reposRes, CONFIG.upstream.maxJsonBytes);
        if (Array.isArray(raw)) {
          allRepos = raw as GitHubRepoApi[];
        }
      }

      const repoMap = new Map<string, GitHubRepoApi>();
      for (const r of allRepos) {
        repoMap.set(r.name.toLowerCase(), r);
      }

      const orderedRepos: GitHubRepoApi[] = [];
      if (pinnedSlugs.length > 0) {
        for (const slug of pinnedSlugs) {
          const found = repoMap.get(slug.toLowerCase());
          if (found) orderedRepos.push(found);
        }
      } else {
        orderedRepos.push(
          ...allRepos
            .filter((r) => !r.fork && r.name.toLowerCase() !== username.toLowerCase())
            .slice(0, 6)
        );
      }

      if (orderedRepos.length === 0) {
        const stale = staleCache.get(cacheKey);
        if (stale) {
          res.setHeader('X-Data-Source', 'stale-cache');
          res.setHeader('Cache-Control', 'public, max-age=120');
          res.json(stale);
          return;
        }

        if (pinnedSlugs.length > 0 && !reposRes.ok) {
          const fallbackPinned = pinnedSlugs.slice(0, 6).map((slug) => {
            const fallbackImageUrl = `https://opengraph.githubassets.com/1/${encodeURIComponent(username)}/${encodeURIComponent(slug)}`;
            return {
              name: slug,
              fullName: `${username}/${slug}`,
              description: '',
              language: null,
              languages: [] as string[],
              topics: [] as string[],
              stargazersCount: 0,
              forksCount: 0,
              htmlUrl: `https://github.com/${encodeURIComponent(username)}/${encodeURIComponent(slug)}`,
              homepage: null,
              updatedAt: null,
              previewImageUrl: fallbackImageUrl,
              fallbackImageUrl,
            };
          });
          res.setHeader('X-Data-Source', 'html-fallback');
          res.setHeader('Cache-Control', 'public, max-age=120');
          res.json({
            username,
            pinned: fallbackPinned,
            rateLimited,
            source: 'html-fallback',
          });
          return;
        }

        if (!reposRes.ok) {
          res.setHeader('Cache-Control', 'no-store');
          if (rateLimited) {
            res.setHeader('Retry-After', String(retryAfterSec));
          }
          res.status(200).json({
            username,
            pinned: [],
            rateLimited,
            source: rateLimited ? 'rate-limited' : 'unavailable',
          });
          return;
        }

        res.setHeader('Cache-Control', 'public, max-age=300');
        res.json({ username, pinned: [], rateLimited: false, source: 'empty' });
        return;
      }

      const enriched = await Promise.all(
        orderedRepos.map(async (repo) => {
          const fallbackImageUrl = `https://opengraph.githubassets.com/1/${encodeURIComponent(username)}/${encodeURIComponent(repo.name)}`;
          let previewImageUrl = fallbackImageUrl;
          let languages: string[] = repo.language ? [repo.language] : [];

          const [pageRes, langRes] = await Promise.allSettled([
            fetch(
              `https://github.com/${encodeURIComponent(username)}/${encodeURIComponent(repo.name)}`,
              {
                headers: { 'User-Agent': 'portfolio-app', Accept: 'text/html' },
                signal: AbortSignal.timeout(CONFIG.upstream.secondaryTimeoutMs),
              }
            ),
            fetch(
              `https://api.github.com/repos/${encodeURIComponent(username)}/${encodeURIComponent(repo.name)}/languages`,
              {
                headers: githubApiHeaders(),
                signal: AbortSignal.timeout(CONFIG.upstream.secondaryTimeoutMs),
              }
            ),
          ]);
console.log('[GitHub preview]', repo.name, {
  status: pageRes.status,
  httpStatus: pageRes.status === 'fulfilled'
    ? pageRes.value.status
    : undefined,
  error: pageRes.status === 'rejected'
    ? String(pageRes.reason)
    : undefined,
});
          if (pageRes.status === 'fulfilled' && pageRes.value.ok) {
            const pageHtml = await readResponseTextWithLimit(
              pageRes.value,
              CONFIG.upstream.maxRepoHtmlBytes,
              { truncate: true }
            );
            const ogMatch =
              pageHtml.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ??
              pageHtml.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
            const candidate = ogMatch
              ? safeHttpUrl(ogMatch[1].replace(/&amp;/g, '&'), [
                  'githubusercontent.com',
                  'githubassets.com',
                ])
              : null;
            if (candidate) previewImageUrl = candidate;
          }

          if (langRes.status === 'fulfilled' && langRes.value.ok) {
            const langMap = await readResponseJsonWithLimit<Record<string, number>>(
              langRes.value,
              128_000
            );
            if (langMap && typeof langMap === 'object') {
              const sortedLangs = Object.entries(langMap)
                .sort((a, b) => Number(b[1]) - Number(a[1]))
                .map(([lang]) => lang)
                .slice(0, 5);
              if (sortedLangs.length > 0) languages = sortedLangs;
            }
          }

          return {
            name: repo.name,
            fullName: repo.full_name,
            description: repo.description ?? '',
            language: repo.language ?? languages[0] ?? null,
            languages,
            topics: Array.isArray(repo.topics) ? repo.topics : [],
            stargazersCount: repo.stargazers_count ?? 0,
            forksCount: repo.forks_count ?? 0,
            htmlUrl:
              safeHttpUrl(repo.html_url, ['github.com']) ??
              `https://github.com/${encodeURIComponent(username)}/${encodeURIComponent(repo.name)}`,
            homepage: safeHttpUrl(repo.homepage),
            updatedAt: repo.pushed_at ?? repo.updated_at ?? null,
            previewImageUrl,
            fallbackImageUrl,
          };
        })
      );

      const payload = { username, pinned: enriched };
      cache.set(cacheKey, payload);
      staleCache.set(cacheKey, payload);
      setPublicCacheHeaders(res);
      res.json(payload);
    } catch {
      const stale = staleCache.get(cacheKey);
      if (stale) {
        res.setHeader('X-Data-Source', 'stale-cache');
        res.setHeader('Cache-Control', 'public, max-age=120');
        res.json(stale);
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({ username, pinned: [], rateLimited: false, source: 'unavailable' });
    }
  });

  router.get('/leetcode/:username', async (req: Request, res: Response) => {
    const username = req.params.username;
    if (!isValidLeetCodeUsername(username)) {
      res.status(400).json({ error: 'Invalid LeetCode username.' });
      return;
    }

    const cacheKey = `leetcode:${username.toLowerCase()}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      setPublicCacheHeaders(res);
      res.json(cached);
      return;
    }

    const query = `
      query userProfile($username: String!) {
        matchedUser(username: $username) {
          username
          submitStats: submitStatsGlobal {
            acSubmissionNum {
              difficulty
              count
            }
          }
          userCalendar {
            streak
            totalActiveDays
            submissionCalendar
          }
        }
        allQuestionsCount {
          difficulty
          count
        }
      }
    `;

    try {
      const response = await fetch('https://leetcode.com/graphql/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Referer: 'https://leetcode.com/',
        },
        body: JSON.stringify({ query, variables: { username } }),
        signal: AbortSignal.timeout(CONFIG.upstream.timeoutMs),
      });

      if (!response.ok) {
        res.status(502).json({ error: 'Unable to load LeetCode profile.' });
        return;
      }

      const json = await readResponseJsonWithLimit<LeetCodeGraphqlResponse>(
        response,
        CONFIG.upstream.maxJsonBytes
      );
      const matched = json?.data?.matchedUser;
      if (!matched) {
        res.status(404).json({ error: 'LeetCode user not found.' });
        return;
      }

      const payload = {
        username: matched.username ?? username,
        acSubmissionNum: matched.submitStats?.acSubmissionNum ?? [],
        allQuestionsCount: json.data?.allQuestionsCount ?? [],
        streak: matched.userCalendar?.streak ?? 0,
        totalActiveDays: matched.userCalendar?.totalActiveDays ?? 0,
        submissionCalendar: matched.userCalendar?.submissionCalendar ?? '{}',
      };

      cache.set(cacheKey, payload);
      setPublicCacheHeaders(res);
      res.json(payload);
    } catch {
      res.status(502).json({ error: 'LeetCode service temporarily unavailable.' });
    }
  });

  router.get('/pinterest/:username', async (req: Request, res: Response) => {
    const username = req.params.username;
    if (!isValidPinterestUsername(username)) {
      res.status(400).json({ error: 'Invalid Pinterest username.' });
      return;
    }

    const cacheKey = `pinterest:${username.toLowerCase()}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      setPublicCacheHeaders(res);
      res.json(cached);
      return;
    }

    try {
      const response = await fetch(
        `https://www.pinterest.com/${encodeURIComponent(username)}/feed.rss`,
        {
          headers: {
            'User-Agent': 'Mozilla/5.0',
            Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
          },
          signal: AbortSignal.timeout(CONFIG.upstream.pinterestTimeoutMs),
        }
      );

      if (!response.ok) {
        res.status(502).json({ error: 'Unable to load Pinterest feed.' });
        return;
      }

      const rawXml = await readResponseTextWithLimit(response, CONFIG.upstream.maxRssBytes, {
        truncate: false,
      });

      const items = [...rawXml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map((m) => m[1]);
      const seenImages = new Set<string>();
      const pins: Array<{
        id: string;
        title: string;
        description: string;
        imageUrl: string;
        fallbackImageUrl: string;
        pinUrl: string | null;
      }> = [];

      for (const block of items) {
        const titleRaw = block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '';
        const linkRaw = block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] ?? '';
        const guidRaw = block.match(/<guid[^>]*>([\s\S]*?)<\/guid>/i)?.[1] ?? '';
        const descRaw = block.match(/<description>([\s\S]*?)<\/description>/i)?.[1] ?? '';

        const descDecoded = decodeHtmlEntities(descRaw);
        const imgMatch = descDecoded.match(
          /https:\/\/i\.pinimg\.com\/(?:[0-9]+x|originals)\/[^"'\s<>)]+/i
        );
        if (!imgMatch) continue;

        const originalUrl = safeHttpUrl(imgMatch[0], ['i.pinimg.com']);
        if (!originalUrl) continue;

        const canonicalPath = originalUrl.replace(
          /https:\/\/i\.pinimg\.com\/(?:[0-9]+x|originals)\//i,
          ''
        );
        if (seenImages.has(canonicalPath)) continue;
        seenImages.add(canonicalPath);

        const highResUrl = originalUrl.replace(
          /https:\/\/i\.pinimg\.com\/[0-9]+x\//i,
          'https://i.pinimg.com/736x/'
        );

        const title = stripHtmlTags(titleRaw);
        const description = stripHtmlTags(descDecoded);
        const pinUrl = safeHttpUrl(stripHtmlTags(linkRaw), ['pinterest.com']);
        const id = stripHtmlTags(guidRaw) || pinUrl || canonicalPath;

        pins.push({
          id,
          title: title || 'Untitled',
          description,
          imageUrl: highResUrl,
          fallbackImageUrl: originalUrl,
          pinUrl,
        });
      }

      if (pins.length === 0) {
        res.status(404).json({ error: 'No public Pinterest pins found.' });
        return;
      }

      const payload = { username, pins };
      cache.set(cacheKey, payload);
      setPublicCacheHeaders(res);
      res.json(payload);
    } catch {
      res.status(502).json({ error: 'Pinterest service temporarily unavailable.' });
    }
  });

  // Always return JSON 404 for unknown API paths
  router.use((_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return router;
}
