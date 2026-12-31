import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, Calendar, ExternalLink, GitFork, Star, X } from 'lucide-react';
import { CODING_HANDLES } from '../data/portfolioData';
import { fetchPinnedRepos, getCachedPinnedRepos } from '../utils/dataCache';
import { useDialogFocus } from '../hooks/useDialogFocus';

export interface PinnedRepo {
  name: string;
  fullName: string;
  description: string;
  language: string | null;
  languages: string[];
  topics: string[];
  stargazersCount: number;
  forksCount: number;
  htmlUrl: string;
  homepage: string | null;
  updatedAt: string | null;
  previewImageUrl: string;
  fallbackImageUrl: string;
}

const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#f9bb18',
  Java: '#bf884f',
  Python: '#3572A5',
  C: '#9aa4b2',
  HTML: '#e34c26',
  CSS: '#7f5af0',
  Dockerfile: '#149682',
  PowerShell: '#5391fe',
  SQL: '#ecc130',
};

function formatUpdatedDate(iso: string | null): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

interface RepoPreviewFrameProps {
  repo: PinnedRepo;
  variant: 'card' | 'modal';
}

export const RepoPreviewFrame: React.FC<RepoPreviewFrameProps> = ({ repo, variant }) => {
  const [stage, setStage] = useState<'primary' | 'fallback' | 'designed'>('primary');

  const src = stage === 'primary' ? repo.previewImageUrl : repo.fallbackImageUrl;
  const dotColor = (repo.language && LANG_COLORS[repo.language]) || '#bf884f';

  if (stage === 'designed') {
    return (
      <div
        className={`relative w-full h-full flex flex-col justify-between p-5 bg-[#111518] overflow-hidden select-none ${
          variant === 'modal' ? 'p-8' : ''
        }`}
      >
        <div
          className="absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(253,254,219,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(253,254,219,0.22) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
          }}
        />
        <div className="relative h-[3px] w-16 rounded-full bg-gradient-to-r from-[#015c50] via-[#bf884f] to-[#f9bb18]" />

        <div className="relative">
          <p className="font-['Courier_New',Courier,monospace] text-[10px] uppercase tracking-[0.14em] text-[#f9bb18] m-0 mb-1.5">
            {CODING_HANDLES.github} /
          </p>
          <p
            className={`font-pdf-serif text-[#fdfedb] leading-none m-0 ${
              variant === 'modal' ? 'text-4xl sm:text-5xl' : 'text-3xl'
            }`}
          >
            {repo.name}
          </p>
        </div>

        <div className="relative flex items-center gap-2 text-[11px] font-['Courier_New',Courier,monospace] text-white/60">
          {repo.language && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full inline-block"
                style={{ backgroundColor: dotColor }}
              />
              {repo.language}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${repo.name} repository preview template`}
      loading={variant === 'modal' ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      onError={() => setStage((prev) => (prev === 'primary' ? 'fallback' : 'designed'))}
      className="w-full h-full object-cover object-center select-none pointer-events-none"
    />
  );
};

interface RepoCardProps {
  repo: PinnedRepo;
  onSelect: (repo: PinnedRepo) => void;
  shouldIgnoreClick: () => boolean;
  tabIndex?: number;
}

const RepoCard: React.FC<RepoCardProps> = ({ repo, onSelect, shouldIgnoreClick, tabIndex }) => {
  const cardRef = useRef<HTMLButtonElement | null>(null);
  const sheenRef = useRef<HTMLSpanElement | null>(null);
  const borderGlowRef = useRef<HTMLSpanElement | null>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const reducedMotionRef = useRef(false);

  useEffect(() => {
    reducedMotionRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const handlePointerEnter = () => {
    if (cardRef.current) {
      rectRef.current = cardRef.current.getBoundingClientRect();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== 'mouse' || reducedMotionRef.current) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = rectRef.current ?? el.getBoundingClientRect();
    rectRef.current = rect;
    if (rect.width === 0 || rect.height === 0) return;

    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const nx = px - 0.5;
    const ny = py - 0.5;

    const rotX = (-ny * 12).toFixed(2);
    const rotY = (nx * 13).toFixed(2);

    el.style.transition =
      'transform 120ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease, box-shadow 260ms ease, border-color 240ms ease';
    el.style.transform = `perspective(920px) rotateX(${rotX}deg) rotateY(${rotY}deg) translate3d(0, -4px, 0) scale3d(1.032, 1.032, 1.032)`;
    el.style.zIndex = '20';

    if (sheenRef.current) {
      const xPct = (px * 100).toFixed(1);
      const yPct = (py * 100).toFixed(1);
      sheenRef.current.style.opacity = '1';
      sheenRef.current.style.background = `radial-gradient(280px circle at ${xPct}% ${yPct}%, rgba(253,254,219,0.26) 0%, rgba(249,187,24,0.09) 34%, transparent 72%)`;
    }

    if (borderGlowRef.current) {
      const xPct = (px * 100).toFixed(1);
      const yPct = (py * 100).toFixed(1);
      borderGlowRef.current.style.opacity = '1';
      borderGlowRef.current.style.background = `radial-gradient(220px circle at ${xPct}% ${yPct}%, rgba(249,187,24,0.55) 0%, transparent 70%)`;
    }
  };

  const resetTilt = () => {
    rectRef.current = null;
    const el = cardRef.current;
    if (el) {
      el.style.transition =
        'transform 460ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease, box-shadow 360ms ease, border-color 300ms ease';
      el.style.transform = 'perspective(920px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0) scale3d(1, 1, 1)';
      el.style.zIndex = '';
    }
    if (sheenRef.current) {
      sheenRef.current.style.opacity = '0';
    }
    if (borderGlowRef.current) {
      borderGlowRef.current.style.opacity = '0';
    }
  };

  return (
    <button
      ref={cardRef}
      type="button"
      tabIndex={tabIndex}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      onBlur={resetTilt}
      onClick={(e) => {
        if (shouldIgnoreClick()) {
          e.preventDefault();
          return;
        }
        onSelect(repo);
      }}
      aria-label={`View details for ${repo.name}`}
      className="pinned-repo-card group relative shrink-0 w-[250px] sm:w-[320px] md:w-[360px] lg:w-[410px] aspect-[2/1] text-left rounded-xl overflow-hidden border border-white/12 bg-[#0e1114] cursor-pointer p-0 will-change-transform hover:border-[#f9bb18]/50 hover:shadow-[0_24px_48px_rgba(0,0,0,0.55)] focus-visible:border-[#f9bb18]"
      style={{
        transform: 'perspective(920px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0) scale3d(1, 1, 1)',
      }}
    >
      <RepoPreviewFrame repo={repo} variant="card" />

      {/* Glossy diagonal ambient sheen on hover */}
      <span
        ref={sheenRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 ease-out mix-blend-screen"
      />

      {/* Soft cursor-tracked golden edge highlight */}
      <span
        ref={borderGlowRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-xl opacity-0 transition-opacity duration-300 ease-out"
        style={{
          padding: '1px',
          WebkitMask:
            'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />
    </button>
  );
};

interface RepoDetailModalProps {
  repo: PinnedRepo;
  onClose: () => void;
}

export const RepoDetailModal: React.FC<RepoDetailModalProps> = ({ repo, onClose }) => {
  const dialogRef = useDialogFocus<HTMLDivElement>(true);
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const techTags = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const tag of [...repo.languages, ...repo.topics]) {
      const cleaned = tag.trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(cleaned);
      }
    }
    return out;
  }, [repo.languages, repo.topics]);

  const dotColor = (repo.language && LANG_COLORS[repo.language]) || '#bf884f';

  return createPortal(
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center p-4 sm:p-6 bg-black/78 backdrop-blur-[4px] animate-modal-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pinned-repo-modal-title"
    >
      <div
        ref={dialogRef}
        className="relative w-full max-w-[680px] max-h-[90vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#1a1e22] text-white shadow-[0_32px_90px_rgba(0,0,0,0.65)]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close repository details"
          className="absolute top-3.5 right-3.5 z-10 inline-flex items-center justify-center w-9 h-9 rounded-full bg-black/65 hover:bg-black text-white/85 hover:text-white border border-white/15 cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" strokeWidth={2} />
        </button>

        <div className="relative w-full aspect-[2/1] max-h-[340px] bg-[#0e1114] border-b border-white/10 overflow-hidden">
          <RepoPreviewFrame repo={repo} variant="modal" />
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3
              id="pinned-repo-modal-title"
              className="font-pdf-serif font-normal text-[2.25rem] sm:text-[2.75rem] leading-[0.98] text-[#fdfedb] m-0"
            >
              {repo.name}
            </h3>
            <span className="font-['Courier_New',Courier,monospace] text-[11px] uppercase tracking-[0.1em] text-[#bf884f]">
              Pinned · @{CODING_HANDLES.github}
            </span>
          </div>

          <p className="mt-4 mb-0 font-pdf-sans text-[14.5px] sm:text-[15px] leading-[1.65] text-white/78">
            {repo.description || 'Pinned project repository on GitHub.'}
          </p>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 py-4 border-y border-white/10">
            <div>
              <span className="block font-['Courier_New',Courier,monospace] text-[10px] uppercase tracking-[0.08em] text-white/45 mb-1">
                Stars
              </span>
              <span className="inline-flex items-center gap-1.5 font-pdf-sans font-semibold text-sm text-[#fdfedb] tabular-nums">
                <Star className="w-3.5 h-3.5 text-[#f9bb18]" strokeWidth={1.9} />
                {repo.stargazersCount}
              </span>
            </div>

            <div>
              <span className="block font-['Courier_New',Courier,monospace] text-[10px] uppercase tracking-[0.08em] text-white/45 mb-1">
                Forks
              </span>
              <span className="inline-flex items-center gap-1.5 font-pdf-sans font-semibold text-sm text-[#fdfedb] tabular-nums">
                <GitFork className="w-3.5 h-3.5 text-white/75" strokeWidth={1.9} />
                {repo.forksCount}
              </span>
            </div>

            <div>
              <span className="block font-['Courier_New',Courier,monospace] text-[10px] uppercase tracking-[0.08em] text-white/45 mb-1">
                Updated
              </span>
              <span className="inline-flex items-center gap-1.5 font-pdf-sans font-semibold text-sm text-[#fdfedb] whitespace-nowrap">
                <Calendar className="w-3.5 h-3.5 text-white/75" strokeWidth={1.9} />
                {formatUpdatedDate(repo.updatedAt)}
              </span>
            </div>

            <div>
              <span className="block font-['Courier_New',Courier,monospace] text-[10px] uppercase tracking-[0.08em] text-white/45 mb-1">
                Primary
              </span>
              <span className="inline-flex items-center gap-1.5 font-pdf-sans font-semibold text-sm text-[#fdfedb]">
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                  style={{ backgroundColor: dotColor }}
                />
                {repo.language || 'Code'}
              </span>
            </div>
          </div>

          {techTags.length > 0 && (
            <div className="mt-5">
              <span className="block font-['Courier_New',Courier,monospace] text-[10.5px] uppercase tracking-[0.08em] text-[#bf884f] mb-2.5">
                Tech &amp; Languages
              </span>
              <div className="flex flex-wrap gap-1.5">
                {techTags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center rounded-full px-3 py-1 font-pdf-sans text-xs bg-white/[0.04] text-white/88 border border-white/12"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href={repo.htmlUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#f9bb18] hover:bg-[#fdfedb] text-[#14171a] font-pdf-display font-extrabold text-xs uppercase tracking-[0.08em] px-5 py-2.5 no-underline transition-colors"
            >
              <span>View on GitHub</span>
              <ArrowUpRight className="w-4 h-4" strokeWidth={2} />
            </a>

            {repo.homepage && (
              <a
                href={repo.homepage}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/20 hover:border-[#fdfedb] text-[#fdfedb] font-pdf-display font-bold text-xs uppercase tracking-[0.08em] px-5 py-2.5 no-underline transition-colors"
              >
                <span>Live Demo</span>
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={2} />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export const PinnedReposMarquee: React.FC = () => {
  const [repos, setRepos] = useState<PinnedRepo[] | null>(() => getCachedPinnedRepos());
  const [error, setError] = useState(false);
  const [selectedRepo, setSelectedRepo] = useState<PinnedRepo | null>(null);

  // Refs for buttery 60fps rAF marquee physics (zero React re-renders per frame)
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const firstHalfRef = useRef<HTMLDivElement | null>(null);

  const halfWidthRef = useRef(0);
  const offsetRef = useRef(0);
  const currentVelRef = useRef(-38); // base gentle leftward drift (px/s)
  const scrollBoostRef = useRef(0);
  const inertiaVelRef = useRef(0);

  const hoveredRef = useRef(false);
  const modalOpenRef = useRef(false);
  const draggingRef = useRef(false);
  const dragPointerIdRef = useRef<number | null>(null);
  const dragStartXRef = useRef(0);
  const dragLastXRef = useRef(0);
  const dragLastTimeRef = useRef(0);
  const didDragRef = useRef(false);
  const wakeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    modalOpenRef.current = Boolean(selectedRepo);
    if (!selectedRepo) wakeRef.current?.();
  }, [selectedRepo]);

  useEffect(() => {
    if (repos) return;
    let cancelled = false;

    fetchPinnedRepos().then((data) => {
      if (cancelled) return;
      if (data && data.length > 0) setRepos(data);
      else setError(true);
    });

    return () => {
      cancelled = true;
    };
  }, [repos]);

  const loopHalf = useMemo(() => {
    if (!repos || repos.length === 0) return [] as PinnedRepo[];
    if (repos.length >= 4) return repos;
    const repeated: PinnedRepo[] = [];
    while (repeated.length < 4) {
      repeated.push(...repos);
    }
    return repeated;
  }, [repos]);

  // Continuous GPU rAF loop: blends gentle drift, scroll velocity momentum, hover ease-stop, and drag inertia
  useEffect(() => {
    if (!repos || loopHalf.length === 0) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const measure = () => {
      if (firstHalfRef.current) {
        halfWidthRef.current = firstHalfRef.current.getBoundingClientRect().width;
      }
    };
    measure();

    const ro = new ResizeObserver(measure);
    if (firstHalfRef.current) ro.observe(firstHalfRef.current);

    let lastScrollY = window.scrollY;
    let lastScrollTime = performance.now();

    const handleScroll = () => {
      const now = performance.now();
      const y = window.scrollY;
      const dy = y - lastScrollY;
      const dt = Math.max(16, now - lastScrollTime);
      lastScrollY = y;
      lastScrollTime = now;

      // Scroll down nudges leftward drift faster; scroll up gently pulls reverse
      const rawImpulse = (-dy / dt) * 145;
      scrollBoostRef.current = Math.max(
        -240,
        Math.min(240, scrollBoostRef.current + rawImpulse * 0.45)
      );
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    let rafId = 0;
    let lastFrame = performance.now();
    let isNearViewport = true;
    const BASE_DRIFT = -38; // px/s

    const tick = (now: number) => {
      rafId = 0;
      if (!isNearViewport) return;

      const dt = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;

      const halfW = halfWidthRef.current;
      const track = trackRef.current;

      if (halfW > 0 && track) {
        if (!draggingRef.current) {
          const paused = hoveredRef.current || modalOpenRef.current;
          const targetBase = paused ? 0 : BASE_DRIFT;
          const easeRate = paused ? 7.5 : 4.2;
          currentVelRef.current +=
            (targetBase - currentVelRef.current) * (1 - Math.exp(-easeRate * dt));

          scrollBoostRef.current *= Math.exp(-4.6 * dt);
          inertiaVelRef.current *= Math.exp(-3.4 * dt);

          const totalVel =
            currentVelRef.current +
            (paused ? 0 : scrollBoostRef.current) +
            inertiaVelRef.current;

          let next = offsetRef.current + totalVel * dt;
          while (next <= -halfW) next += halfW;
          while (next > 0) next -= halfW;
          offsetRef.current = next;
        }

        track.style.transform = `translate3d(${offsetRef.current.toFixed(2)}px, 0, 0)`;
      }

      const paused = hoveredRef.current || modalOpenRef.current;
      const stillMoving =
        draggingRef.current ||
        !paused ||
        Math.abs(currentVelRef.current) > 0.1 ||
        Math.abs(inertiaVelRef.current) > 0.1 ||
        Math.abs(scrollBoostRef.current) > 0.1;

      if (stillMoving && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const startLoop = () => {
      if (!rafId && isNearViewport && !document.hidden) {
        lastFrame = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };
    wakeRef.current = startLoop;

    const io = new IntersectionObserver(
      (entries) => {
        isNearViewport = entries.some((entry) => entry.isIntersecting);
        if (isNearViewport) {
          startLoop();
        } else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { rootMargin: '200px 0px', threshold: 0 }
    );
    if (viewportRef.current) io.observe(viewportRef.current);

    const onVisibilityChange = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && isNearViewport) {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    startLoop();

    return () => {
      wakeRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      io.disconnect();
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      ro.disconnect();
    };
  }, [repos, loopHalf.length]);

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragPointerIdRef.current = e.pointerId;
    dragStartXRef.current = e.clientX;
    dragLastXRef.current = e.clientX;
    dragLastTimeRef.current = performance.now();
    didDragRef.current = false;
    draggingRef.current = false;
    inertiaVelRef.current = 0;
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPointerIdRef.current !== e.pointerId) return;

    const totalDx = e.clientX - dragStartXRef.current;
    if (!draggingRef.current && Math.abs(totalDx) > 6) {
      draggingRef.current = true;
      didDragRef.current = true;
      viewportRef.current?.setAttribute('data-dragging', 'true');
      e.currentTarget.setPointerCapture(e.pointerId);
    }

    if (!draggingRef.current) return;

    const now = performance.now();
    const dx = e.clientX - dragLastXRef.current;
    const dt = Math.max(8, now - dragLastTimeRef.current);
    dragLastXRef.current = e.clientX;
    dragLastTimeRef.current = now;

    const halfW = halfWidthRef.current;
    if (halfW > 0) {
      let next = offsetRef.current + dx;
      while (next <= -halfW) next += halfW;
      while (next > 0) next -= halfW;
      offsetRef.current = next;
    }

    const instVel = (dx / dt) * 1000;
    inertiaVelRef.current = Math.max(-520, Math.min(520, instVel));
    wakeRef.current?.();
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPointerIdRef.current !== e.pointerId) return;
    dragPointerIdRef.current = null;
    if (draggingRef.current) {
      draggingRef.current = false;
      viewportRef.current?.setAttribute('data-dragging', 'false');
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      // Reset didDrag flag after the trailing click event finishes
      window.setTimeout(() => {
        didDragRef.current = false;
      }, 60);
    }
  };

  const shouldIgnoreClick = useCallback(() => didDragRef.current, []);

  return (
    <div className="mt-6 rounded-2xl border border-white/12 bg-[#1a1e22] py-5 sm:py-7 overflow-hidden">
      {/* Header row */}
      <div className="px-5 sm:px-7 flex flex-wrap items-center justify-between gap-2 mb-5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="font-pdf-display font-extrabold text-sm sm:text-base uppercase tracking-[0.06em] text-white m-0">
            Pinned Repositories
          </h3>
        </div>
      </div>

      {error ? (
        <div className="mx-5 sm:mx-7 py-10 text-center border border-dashed border-white/12 rounded-xl">
          <p className="font-pdf-sans text-sm text-white/60 m-0">
            Couldn’t load pinned repositories right now.{' '}
            <a
              href={CODING_HANDLES.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#f9bb18] underline underline-offset-4"
            >
              View on GitHub
            </a>
          </p>
        </div>
      ) : !repos ? (
        <div className="px-5 sm:px-7 flex gap-5 overflow-hidden">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="shrink-0 w-[250px] sm:w-[320px] md:w-[360px] lg:w-[410px] aspect-[2/1] rounded-xl overflow-hidden border border-white/10 bg-white/[0.04] animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div
          ref={viewportRef}
          data-dragging="false"
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') hoveredRef.current = true;
          }}
          onPointerLeave={() => {
            hoveredRef.current = false;
            wakeRef.current?.();
          }}
          onPointerDown={handleViewportPointerDown}
          onPointerMove={handleViewportPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="pinned-marquee-viewport pinned-marquee-mask w-full overflow-hidden py-3 -my-2"
        >
          <div ref={trackRef} className="pinned-marquee-track">
            {/* First seamless track copy */}
            <div ref={firstHalfRef} className="flex items-stretch gap-5 pr-5">
              {loopHalf.map((repo, idx) => (
                <RepoCard
                  key={`a-${repo.name}-${idx}`}
                  repo={repo}
                  onSelect={setSelectedRepo}
                  shouldIgnoreClick={shouldIgnoreClick}
                />
              ))}
            </div>
            {/* Second identical track copy for infinite loop */}
            <div className="flex items-stretch gap-5 pr-5" aria-hidden="true">
              {loopHalf.map((repo, idx) => (
                <RepoCard
                  key={`b-${repo.name}-${idx}`}
                  repo={repo}
                  tabIndex={-1}
                  onSelect={setSelectedRepo}
                  shouldIgnoreClick={shouldIgnoreClick}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {selectedRepo && (
        <RepoDetailModal
          repo={selectedRepo}
          onClose={() => setSelectedRepo(null)}
        />
      )}
    </div>
  );
};
