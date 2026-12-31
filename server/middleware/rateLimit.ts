import type { NextFunction, Request, Response } from 'express';
import { CONFIG } from '../config.ts';

interface RateBucket {
  count: number;
  resetAt: number;
}

/**
 * Lightweight in-memory per-IP rate limiter for public API proxy routes.
 * Note: For multi-instance deployments, replace with a shared store such as Redis.
 */
export function createRateLimiter(options?: {
  windowMs?: number;
  maxRequests?: number;
  maxBuckets?: number;
}) {
  const windowMs = options?.windowMs ?? CONFIG.rateLimit.windowMs;
  const maxRequests = options?.maxRequests ?? CONFIG.rateLimit.maxRequests;
  const maxBuckets = options?.maxBuckets ?? CONFIG.rateLimit.maxBuckets;
  const buckets = new Map<string, RateBucket>();

  return function apiRateLimit(req: Request, res: Response, next: NextFunction): void {
    if (req.path === '/health') {
      next();
      return;
    }

    const now = Date.now();
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    let bucket = buckets.get(ip);

    if (!bucket || now > bucket.resetAt) {
      if (buckets.size >= maxBuckets) {
        for (const [k, v] of buckets) {
          if (now > v.resetAt) buckets.delete(k);
        }
        if (buckets.size >= maxBuckets) {
          const oldest = buckets.keys().next().value;
          if (oldest !== undefined) buckets.delete(oldest);
        }
      }
      bucket = { count: 1, resetAt: now + windowMs };
      buckets.set(ip, bucket);
    } else {
      bucket.count += 1;
    }

    const remaining = Math.max(0, maxRequests - bucket.count);
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (bucket.count > maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }

    next();
  };
}
