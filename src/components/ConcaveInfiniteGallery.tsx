import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight, X } from 'lucide-react';
import { CODING_HANDLES } from '../data/portfolioData';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { fetchPinterestPins, getCachedPinterestPins } from '../utils/dataCache';
import { mod, parseCaption, pickPinIndex } from '../utils/portfolioLogic';

export interface GalleryPin {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  fallbackImageUrl: string;
  pinUrl: string | null;
}

interface TileSlot {
  key: string;
  slotX: number;
  slotY: number;
}

interface PinTileImageProps {
  src: string;
  fallbackSrc: string;
  alt: string;
  className?: string;
  eager?: boolean;
}

const PinTileImage: React.FC<PinTileImageProps> = ({
  src,
  fallbackSrc,
  alt,
  className = '',
  eager = false,
}) => {
  const [useFallback, setUseFallback] = useState(false);

  useEffect(() => {
    setUseFallback(false);
  }, [src]);

  return (
    <img
      src={useFallback ? fallbackSrc : src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => {
        if (!useFallback && fallbackSrc && fallbackSrc !== src) {
          setUseFallback(true);
        }
      }}
      className={className}
    />
  );
};

interface PinLightboxProps {
  pins: GalleryPin[];
  activeIndex: number;
  onChangeIndex: (next: number) => void;
  onClose: () => void;
}

export const PinLightbox: React.FC<PinLightboxProps> = ({
  pins,
  activeIndex,
  onChangeIndex,
  onClose,
}) => {
  const pin = pins[activeIndex];
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const dialogRef = useDialogFocus<HTMLDivElement>(Boolean(pin));

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        onChangeIndex((activeIndex + 1) % pins.length);
      } else if (e.key === 'ArrowLeft') {
        onChangeIndex((activeIndex - 1 + pins.length) % pins.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [activeIndex, onChangeIndex, onClose, pins.length]);

  if (!pin) return null;

  const { headline: titleHeadline, tags } = parseCaption(pin.title);
  const { headline: descHeadline } = parseCaption(pin.description);
  const hasDistinctDescription =
    descHeadline.trim().length > 0 &&
    descHeadline.trim().toLowerCase() !== titleHeadline.trim().toLowerCase();

  const goPrev = () => onChangeIndex((activeIndex - 1 + pins.length) % pins.length);
  const goNext = () => onChangeIndex((activeIndex + 1) % pins.length);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const formattedIndex = String(activeIndex + 1).padStart(2, '0');
  const formattedTotal = String(pins.length).padStart(2, '0');

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-lightbox-title"
      onClick={onClose}
      className="fixed inset-0 z-[150] bg-[#0b0d10]/94 backdrop-blur-[10px] text-white flex flex-col animate-modal-fade overflow-hidden"
    >
      {/* Ambient dominant-color darkroom wash matching the active photo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden opacity-24"
      >
        <img
          src={pin.fallbackImageUrl || pin.imageUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover scale-125 blur-[58px] saturate-125 transition-opacity duration-500"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 72% 72% at 38% 50%, rgba(11,13,16,0.32) 0%, rgba(11,13,16,0.92) 82%)',
          }}
        />
      </div>

      {/* Minimal top header */}
      <div
        className="relative z-10 flex items-center justify-between gap-4 px-5 sm:px-10 py-4 border-b border-white/[0.08] shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 flex items-baseline gap-3">
          <span className="font-['Courier_New',Courier,monospace] text-[12px] tracking-[0.14em] text-[#ecc130] tabular-nums shrink-0">
            {formattedIndex} / {formattedTotal}
          </span>
          <span className="text-white/25 hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <h2
            id="pin-lightbox-title"
            className="font-pdf-serif text-[1.4rem] sm:text-[1.65rem] font-normal text-[#fdfedb] m-0 leading-none truncate"
          >
            {titleHeadline}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-label="Previous photo"
            onClick={goPrev}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-white/18 text-white/90 hover:border-[#ecc130] hover:text-[#ecc130] bg-white/[0.02] cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.7} />
          </button>
          <button
            type="button"
            aria-label="Next photo"
            onClick={goNext}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-white/18 text-white/90 hover:border-[#ecc130] hover:text-[#ecc130] bg-white/[0.02] cursor-pointer transition-colors"
          >
            <ArrowRight className="w-4 h-4" strokeWidth={1.7} />
          </button>
          <button
            type="button"
            aria-label="Close photo"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#fdfedb] text-[#111417] hover:bg-[#ecc130] font-pdf-sans font-semibold text-xs uppercase tracking-[0.06em] px-4 h-10 border-0 cursor-pointer transition-colors ml-1 whitespace-nowrap shrink-0"
          >
            <span>Close</span>
            <X className="w-3.5 h-3.5" strokeWidth={2.2} />
          </button>
        </div>
      </div>

      {/* Main split showcase */}
      <div
        className="relative z-10 flex-1 min-h-0 flex flex-col lg:flex-row items-center justify-center gap-7 lg:gap-14 px-5 sm:px-10 py-6 sm:py-8 overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={handleStagePointerDown}
        onPointerUp={handleStagePointerUp}
      >
        <div
          key={pin.id}
          className="animate-lightbox-frame relative w-full lg:flex-1 max-h-[58svh] lg:max-h-full h-full flex items-center justify-center min-h-[240px]"
        >
          <div className="relative flex items-center justify-center p-1.5 sm:p-2 rounded-[10px] border border-white/[0.1] bg-black/35 shadow-[0_32px_90px_rgba(0,0,0,0.72)]">
            <PinTileImage
              src={pin.imageUrl}
              fallbackSrc={pin.fallbackImageUrl}
              alt={titleHeadline}
              eager
              className="max-w-full max-h-[55svh] lg:max-h-[74svh] w-auto h-auto object-contain rounded-[6px] block"
            />
          </div>
        </div>

        <div className="w-full lg:w-[348px] shrink-0 lg:border-l lg:border-white/[0.08] lg:pl-9 flex flex-col gap-5 text-left">
          <div>
            <p className="font-pdf-serif text-[2rem] sm:text-[2.35rem] leading-[1.06] text-[#fdfedb] m-0 [text-wrap:balance]">
              {titleHeadline}
            </p>
            {tags.length > 0 && (
              <p className="font-pdf-sans text-[12.5px] leading-[1.6] text-white/52 m-0 mt-3">
                {tags.map((tag, idx) => (
                  <React.Fragment key={tag}>
                    {idx > 0 && (
                      <span className="mx-1.5 text-white/25" aria-hidden="true">
                        ·
                      </span>
                    )}
                    <span>{tag}</span>
                  </React.Fragment>
                ))}
              </p>
            )}
          </div>

          {hasDistinctDescription && (
            <div className="pt-4 border-t border-white/[0.08]">
              <p className="font-pdf-sans text-[14.5px] leading-[1.68] text-white/76 m-0">
                {descHeadline}
              </p>
            </div>
          )}

          {pin.pinUrl && (
            <div className="pt-2">
              <a
                href={pin.pinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#ecc130] hover:bg-[#fdfedb] text-[#111417] font-pdf-display font-extrabold text-[11.5px] uppercase tracking-[0.09em] px-6 py-3 no-underline transition-colors whitespace-nowrap"
              >
                <span>View on Pinterest</span>
                <ArrowUpRight className="w-4 h-4" strokeWidth={2.1} />
              </a>
            </div>
          )}

          <p className="hidden sm:block font-pdf-sans text-[12px] text-white/38 m-0 pt-3 border-t border-white/[0.08]">
            Use arrow keys to browse · Esc to close
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
};

export const ConcaveInfiniteGallery: React.FC = () => {
  const [pins, setPins] = useState<GalleryPin[]>(() => getCachedPinterestPins());
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [hasExplored, setHasExplored] = useState(false);

  // Read cached / deduplicated Pinterest pins (0ms instant swap if prefetched)
  useEffect(() => {
    let cancelled = false;
    fetchPinterestPins().then((data) => {
      if (!cancelled && data.length > 0) {
        setPins(data);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Viewport geometry & pooled slots
  const stageRef = useRef<HTMLDivElement | null>(null);
  const tileElsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const tilePinIndexRef = useRef<number[]>([]);
  const imgNodesRef = useRef<(HTMLImageElement | null)[]>([]);
  const captionNodesRef = useRef<(HTMLSpanElement | null)[]>([]);
  const [gridDims, setGridDims] = useState({
    cols: 6,
    rows: 5,
    cellW: 264,
    cellH: 294,
    tileW: 226,
    tileH: 254,
  });

  // Responsive editorial portrait tiles across phone portrait, phone landscape, tablet, desktop
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const compute = () => {
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || 620;
      const isCompact = w < 640 || h < 480;
      const tileW = isCompact ? 162 : w < 1024 ? 204 : 228;
      const tileH = Math.round(tileW * 1.12);
      const gap = isCompact ? 22 : w < 1024 ? 32 : 38;
      const cellW = tileW + gap;
      const cellH = tileH + gap;
      const rawCols = Math.max(6, Math.ceil(w / cellW) + 2);
      const cols = rawCols % 2 === 0 ? rawCols : rawCols + 1;
      const rows = Math.max(4, Math.ceil(h / cellH) + 2);
      setGridDims((prev) =>
        prev.cols === cols &&
        prev.rows === rows &&
        prev.tileW === tileW &&
        prev.tileH === tileH
          ? prev
          : { cols, rows, cellW, cellH, tileW, tileH }
      );
    };

    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const slots = useMemo<TileSlot[]>(() => {
    const list: TileSlot[] = [];
    for (let sy = 0; sy < gridDims.rows; sy++) {
      for (let sx = 0; sx < gridDims.cols; sx++) {
        list.push({ key: `${sx}-${sy}`, slotX: sx, slotY: sy });
      }
    }
    return list;
  }, [gridDims.cols, gridDims.rows]);

  // Physics refs for silky 60fps 2D infinite drift + concave optical lens distortion + camera look-around
  const scrollRef = useRef({ x: 0, y: 0 });
  const velRef = useRef({ x: -16, y: -5 });
  const inertiaRef = useRef({ x: 0, y: 0 });
  const lookTargetRef = useRef({ x: 0, y: 0 });
  const lookRef = useRef({ x: 0, y: 0 });
  const hoveredRef = useRef(false);
  const modalOpenRef = useRef(false);
  const draggingRef = useRef(false);
  const dragPointerIdRef = useRef<number | null>(null);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const dragLastRef = useRef({ x: 0, y: 0, t: 0 });
  const didDragRef = useRef(false);
  const pinsRef = useRef(pins);
  const stageRectRef = useRef<DOMRect | null>(null);
  const wakeLoopRef = useRef<(() => void) | null>(null);
  const updatePositionsRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    pinsRef.current = pins;
  }, [pins]);

  useEffect(() => {
    modalOpenRef.current = selectedIdx !== null;
    if (selectedIdx === null) {
      wakeLoopRef.current?.();
    }
  }, [selectedIdx]);

  // GPU-composited concave amphitheater loop (sleeps cleanly when offscreen)
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const BASE_VX = reducedMotion ? 0 : -16;
    const BASE_VY = reducedMotion ? 0 : -4.5;

    const { cols, rows, cellW, cellH, tileW, tileH } = gridDims;
    const spanW = cols * cellW;
    const spanH = rows * cellH;
    const halfSpanW = spanW / 2;
    const halfSpanH = spanH / 2;

    let rafId = 0;
    let lastTime = performance.now();
    let isNearViewport = true;

    const updatePositions = () => {
      const vw = stage.clientWidth || 1;
      const vh = stage.clientHeight || 1;
      const halfW = vw / 2;
      const halfH = vh / 2;
      const sx = scrollRef.current.x;
      const sy = scrollRef.current.y;
      const lx = lookRef.current.x;
      const ly = lookRef.current.y;
      const speedX = velRef.current.x + inertiaRef.current.x;
      const speedY = velRef.current.y + inertiaRef.current.y;
      const motionSpeed = Math.min(900, Math.hypot(speedX, speedY));
      // Dynamic lens depth expands gently as you fling through the gallery
      const lensBoost = Math.max(0, (motionSpeed - 18) / 900);
      const bankX = Math.max(-6, Math.min(6, speedX * 0.008));
      const bankY = Math.max(-5, Math.min(5, -speedY * 0.006));

      const currentPins = pinsRef.current;
      const pinCount = currentPins.length;

      for (let i = 0; i < slots.length; i++) {
        const node = tileElsRef.current[i];
        if (!node) continue;
        const slot = slots[i];

        // Stagger odd columns by 0.42 step for a curated gallery-wall hang
        const colStagger = mod(slot.slotX, 2) === 1 ? cellH * 0.42 : 0;

        // Virtual world position wrapped into [-halfSpan, +halfSpan)
        const rawX = slot.slotX * cellW + sx;
        const rawY = slot.slotY * cellH + colStagger + sy;
        const wrappedX = mod(rawX + halfSpanW, spanW) - halfSpanW;
        const wrappedY = mod(rawY + halfSpanH, spanH) - halfSpanH;

        // Track exact infinite integer grid index so each wrapped tile keeps a consistent pin
        const tileCycleX = Math.floor((rawX + halfSpanW) / spanW);
        const tileCycleY = Math.floor((rawY + halfSpanH) / spanH);
        const gx = slot.slotX - tileCycleX * cols;
        const gy = slot.slotY - tileCycleY * rows;
        const pinIdx = pickPinIndex(gx, gy, pinCount);

        if (tilePinIndexRef.current[i] !== pinIdx) {
          tilePinIndexRef.current[i] = pinIdx;
          const pin = currentPins[pinIdx];
          const img = imgNodesRef.current[i];
          const cap = captionNodesRef.current[i];
          if (pin) {
            const { headline } = parseCaption(pin.title);
            if (img) {
              img.src = pin.imageUrl;
              img.alt = headline;
              img.dataset.fallback = pin.fallbackImageUrl;
            }
            if (cap) {
              cap.textContent = headline;
            }
            node.setAttribute('aria-label', `View ${headline}`);
          }
        }

        // Normalized position shifted subtly by damped camera look-around
        const nx = (wrappedX - lx * 34) / halfW;
        const ny = (wrappedY - ly * 24) / halfH;
        const r2 = nx * nx + ny * ny;

        // === CONCAVE (INWARD FISHEYE) 3D AMPHITHEATER GEOMETRY ===
        const radialSpread = 1 + Math.min(r2, 2.3) * (0.062 + lensBoost * 0.032);
        const px = halfW + wrappedX * radialSpread - lx * 14 - tileW / 2;
        const py = halfH + wrappedY * radialSpread - ly * 10 - tileH / 2;
        const tz = Math.min(r2, 2.6) * (104 + lensBoost * 54);
        const rotY = -Math.max(-1.45, Math.min(1.45, nx)) * (23 + lensBoost * 5) + bankX;
        const rotX = Math.max(-1.45, Math.min(1.45, ny)) * (19 + lensBoost * 4) + bankY;
        const scale = 0.87 + Math.min(r2, 2.1) * (0.145 + lensBoost * 0.03);

        // Smooth edge melt into #121519 darkroom
        const opacity = r2 < 1.25 ? 1 : Math.max(0.14, 1 - (r2 - 1.25) * 0.6);

        node.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, ${tz.toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        node.style.opacity = opacity.toFixed(3);
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!isNearViewport) return;

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Damped camera look-around easing toward pointer
      const lookEase = 1 - Math.exp(-4.8 * dt);
      lookRef.current.x += (lookTargetRef.current.x - lookRef.current.x) * lookEase;
      lookRef.current.y += (lookTargetRef.current.y - lookRef.current.y) * lookEase;

      const paused = hoveredRef.current || modalOpenRef.current || reducedMotion;
      if (!draggingRef.current) {
        const targetVx = paused ? 0 : BASE_VX;
        const targetVy = paused ? 0 : BASE_VY;
        const ease = paused ? 7.8 : 3.0;

        velRef.current.x += (targetVx - velRef.current.x) * (1 - Math.exp(-ease * dt));
        velRef.current.y += (targetVy - velRef.current.y) * (1 - Math.exp(-ease * dt));

        inertiaRef.current.x *= Math.exp(-3.4 * dt);
        inertiaRef.current.y *= Math.exp(-3.4 * dt);

        scrollRef.current.x += (velRef.current.x + inertiaRef.current.x) * dt;
        scrollRef.current.y += (velRef.current.y + inertiaRef.current.y) * dt;
      }

      const lookStillMoving =
        Math.abs(lookTargetRef.current.x - lookRef.current.x) > 0.002 ||
        Math.abs(lookTargetRef.current.y - lookRef.current.y) > 0.002;
      const wallMoving =
        draggingRef.current ||
        !paused ||
        Math.abs(velRef.current.x) > 0.08 ||
        Math.abs(velRef.current.y) > 0.08 ||
        Math.abs(inertiaRef.current.x) > 0.08 ||
        Math.abs(inertiaRef.current.y) > 0.08 ||
        lookStillMoving;

      if (wallMoving && !document.hidden) {
        updatePositions();
        rafId = requestAnimationFrame(tick);
      }
    };

    const startLoop = () => {
      if (!rafId && isNearViewport && !document.hidden) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 2) {
        e.preventDefault();
        inertiaRef.current.x = Math.max(-720, Math.min(720, inertiaRef.current.x - e.deltaX * 2.2));
        setHasExplored(true);
        startLoop();
      }
    };
    const onResize = () => {
      stageRectRef.current = null;
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', onResize, { passive: true });

    // Draw first frame immediately so there is never an empty flash
    updatePositionsRef.current = updatePositions;
    wakeLoopRef.current = startLoop;
    updatePositions();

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
      { rootMargin: '140px 0px', threshold: 0 }
    );
    io.observe(stage);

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
      updatePositionsRef.current = null;
      wakeLoopRef.current = null;
      stage.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (rafId) cancelAnimationFrame(rafId);
      io.disconnect();
    };
  }, [gridDims, slots]);

  // Immediately refresh tile pool when live Pinterest pins arrive
  useEffect(() => {
    tilePinIndexRef.current = [];
    updatePositionsRef.current?.();
  }, [pins]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragPointerIdRef.current = e.pointerId;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    dragLastRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    didDragRef.current = false;
    draggingRef.current = false;
    inertiaRef.current = { x: 0, y: 0 };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (stage && e.pointerType === 'mouse') {
      const rect = stageRectRef.current ?? stage.getBoundingClientRect();
      stageRectRef.current = rect;
      if (rect.width > 0 && rect.height > 0) {
        lookTargetRef.current = {
          x: Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1)),
          y: Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1)),
        };
        wakeLoopRef.current?.();
      }
    }

    if (dragPointerIdRef.current !== e.pointerId) return;

    const totalDist =
      Math.abs(e.clientX - dragStartRef.current.x) +
      Math.abs(e.clientY - dragStartRef.current.y);

    if (!draggingRef.current && totalDist > 7) {
      draggingRef.current = true;
      didDragRef.current = true;
      setHasExplored(true);
      stage?.setAttribute('data-dragging', 'true');
      e.currentTarget.setPointerCapture(e.pointerId);
    }

    if (!draggingRef.current) return;

    const now = performance.now();
    const dx = e.clientX - dragLastRef.current.x;
    const dy = e.clientY - dragLastRef.current.y;
    const dt = Math.max(8, now - dragLastRef.current.t);
    dragLastRef.current = { x: e.clientX, y: e.clientY, t: now };

    scrollRef.current.x += dx;
    scrollRef.current.y += dy;

    inertiaRef.current = {
      x: Math.max(-760, Math.min(760, (dx / dt) * 1000)),
      y: Math.max(-760, Math.min(760, (dy / dt) * 1000)),
    };
    wakeLoopRef.current?.();
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPointerIdRef.current !== e.pointerId) return;
    dragPointerIdRef.current = null;

    if (draggingRef.current) {
      draggingRef.current = false;
      stageRef.current?.setAttribute('data-dragging', 'false');
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      window.setTimeout(() => {
        didDragRef.current = false;
      }, 60);
    }
  };

  return (
    <div className="relative w-full h-[80svh] min-h-[460px] max-h-[860px] [@media(max-height:520px)]:h-[94svh] [@media(max-height:520px)]:min-h-[320px] bg-[#121519] overflow-hidden [contain:layout_style]">
      {/* Subtle warm radial darkroom light behind the concave bowl */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 62% at 50% 48%, rgba(191,136,79,0.09) 0%, rgba(18,21,25,0) 70%)',
        }}
      />

      {/* 3D Perspective Stage */}
      <div
        ref={stageRef}
        data-dragging="false"
        data-hovering="false"
        onPointerEnter={(e) => {
          stageRectRef.current = stageRef.current?.getBoundingClientRect() ?? null;
          if (e.pointerType === 'mouse') {
            hoveredRef.current = true;
            stageRef.current?.setAttribute('data-hovering', 'true');
          }
        }}
        onPointerLeave={() => {
          stageRectRef.current = null;
          hoveredRef.current = false;
          lookTargetRef.current = { x: 0, y: 0 };
          stageRef.current?.setAttribute('data-hovering', 'false');
          wakeLoopRef.current?.();
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className="gallery-stage relative w-full h-full overflow-hidden select-none cursor-grab active:cursor-grabbing touch-none"
        style={{
          perspective: '980px',
          perspectiveOrigin: '50% 50%',
        }}
      >
        <div
          className="absolute inset-0"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {slots.map((slot, i) => {
            const initialPinIdx = pickPinIndex(slot.slotX, slot.slotY, pins.length);
            const initialPin = pins[initialPinIdx];
            const initialHeadline = initialPin ? parseCaption(initialPin.title).headline : '';
            return (
              <button
                key={slot.key}
                ref={(node) => {
                  tileElsRef.current[i] = node;
                }}
                type="button"
                aria-label={`View ${initialHeadline || 'photo'}`}
                onClick={(e) => {
                  if (didDragRef.current) {
                    e.preventDefault();
                    return;
                  }
                  const resolvedIdx = tilePinIndexRef.current[i] ?? initialPinIdx;
                  setSelectedIdx(mod(resolvedIdx, pins.length));
                }}
                className="gallery-tile group absolute top-0 left-0 p-0 border border-white/[0.11] rounded-[8px] overflow-hidden bg-[#191d22] cursor-pointer will-change-transform shadow-[0_8px_18px_rgba(0,0,0,0.4)] focus-visible:border-[#ecc130] transition-[border-color] duration-200"
                style={{
                  width: `${gridDims.tileW}px`,
                  height: `${gridDims.tileH}px`,
                  transformOrigin: 'center center',
                  backfaceVisibility: 'hidden',
                }}
              >
                <img
                  ref={(node) => {
                    imgNodesRef.current[i] = node;
                  }}
                  src={initialPin?.imageUrl}
                  alt={initialHeadline}
                  data-fallback={initialPin?.fallbackImageUrl}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const el = e.currentTarget;
                    const fb = el.dataset.fallback;
                    if (fb && el.src !== fb) {
                      el.src = fb;
                    }
                  }}
                  className="gallery-tile-img w-full h-full object-cover block pointer-events-none select-none transition-transform duration-300 ease-out"
                />

                {/* Soft darkroom veil when another frame is focused */}
                <span
                  aria-hidden="true"
                  className="gallery-tile-veil pointer-events-none absolute inset-0 bg-[#0d1013]"
                />

                {/* Measured hover caption scrim */}
                <span
                  aria-hidden="true"
                  className="gallery-tile-caption pointer-events-none absolute inset-x-0 bottom-0 px-3.5 pt-10 pb-3 text-left bg-gradient-to-t from-black/82 via-black/42 to-transparent"
                >
                  <span
                    ref={(node) => {
                      captionNodesRef.current[i] = node;
                    }}
                    className="block font-pdf-serif text-[1.08rem] leading-[1.15] text-[#fdfedb] truncate"
                  >
                    {initialHeadline}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Optical concave aperture vignette + top/bottom darkroom feather */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 76% 72% at 50% 50%, rgba(18,21,25,0) 44%, rgba(18,21,25,0.52) 80%, #121519 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#121519] via-[#121519]/50 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#121519] via-[#121519]/72 to-transparent"
      />

      {/* Quiet, unboxed editorial footer overlay (zero pills, zero telemetry) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 px-5 sm:px-9 pb-4 sm:pb-5">
        <span
          className={`hidden sm:inline font-pdf-sans text-[12px] text-white/45 transition-opacity duration-500 whitespace-nowrap ${
            hasExplored ? 'opacity-0' : 'opacity-100'
          }`}
        >
          Drag to explore
        </span>

        <a
          href={CODING_HANDLES.pinterestUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="pointer-events-auto ml-auto inline-flex items-center gap-1 min-h-[24px] py-0.5 font-pdf-sans text-[12.5px] text-white/70 hover:text-[#ecc130] no-underline border-b border-white/20 hover:border-[#ecc130] pb-0.5 transition-colors whitespace-nowrap shrink-0"
        >
          <span>@{CODING_HANDLES.pinterest}</span>
        </a>
      </div>

      {selectedIdx !== null && (
        <PinLightbox
          pins={pins}
          activeIndex={selectedIdx}
          onChangeIndex={setSelectedIdx}
          onClose={() => setSelectedIdx(null)}
        />
      )}
    </div>
  );
};
