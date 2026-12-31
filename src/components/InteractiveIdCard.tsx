import React, { useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { PDF_ASSETS, PROFILE } from '../data/portfolioData';

const PROFILE_PHOTO_PRIMARY = '/assets/profile_avatar.jpg';
const PROFILE_LINKEDIN = 'https://www.linkedin.com/in/kingshuk-majee-90527a2a7';
const PROFILE_GITHUB = 'https://github.com/kin-xu1-k7';

/**
 * Physical hanging lanyard ID card with spring-damper pendulum drag/fling,
 * gentle idle sway, 3D cursor tilt with glossy sheen, and 180° click-to-flip back.
 */
export const InteractiveIdCard: React.FC = () => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const pendulumRef = useRef<HTMLDivElement | null>(null);
  const cardInnerRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);
  const [imgSrc, setImgSrc] = useState(PROFILE_PHOTO_PRIMARY);
  const [flipped, setFlipped] = useState(false);

  const flippedRef = useRef(false);
  useEffect(() => {
    flippedRef.current = flipped;
  }, [flipped]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const pendulum = pendulumRef.current;
    const cardInner = cardInnerRef.current;
    if (!wrapper || !pendulum || !cardInner) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isTouchOrLowPower =
      window.matchMedia('(pointer: coarse)').matches ||
      (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4);
    const enableIdleBreeze = !reducedMotion && !isTouchOrLowPower;

    let rafId = 0;
    let isVisible = true;
    let isDragging = false;
    let pointerId: number | null = null;
    let dragStart = { x: 0, y: 0 };
    let didDrag = false;

    // Pendulum swing physics state (angle deg + stretch offset px)
    let angle = 0;
    let angVel = 0;
    let dragX = 0;
    let dragY = 0;
    let targetDragX = 0;
    let targetDragY = 0;

    // 3D hover tilt state
    let tiltX = 0;
    let tiltY = 0;
    let targetTiltX = 0;
    let targetTiltY = 0;
    let flipCurrent = 0;

    let lastTime = performance.now();
    let tElapsed = 0;

    const tick = (now: number) => {
      rafId = 0;
      if (!isVisible) return;

      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;
      tElapsed += dt;

      if (!isDragging) {
        // Spring return toward natural hanging angle with subtle ambient breeze sway on capable desktops
        const breeze = enableIdleBreeze ? Math.sin(tElapsed * 1.15) * 1.35 : 0;
        const stiffness = 24;
        const damping = 3.8;
        const force = (breeze - angle) * stiffness;
        angVel += force * dt;
        angVel *= Math.exp(-damping * dt);
        angle += angVel * dt;

        targetDragX *= Math.exp(-7 * dt);
        targetDragY *= Math.exp(-7 * dt);
      }

      dragX += (targetDragX - dragX) * (1 - Math.exp(-12 * dt));
      dragY += (targetDragY - dragY) * (1 - Math.exp(-12 * dt));
      tiltX += (targetTiltX - tiltX) * (1 - Math.exp(-10 * dt));
      tiltY += (targetTiltY - tiltY) * (1 - Math.exp(-10 * dt));

      const targetFlip = flippedRef.current ? 180 : 0;
      flipCurrent += (targetFlip - flipCurrent) * (1 - Math.exp(-8.5 * dt));

      pendulum.style.transform = `translate3d(${dragX.toFixed(1)}px, ${dragY.toFixed(1)}px, 0) rotate(${angle.toFixed(2)}deg)`;
      cardInner.style.transform = `rotateX(${tiltX.toFixed(2)}deg) rotateY(${(tiltY + flipCurrent).toFixed(2)}deg)`;

      // Keep running for ambient desktop breeze, otherwise sleep as soon as motion settles
      const settled =
        !enableIdleBreeze &&
        !isDragging &&
        Math.abs(angle) < 0.05 &&
        Math.abs(angVel) < 0.05 &&
        Math.abs(dragX) < 0.2 &&
        Math.abs(dragY) < 0.2 &&
        Math.abs(targetFlip - flipCurrent) < 0.2 &&
        Math.abs(targetTiltX - tiltX) < 0.05 &&
        Math.abs(targetTiltY - tiltY) < 0.05;

      if (!settled && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const start = () => {
      if (!rafId && isVisible && !document.hidden) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('a')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pointerId = e.pointerId;
      dragStart = { x: e.clientX, y: e.clientY };
      didDrag = false;
      isDragging = false;
      start();
    };

    let cachedRect: DOMRect | null = null;

    const refreshRect = () => {
      cachedRect = cardInner.getBoundingClientRect();
    };

    const onWrapperEnter = () => {
      refreshRect();
    };

    const onWrapperMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || isDragging) return;
      if (!cachedRect) refreshRect();
      const rect = cachedRect;
      if (!rect || rect.width === 0 || rect.height === 0) return;

      const nx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const ny = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      targetTiltY = Math.max(-14, Math.min(14, nx * 13));
      targetTiltX = Math.max(-12, Math.min(12, -ny * 10));
      if (sheenRef.current) {
        const gx = ((nx + 1) * 50).toFixed(1);
        const gy = ((ny + 1) * 50).toFixed(1);
        sheenRef.current.style.background = `radial-gradient(circle at ${gx}% ${gy}%, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0) 62%)`;
        sheenRef.current.style.opacity = '1';
      }
      start();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (pointerId !== e.pointerId) return;
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      if (!isDragging && Math.hypot(dx, dy) > 8) {
        isDragging = true;
        didDrag = true;
        try {
          wrapper.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
      if (!isDragging) return;
      const clampedX = Math.max(-72, Math.min(72, dx * 0.55));
      const clampedY = Math.max(-24, Math.min(48, dy * 0.4));
      targetDragX = clampedX;
      targetDragY = clampedY;
      angle = Math.max(-28, Math.min(28, -dx * 0.16));
      angVel = 0;
      start();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (pointerId !== e.pointerId) return;
      pointerId = null;
      if (isDragging) {
        isDragging = false;
        angVel = -angle * 2.2;
        try {
          if (wrapper.hasPointerCapture(e.pointerId)) {
            wrapper.releasePointerCapture(e.pointerId);
          }
        } catch {
          // ignore
        }
        start();
      } else if (!didDrag) {
        if (e.target instanceof HTMLElement && e.target.closest('a')) return;
        setFlipped((prev) => !prev);
        angVel += (Math.random() > 0.5 ? 1 : -1) * 18;
        start();
      }
    };

    const onPointerLeave = () => {
      cachedRect = null;
      targetTiltX = 0;
      targetTiltY = 0;
      if (sheenRef.current) {
        sheenRef.current.style.opacity = '0';
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
        if (isVisible) start();
        else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { rootMargin: '80px 0px', threshold: 0 }
    );
    io.observe(wrapper);

    const onVisibilityChange = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && isVisible) {
        start();
      }
    };

    wrapper.addEventListener('pointerdown', onPointerDown);
    wrapper.addEventListener('pointerenter', onWrapperEnter);
    wrapper.addEventListener('pointermove', onWrapperMove, { passive: true });
    wrapper.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('resize', refreshRect, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    start();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      io.disconnect();
      wrapper.removeEventListener('pointerdown', onPointerDown);
      wrapper.removeEventListener('pointerenter', onWrapperEnter);
      wrapper.removeEventListener('pointermove', onWrapperMove);
      wrapper.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', refreshRect);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="proud-id-wrap relative flex flex-col items-center select-none touch-none cursor-grab active:cursor-grabbing"
      style={{ perspective: '1000px' }}
    >
      <div
        ref={pendulumRef}
        className="relative flex flex-col items-center will-change-transform"
        style={{ transformOrigin: '50% 0px' }}
      >
        {/* Woven lanyard strap dropping from top anchor */}
        <div
          aria-hidden="true"
          className="proud-id-strap w-[14px] h-[56px] sm:h-[78px] lg:h-[96px] bg-gradient-to-b from-[#111314] via-[#1f2224] to-[#111314] shadow-[0_6px_16px_rgba(0,0,0,0.28)] relative"
        >
          <span className="absolute inset-y-0 left-[3px] w-px bg-white/10" />
          <span className="absolute inset-y-0 right-[3px] w-px bg-white/10" />
        </div>

        {/* Brushed gold metallic lanyard clasp */}
        <div
          aria-hidden="true"
          className="relative -mt-1 z-10 w-[26px] h-[18px] rounded-[5px] bg-gradient-to-b from-[#f0d88b] via-[#c7a047] to-[#7f6024] border border-black/30 shadow-[0_4px_10px_rgba(0,0,0,0.35)] flex items-center justify-center"
        >
          <span className="w-[10px] h-[5px] rounded-full bg-black/55" />
        </div>

        <span id="id-card-hint" className="sr-only">
          Click or press Enter to flip, or drag to swing
        </span>
        {/* 3D flippable ID Card */}
        <div
          ref={cardInnerRef}
          role="button"
          tabIndex={0}
          aria-describedby="id-card-hint"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setFlipped((prev) => !prev);
            }
          }}
          className="proud-id-card relative -mt-1 w-[212px] sm:w-[228px] lg:w-[258px] h-[292px] sm:h-[314px] lg:h-[352px] will-change-transform focus-visible:outline-2 focus-visible:outline-black focus-visible:outline-offset-4 rounded-[16px]"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* FRONT FACE */}
          <div
            className="absolute inset-0 rounded-[16px] bg-[#f8f3e3] text-[#151718] shadow-[0_26px_52px_rgba(0,0,0,0.34)] border border-black/10 overflow-hidden flex flex-col"
            style={{ backfaceVisibility: 'hidden' }}
          >
            {/* Top emerald accent band + slot punch */}
            <div className="proud-id-front-bar relative h-[34px] bg-[#015c50] flex items-center justify-between px-4 shrink-0">
              <span className="font-pdf-serif text-[15px] tracking-[0.06em] text-[#f9ffd7] leading-none">
                KM
              </span>
              <span
                aria-hidden="true"
                className="absolute left-1/2 -translate-x-1/2 top-[7px] w-[36px] h-[8px] rounded-full bg-[#1a1e1d] shadow-[inset_0_1px_2px_rgba(0,0,0,0.6)]"
              />
              <RotateCw className="w-3.5 h-3.5 text-[#f9ffd7]/75" strokeWidth={1.8} />
            </div>

            {/* Profile photo */}
            <div className="proud-id-front-body px-4 pt-4 pb-2 flex-1 min-h-0 flex flex-col">
              <div className="relative w-full flex-1 min-h-0 rounded-[10px] overflow-hidden bg-[#1a1d20] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]">
                <img
                  src={imgSrc}
                  alt={`${PROFILE.name} profile`}
                  width={460}
                  height={460}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  onError={() => {
                    if (imgSrc !== PDF_ASSETS.heroPortrait) {
                      setImgSrc(PDF_ASSETS.heroPortrait);
                    }
                  }}
                  className="w-full h-full object-cover object-top block pointer-events-none select-none"
                />
              </div>

              {/* Name directly below photo */}
              <div className="proud-id-front-meta pt-3.5 pb-1.5 text-center shrink-0">
                <p className="proud-id-front-name font-pdf-display font-extrabold uppercase tracking-[0.04em] text-[15px] sm:text-[16px] text-[#111314] m-0 leading-tight">
                  {PROFILE.name}
                </p>
                <p className="proud-id-front-role font-pdf-sans text-[11px] text-[#4c4b45] m-0 mt-1">
                  CS Student · Visual Creative
                </p>
              </div>
            </div>

            {/* Bottom glossy cursor-tracking sheen */}
            <div
              ref={sheenRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300"
            />
          </div>

          {/* BACK FACE */}
          <div
            className="proud-id-back absolute inset-0 rounded-[16px] bg-[#141718] text-[#f8f3e3] shadow-[0_26px_52px_rgba(0,0,0,0.34)] border border-white/12 overflow-hidden flex flex-col justify-between p-5"
            style={{
              backfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
            }}
          >
            <div className="proud-id-back-head flex items-center justify-between border-b border-white/12 pb-3 shrink-0">
              <span className="proud-id-back-monogram font-pdf-serif text-xl tracking-[0.06em] text-[#ecc130]">
                KM
              </span>
              <RotateCw className="w-3.5 h-3.5 text-white/55" strokeWidth={1.8} />
            </div>

            <div className="proud-id-back-body my-auto space-y-3 text-left min-h-0">
              <p className="proud-id-back-name font-pdf-serif text-[1.65rem] leading-[1.08] text-[#f9ffd7] m-0">
                {PROFILE.name}
              </p>
              <p className="proud-id-back-bio font-pdf-sans text-[12px] leading-[1.55] text-white/70 m-0">
                Computer Science student building reliable backends, sketches, and visual stories.
              </p>

              <div className="proud-id-back-links pt-2 flex flex-col gap-2">
                <a
                  href={PROFILE_LINKEDIN}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="proud-id-back-link inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-[#015c50] hover:bg-[#027364] text-[#f9ffd7] font-pdf-sans text-xs font-medium no-underline transition-colors"
                >
                  <span>LinkedIn</span>
                </a>
                <a
                  href={PROFILE_GITHUB}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="proud-id-back-link inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] text-white/90 font-pdf-sans text-xs font-medium no-underline transition-colors"
                >
                  <span>GitHub</span>
                </a>
              </div>
            </div>

            {/* Minimal stylized barcode graphic */}
            <div aria-hidden="true" className="proud-id-back-barcode pt-3 border-t border-white/10 flex items-end justify-between gap-[2px] h-7 shrink-0">
              {[2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2, 1].map((w, i) => (
                <span
                  key={i}
                  className="h-full bg-[#f8f3e3]/65 rounded-[0.5px]"
                  style={{ width: `${w * 2}px` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
