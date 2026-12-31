import { CODING_HANDLES, GALLERY_ITEMS } from '../data/portfolioData';
import type { PinnedRepo } from '../components/PinnedReposMarquee';
import type { GalleryPin } from '../components/ConcaveInfiniteGallery';

const BACKUP_PINS: GalleryPin[] = GALLERY_ITEMS.map((item) => ({
  id: item.id,
  title: item.title,
  description: item.subtitle,
  imageUrl: item.imageUrl,
  fallbackImageUrl: item.imageUrl,
  pinUrl: null,
}));

let pinnedCache: PinnedRepo[] | null = null;
let pinnedPromise: Promise<PinnedRepo[] | null> | null = null;

let pinterestCache: GalleryPin[] | null = null;
let pinterestPromise: Promise<GalleryPin[]> | null = null;

/** Deduplicated in-memory fetch for pinned GitHub repositories (0ms on repeat opens) */
export function getCachedPinnedRepos(): PinnedRepo[] | null {
  return pinnedCache;
}

export function fetchPinnedRepos(): Promise<PinnedRepo[] | null> {
  if (pinnedCache) return Promise.resolve(pinnedCache);
  if (pinnedPromise) return pinnedPromise;

  pinnedPromise = (async () => {
    try {
      const res = await fetch(`/api/github/${CODING_HANDLES.github}/pinned`);
      if (!res.ok) return null;
      const json = (await res.json()) as { pinned?: PinnedRepo[]; rateLimited?: boolean };
      if (Array.isArray(json.pinned) && json.pinned.length > 0) {
        if (!json.rateLimited) {
          pinnedCache = json.pinned;
        }
        return json.pinned;
      }
      return null;
    } catch {
      return null;
    } finally {
      pinnedPromise = null;
    }
  })();

  return pinnedPromise;
}

/** Deduplicated in-memory fetch for @kinxuk Pinterest pins (seamless fallback to portfolio photos) */
export function getCachedPinterestPins(): GalleryPin[] {
  return pinterestCache ?? BACKUP_PINS;
}

export function fetchPinterestPins(): Promise<GalleryPin[]> {
  if (pinterestCache) return Promise.resolve(pinterestCache);
  if (pinterestPromise) return pinterestPromise;

  pinterestPromise = (async () => {
    try {
      const res = await fetch(`/api/pinterest/${CODING_HANDLES.pinterest}`);
      if (!res.ok) return BACKUP_PINS;
      const json = (await res.json()) as { pins?: GalleryPin[] };
      if (Array.isArray(json.pins) && json.pins.length > 0) {
        pinterestCache = json.pins;
        return json.pins;
      }
      return BACKUP_PINS;
    } catch {
      return BACKUP_PINS;
    } finally {
      pinterestPromise = null;
    }
  })();

  return pinterestPromise;
}

/** Silently warm live API caches during intro loader so scrolling & 3D modals feel instantaneous */
export function prefetchPortfolioApis(): void {
  void fetchPinnedRepos();
  void fetchPinterestPins();
}
