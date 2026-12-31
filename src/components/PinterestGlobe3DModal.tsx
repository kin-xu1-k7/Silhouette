import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { CODING_HANDLES } from '../data/portfolioData';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { GalleryPin, PinLightbox } from './ConcaveInfiniteGallery';
import { fetchPinterestPins, getCachedPinterestPins } from '../utils/dataCache';

interface SpherePoint {
  x: number;
  y: number;
  z: number;
}

// Golden-angle Fibonacci lattice distributes photos evenly across a 3D sphere
function buildFibonacciSphere(count: number): SpherePoint[] {
  const pts: SpherePoint[] = [];
  if (count <= 0) return pts;
  if (count === 1) return [{ x: 0, y: 0, z: 1 }];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    pts.push({
      x: Math.cos(theta) * r,
      y,
      z: Math.sin(theta) * r,
    });
  }
  return pts;
}

interface PinterestGlobe3DModalProps {
  onClose: () => void;
}

/**
 * Full-screen interactive 3D photo globe displaying live @kinxuk Pinterest pins
 * (with seamless fallback to the 8 portfolio photos). Drag in any direction to
 * spin the sphere; click any photo to open the exact same PinLightbox viewer
 * used in the Gallery section.
 */
export const PinterestGlobe3DModal: React.FC<PinterestGlobe3DModalProps> = ({
  onClose,
}) => {
  const [pins, setPins] = useState<GalleryPin[]>(() => getCachedPinterestPins());
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const dialogRef = useDialogFocus<HTMLDivElement>(selectedIdx === null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const tileRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [globeDims, setGlobeDims] = useState({ radius: 240, tileW: 112, tileH: 128 });

  // Rotation quaternion-lite Euler state (yaw around Y, pitch around X)
  const yawRef = useRef(0);
  const pitchRef = useRef(0.18);
  const velYawRef = useRef(0.2); // gentle idle rad/s
  const velPitchRef = useRef(0);
  const draggingRef = useRef(false);
  const hoveredRef = useRef(false);
  const modalOpenRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const dragLastRef = useRef({ x: 0, y: 0, t: 0 });
  const didDragRef = useRef(false);

  useEffect(() => {
    modalOpenRef.current = selectedIdx !== null;
  }, [selectedIdx]);

  // Read cached / deduplicated Pinterest pins (instant on open)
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

  // Lock body scroll & Escape handler
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (selectedIdx !== null) return;
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, selectedIdx]);

  // Responsive sphere radius & photo card size
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const compute = () => {
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || window.innerHeight;
      const minSide = Math.min(w, h);
      const radius = Math.max(125, Math.min(285, Math.round(minSide * 0.36)));
      const tileW = Math.max(76, Math.min(134, Math.round(radius * 0.46)));
      const tileH = Math.round(tileW * 1.14);
      setGlobeDims({ radius, tileW, tileH });
    };

    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const spherePoints = useMemo(() => buildFibonacciSphere(pins.length), [pins.length]);

  // Smooth 60fps 3D globe rendering loop
  useEffect(() => {
    if (spherePoints.length === 0) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const BASE_YAW_VEL = reducedMotion ? 0 : 0.22; // rad/s

    let rafId = 0;
    let lastTime = performance.now();

    const renderSphere = () => {
      const { radius, tileW, tileH } = globeDims;
      const cosY = Math.cos(yawRef.current);
      const sinY = Math.sin(yawRef.current);
      const cosX = Math.cos(pitchRef.current);
      const sinX = Math.sin(pitchRef.current);

      for (let i = 0; i < spherePoints.length; i++) {
        const node = tileRefs.current[i];
        if (!node) continue;
        const p = spherePoints[i];

        // Rotate point around Y (yaw) then X (pitch)
        const x1 = p.x * cosY + p.z * sinY;
        const z1 = -p.x * sinY + p.z * cosY;
        const y2 = p.y * cosX - z1 * sinX;
        const z2 = p.y * sinX + z1 * cosX;

        const px = x1 * radius - tileW / 2;
        const py = y2 * radius - tileH / 2;
        const depthNorm = (z2 + 1) / 2; // 0 = far back, 1 = dead front
        const scale = 0.56 + depthNorm * 0.58;
        const opacity = 0.14 + Math.pow(depthNorm, 1.5) * 0.86;

        node.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, ${(z2 * radius * 0.45).toFixed(1)}px) scale(${scale.toFixed(3)})`;
        node.style.opacity = opacity.toFixed(3);
        node.style.zIndex = String(Math.round(depthNorm * 200));
        // Prevent clicks on obscured far-back photos from stealing taps on front ones
        node.style.pointerEvents = depthNorm > 0.28 ? 'auto' : 'none';
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!draggingRef.current) {
        const paused = hoveredRef.current || modalOpenRef.current || reducedMotion;
        const targetYaw = paused ? 0 : BASE_YAW_VEL;
        const ease = paused ? 6.5 : 2.6;
        velYawRef.current += (targetYaw - velYawRef.current) * (1 - Math.exp(-ease * dt));
        velPitchRef.current *= Math.exp(-4.0 * dt);

        yawRef.current += velYawRef.current * dt;
        pitchRef.current = Math.max(
          -1.15,
          Math.min(1.15, pitchRef.current + velPitchRef.current * dt)
        );
      }

      renderSphere();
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

    renderSphere();
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [globeDims, spherePoints]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointerIdRef.current = e.pointerId;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    dragLastRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    didDragRef.current = false;
    draggingRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    const dist =
      Math.abs(e.clientX - dragStartRef.current.x) +
      Math.abs(e.clientY - dragStartRef.current.y);

    if (!draggingRef.current && dist > 6) {
      draggingRef.current = true;
      didDragRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (!draggingRef.current) return;

    const now = performance.now();
    const dx = e.clientX - dragLastRef.current.x;
    const dy = e.clientY - dragLastRef.current.y;
    const dt = Math.max(8, now - dragLastRef.current.t);
    dragLastRef.current = { x: e.clientX, y: e.clientY, t: now };

    yawRef.current += dx * 0.0068;
    pitchRef.current = Math.max(-1.15, Math.min(1.15, pitchRef.current - dy * 0.0068));

    velYawRef.current = Math.max(-3.6, Math.min(3.6, (dx / dt) * 6.5));
    velPitchRef.current = Math.max(-2.6, Math.min(2.6, -(dy / dt) * 6.5));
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

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Pinterest Works 3D Photo Globe"
      className="fixed inset-0 z-[135] bg-[#0e1114]/96 backdrop-blur-[10px] text-white flex flex-col animate-modal-fade overflow-hidden"
    >
      {/* Subtle spherical halo glow behind the globe */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(191,136,79,0.14) 0%, rgba(1,92,80,0.06) 36%, rgba(14,17,20,0) 68%)',
        }}
      />

      {/* Minimal top bar */}
      <div className="relative z-10 flex items-center justify-between gap-4 px-5 sm:px-10 py-4 border-b border-white/[0.08] shrink-0">
        <div className="min-w-0 flex items-baseline gap-3">
          <h2 className="font-pdf-serif text-[1.8rem] sm:text-[2.2rem] font-normal text-[#fdfedb] m-0 leading-none">
            Works
          </h2>
          <span className="font-['Courier_New',Courier,monospace] text-[11px] tracking-[0.12em] text-white/45">
            @{CODING_HANDLES.pinterest}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close works globe"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#fdfedb] text-[#111417] hover:bg-[#ecc130] font-pdf-sans font-semibold text-xs uppercase tracking-[0.06em] px-4 h-10 border-0 cursor-pointer transition-colors shrink-0"
        >
          <span>Close</span>
          <X className="w-3.5 h-3.5" strokeWidth={2.2} />
        </button>
      </div>

      {/* 3D Interactive Photo Globe Stage */}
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
        className="relative z-10 flex-1 min-h-0 flex items-center justify-center overflow-hidden select-none touch-none cursor-grab active:cursor-grabbing"
        style={{ perspective: '1000px' }}
      >
        <div
          className="relative w-0 h-0"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {pins.map((pin, i) => (
            <button
              key={pin.id}
              ref={(node) => {
                tileRefs.current[i] = node;
              }}
              type="button"
              aria-label={`View ${pin.title}`}
              onClick={(e) => {
                if (didDragRef.current) {
                  e.preventDefault();
                  return;
                }
                setSelectedIdx(i);
              }}
              className="absolute top-0 left-0 p-0 rounded-[8px] overflow-hidden border border-white/15 hover:border-[#ecc130] bg-[#161a1e] shadow-[0_14px_34px_rgba(0,0,0,0.55)] cursor-pointer will-change-transform transition-[border-color] duration-200 focus-visible:border-[#ecc130]"
              style={{
                width: `${globeDims.tileW}px`,
                height: `${globeDims.tileH}px`,
                transformOrigin: 'center center',
              }}
            >
              <img
                src={pin.imageUrl}
                alt={pin.title}
                loading="eager"
                decoding="async"
                draggable={false}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const el = e.currentTarget;
                  if (pin.fallbackImageUrl && el.src !== pin.fallbackImageUrl) {
                    el.src = pin.fallbackImageUrl;
                  }
                }}
                className="w-full h-full object-cover block pointer-events-none select-none"
              />
            </button>
          ))}
        </div>
      </div>

      {/* Minimal quiet footer hint */}
      <div className="relative z-10 flex items-center justify-center px-5 py-3.5 border-t border-white/[0.08] shrink-0">
        <p className="font-pdf-sans text-[12px] text-white/45 m-0">
          Drag in any direction to spin · Click any photo for details
        </p>
      </div>

      {/* Exact same PinLightbox mechanism used in the Gallery section */}
      {selectedIdx !== null && (
        <PinLightbox
          pins={pins}
          activeIndex={selectedIdx}
          onChangeIndex={setSelectedIdx}
          onClose={() => setSelectedIdx(null)}
        />
      )}
    </div>,
    document.body
  );
};
