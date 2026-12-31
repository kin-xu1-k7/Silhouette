import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { CODING_HANDLES } from '../data/portfolioData';
import { PinnedRepo, RepoDetailModal, RepoPreviewFrame } from './PinnedReposMarquee';
import { fetchPinnedRepos, getCachedPinnedRepos } from '../utils/dataCache';
import { useDialogFocus } from '../hooks/useDialogFocus';

interface ProjectsCarousel3DModalProps {
  onClose: () => void;
}

/**
 * Full-screen interactive 3D cylindrical carousel showcasing Kingshuk's live
 * pinned GitHub repository templates. Clicking any template opens the exact
 * same RepoDetailModal used inside the Skills & Practice section.
 */
export const ProjectsCarousel3DModal: React.FC<ProjectsCarousel3DModalProps> = ({
  onClose,
}) => {
  const [repos, setRepos] = useState<PinnedRepo[] | null>(() => getCachedPinnedRepos());
  const [error, setError] = useState(false);
  const [selectedRepo, setSelectedRepo] = useState<PinnedRepo | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const dialogRef = useDialogFocus<HTMLDivElement>(!selectedRepo);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const rotRef = useRef(0); // current cylinder angle (deg)
  const targetRotRef = useRef<number | null>(null); // used by arrow buttons
  const velRef = useRef(-8); // ambient gentle spin (deg/s)
  const inertiaRef = useRef(0);
  const draggingRef = useRef(false);
  const hoveredRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const dragStartXRef = useRef(0);
  const dragLastXRef = useRef(0);
  const dragLastTimeRef = useRef(0);
  const didDragRef = useRef(false);
  const modalOpenRef = useRef(false);

  const [dims, setDims] = useState({ cardW: 390, cardH: 195, radius: 440 });

  useEffect(() => {
    modalOpenRef.current = Boolean(selectedRepo);
  }, [selectedRepo]);

  // Read cached / deduplicated pinned GitHub repos (instant on repeat open)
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

  // Lock body scroll & Escape handler
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (selectedRepo) return;
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && repos && repos.length > 0) {
        const step = 360 / repos.length;
        const base = targetRotRef.current ?? rotRef.current;
        targetRotRef.current = Math.round((base - step) / step) * step;
      } else if (e.key === 'ArrowLeft' && repos && repos.length > 0) {
        const step = 360 / repos.length;
        const base = targetRotRef.current ?? rotRef.current;
        targetRotRef.current = Math.round((base + step) / step) * step;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, repos, selectedRepo]);

  // Responsive cylinder geometry for phone portrait, phone landscape, tablet, desktop
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const compute = () => {
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || window.innerHeight;
      const isCompact = w < 640 || h < 480;
      const cardW = isCompact
        ? Math.min(268, Math.round(w * 0.68))
        : w < 1024
        ? 340
        : 420;
      const cardH = Math.round(cardW / 2);
      const count = repos?.length || 4;
      const minRadius = Math.round((cardW * 0.62) / Math.tan(Math.PI / Math.max(3, count)));
      const maxRadius = isCompact ? Math.round(w * 0.48) : Math.round(Math.min(w * 0.34, 480));
      const radius = Math.max(210, Math.min(maxRadius, Math.max(minRadius, isCompact ? 230 : 380)));
      setDims({ cardW, cardH, radius });
    };

    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(el);
    return () => ro.disconnect();
  }, [repos?.length]);

  // Buttery 60fps 3D cylindrical carousel loop
  useEffect(() => {
    if (!repos || repos.length === 0) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const count = repos.length;
    const step = 360 / count;
    const BASE_SPIN = reducedMotion ? 0 : -11; // deg/s

    let rafId = 0;
    let lastTime = performance.now();
    let lastFront = -1;

    const renderRing = () => {
      const { radius } = dims;
      let bestIdx = 0;
      let bestCos = -2;

      for (let i = 0; i < count; i++) {
        const node = cardRefs.current[i];
        if (!node) continue;

        const angleDeg = rotRef.current + i * step;
        const rad = (angleDeg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);

        if (cos > bestCos) {
          bestCos = cos;
          bestIdx = i;
        }

        const x = sin * radius;
        const z = cos * radius;
        // Gently face outward along cylinder while subtly scaling depth for crisp focus
        const scale = 0.72 + ((cos + 1) / 2) * 0.32;
        const opacity = 0.24 + Math.pow((cos + 1) / 2, 1.45) * 0.76;

        node.style.transform = `translate3d(${x.toFixed(1)}px, 0px, ${z.toFixed(1)}px) rotateY(${angleDeg.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        node.style.opacity = opacity.toFixed(3);
        node.style.zIndex = String(Math.round((cos + 1) * 100));
      }

      if (bestIdx !== lastFront) {
        lastFront = bestIdx;
        setActiveIdx(bestIdx);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!draggingRef.current) {
        if (targetRotRef.current !== null) {
          const diff = targetRotRef.current - rotRef.current;
          rotRef.current += diff * (1 - Math.exp(-8.5 * dt));
          if (Math.abs(diff) < 0.08) {
            rotRef.current = targetRotRef.current;
            targetRotRef.current = null;
          }
        } else {
          const paused = hoveredRef.current || modalOpenRef.current || reducedMotion;
          const targetVel = paused ? 0 : BASE_SPIN;
          velRef.current += (targetVel - velRef.current) * (1 - Math.exp(-5.5 * dt));
          inertiaRef.current *= Math.exp(-3.4 * dt);
          rotRef.current += (velRef.current + inertiaRef.current) * dt;
        }
      }

      renderRing();
      if (!document.hidden) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && !rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    renderRing();
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [dims, repos]);

  const stepCarousel = (dir: -1 | 1) => {
    if (!repos || repos.length === 0) return;
    const step = 360 / repos.length;
    const base = targetRotRef.current ?? rotRef.current;
    inertiaRef.current = 0;
    targetRotRef.current = Math.round((base + dir * step) / step) * step;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointerIdRef.current = e.pointerId;
    dragStartXRef.current = e.clientX;
    dragLastXRef.current = e.clientX;
    dragLastTimeRef.current = performance.now();
    didDragRef.current = false;
    draggingRef.current = false;
    inertiaRef.current = 0;
    targetRotRef.current = null;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    const totalDx = e.clientX - dragStartXRef.current;
    if (!draggingRef.current && Math.abs(totalDx) > 7) {
      draggingRef.current = true;
      didDragRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (!draggingRef.current) return;

    const now = performance.now();
    const dx = e.clientX - dragLastXRef.current;
    const dt = Math.max(8, now - dragLastTimeRef.current);
    dragLastXRef.current = e.clientX;
    dragLastTimeRef.current = now;

    rotRef.current += dx * 0.28;
    inertiaRef.current = Math.max(-220, Math.min(220, (dx / dt) * 280));
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    if (draggingRef.current) {
      draggingRef.current = false;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      window.setTimeout(() => {
        didDragRef.current = false;
      }, 60);
    }
  };

  const activeRepo = repos?.[activeIdx];

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Pinned GitHub Projects 3D Carousel"
      className="fixed inset-0 z-[135] bg-[#0e1114]/96 backdrop-blur-[10px] text-white flex flex-col animate-modal-fade overflow-hidden"
    >
      {/* Subtle warm radial spotlight behind the 3D carousel ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 62% 54% at 50% 52%, rgba(191,136,79,0.14) 0%, rgba(14,17,20,0) 72%)',
        }}
      />

      {/* Minimal top header */}
      <div className="relative z-10 flex items-center justify-between gap-4 px-5 sm:px-10 py-4 border-b border-white/[0.08] shrink-0">
        <div className="min-w-0 flex items-baseline gap-3">
          <h2 className="font-pdf-serif text-[1.8rem] sm:text-[2.2rem] font-normal text-[#fdfedb] m-0 leading-none">
            Projects
          </h2>
          {repos && (
            <span className="font-['Courier_New',Courier,monospace] text-[11px] tracking-[0.12em] text-white/45 tabular-nums">
              {String(activeIdx + 1).padStart(2, '0')} / {String(repos.length).padStart(2, '0')}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close projects carousel"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#fdfedb] text-[#111417] hover:bg-[#ecc130] font-pdf-sans font-semibold text-xs uppercase tracking-[0.06em] px-4 h-10 border-0 cursor-pointer transition-colors shrink-0"
        >
          <span>Close</span>
          <X className="w-3.5 h-3.5" strokeWidth={2.2} />
        </button>
      </div>

      {/* 3D Cylindrical Carousel Stage */}
      <div
        ref={stageRef}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') hoveredRef.current = true;
        }}
        onPointerLeave={() => {
          hoveredRef.current = false;
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onWheel={(e) => {
          const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
          if (Math.abs(delta) > 2) {
            targetRotRef.current = null;
            inertiaRef.current = Math.max(-220, Math.min(220, inertiaRef.current - delta * 0.6));
          }
        }}
        className="relative z-10 flex-1 min-h-0 flex items-center justify-center overflow-hidden select-none touch-none cursor-grab active:cursor-grabbing"
        style={{ perspective: '1300px' }}
      >
        {error ? (
          <p className="font-pdf-sans text-sm text-white/65 px-6 text-center m-0">
            Couldn’t load pinned repositories right now.{' '}
            <a
              href={CODING_HANDLES.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#ecc130] underline underline-offset-4"
            >
              View on GitHub
            </a>
          </p>
        ) : !repos ? (
          <div className="w-[300px] sm:w-[400px] aspect-[2/1] rounded-xl bg-white/[0.05] border border-white/10 animate-pulse" />
        ) : (
          <div
            className="relative flex items-center justify-center"
            style={{
              width: `${dims.cardW}px`,
              height: `${dims.cardH}px`,
              transformStyle: 'preserve-3d',
            }}
          >
            {repos.map((repo, i) => (
              <button
                key={repo.fullName || repo.name}
                ref={(node) => {
                  cardRefs.current[i] = node;
                }}
                type="button"
                aria-label={`View details for ${repo.name}`}
                onClick={(e) => {
                  if (didDragRef.current) {
                    e.preventDefault();
                    return;
                  }
                  setSelectedRepo(repo);
                }}
                className="absolute top-0 left-0 p-0 rounded-xl overflow-hidden border border-white/14 hover:border-[#ecc130] bg-[#12161a] shadow-[0_28px_68px_rgba(0,0,0,0.62)] cursor-pointer will-change-transform transition-[border-color,box-shadow] duration-200 focus-visible:border-[#ecc130]"
                style={{
                  width: `${dims.cardW}px`,
                  height: `${dims.cardH}px`,
                  transformOrigin: 'center center',
                }}
              >
                <RepoPreviewFrame repo={repo} variant="card" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bottom control row */}
      <div className="relative z-10 flex items-center justify-between gap-4 px-5 sm:px-10 py-4 border-t border-white/[0.08] shrink-0">
        <div className="min-w-0">
          <p className="font-pdf-serif text-[1.25rem] sm:text-[1.45rem] text-[#fdfedb] m-0 leading-none truncate">
            {activeRepo ? activeRepo.name : ''}
          </p>
          <p className="font-pdf-sans text-[12px] text-white/45 m-0 mt-1 hidden sm:block">
            Drag to rotate · Click any template for details
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-label="Rotate carousel left"
            onClick={() => stepCarousel(1)}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-white/18 text-white/90 hover:border-[#ecc130] hover:text-[#ecc130] bg-transparent cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.7} />
          </button>
          <button
            type="button"
            aria-label="Rotate carousel right"
            onClick={() => stepCarousel(-1)}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-white/18 text-white/90 hover:border-[#ecc130] hover:text-[#ecc130] bg-transparent cursor-pointer transition-colors"
          >
            <ArrowRight className="w-4 h-4" strokeWidth={1.7} />
          </button>
        </div>
      </div>

      {/* Exact same RepoDetailModal mechanism used in Skills & Practice */}
      {selectedRepo && (
        <RepoDetailModal
          repo={selectedRepo}
          onClose={() => setSelectedRepo(null)}
        />
      )}
    </div>,
    document.body
  );
};
