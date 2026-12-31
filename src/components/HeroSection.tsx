import React, { useEffect, useRef, useState } from 'react';
import { PDF_ASSETS, PROFILE } from '../data/portfolioData';
import { SketchPortrait, SketchPortraitHandle } from './SketchPortrait';

interface HeroSectionProps {
  onContactClick: () => void;
  ready?: boolean;
}

// Small detailed drafting pencil SVG cursor — sharp graphite tip sits at hotspot (2, 22)
const PENCIL_CURSOR_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">
    <path d="M18.2 3.2L20.8 5.8C21.2 6.2 21.2 6.8 20.8 7.2L8.4 19.6L3.2 21.2L4.8 16L17.2 3.6C17.6 3.2 17.8 2.8 18.2 3.2Z" fill="#f9ffd7" stroke="#012b25" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M15.4 5.4L18.6 8.6" stroke="#ca8643" stroke-width="1.4" stroke-linecap="square"/>
    <path d="M17.2 3.6L20.4 6.8" stroke="#015c50" stroke-width="1.8" stroke-linecap="square"/>
    <path d="M4.8 16L8 19.2" stroke="#012b25" stroke-width="1.0"/>
    <path d="M3.2 21.2L4.8 16L8.4 19.6L3.2 21.2Z" fill="#e5d5b7" stroke="#012b25" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M2.2 22.2L3.2 21.2L4.6 19.8L5.4 20.6L3.4 21.9L2.2 22.2Z" fill="#012b25"/>
  </svg>`
);
const PENCIL_CURSOR = `url("data:image/svg+xml,${PENCIL_CURSOR_SVG}") 2 22, crosshair`;
const SPOTLIGHT_RADIUS = 92;

export const HeroSection: React.FC<HeroSectionProps> = ({
  onContactClick,
  ready = true,
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const wordLayerRef = useRef<HTMLDivElement | null>(null);
  const portraitLayerRef = useRef<HTMLDivElement | null>(null);
  const sketchPortraitRef = useRef<SketchPortraitHandle | null>(null);
  const kickerLayerRef = useRef<HTMLDivElement | null>(null);
  const nameLayerRef = useRef<HTMLDivElement | null>(null);
  const contactBtnRef = useRef<HTMLButtonElement | null>(null);
  const [showOptics, setShowOptics] = useState(false);

  // Trigger brief minimalist camera focus reticle & shutter flash right as intro finishes
  useEffect(() => {
    if (!ready) return;
    setShowOptics(true);
    const timer = window.setTimeout(() => {
      setShowOptics(false);
    }, 1250);
    return () => window.clearTimeout(timer);
  }, [ready]);

  // Subtle 3D mouse depth + scroll parallax + portrait sketch spotlight lens
  // (keeps entrance CSS keyframes cleanly decoupled from live transforms)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const section = sectionRef.current;
    if (!section) return;

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let currentScroll = window.scrollY;
    let targetScroll = window.scrollY;
    let isPointerOverPortrait = false;
    let spotTargetX = 0;
    let spotTargetY = 0;
    let spotCurrentX = 0;
    let spotCurrentY = 0;
    let spotCurrentR = 0;
    let spotTargetR = 0;
    let hasCursorMoved = false;
    let isVisible = true;
    let rafId = 0;

    let sectionRect: DOMRect | null = null;
    let btnRect: DOMRect | null = null;

    const refreshRects = () => {
      sectionRect = section.getBoundingClientRect();
      btnRect = contactBtnRef.current ? contactBtnRef.current.getBoundingClientRect() : null;
    };

    const scheduleTick = () => {
      if (!rafId && isVisible) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const updatePortraitCursor = (clientX: number, clientY: number) => {
      if (btnRect) {
        if (
          clientX >= btnRect.left &&
          clientX <= btnRect.right &&
          clientY >= btnRect.top &&
          clientY <= btnRect.bottom
        ) {
          isPointerOverPortrait = false;
          spotTargetR = 0;
          section.style.cursor = '';
          return;
        }
      }

      const check = sketchPortraitRef.current?.isOpaqueAt(clientX, clientY);
      if (check && check.hit) {
        if (!isPointerOverPortrait) {
          spotCurrentX = check.localX;
          spotCurrentY = check.localY;
        }
        isPointerOverPortrait = true;
        spotTargetX = check.localX;
        spotTargetY = check.localY;
        spotTargetR = SPOTLIGHT_RADIUS;
        section.style.cursor = PENCIL_CURSOR;
      } else {
        isPointerOverPortrait = false;
        spotTargetR = 0;
        section.style.cursor = '';
      }
    };

    const handlePointerEnter = () => {
      refreshRects();
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (!sectionRect) refreshRects();
      const rect = sectionRect;
      if (!rect || rect.width === 0 || rect.height === 0) return;
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      targetX = Math.max(-0.5, Math.min(0.5, nx));
      targetY = Math.max(-0.5, Math.min(0.5, ny));

      hasCursorMoved = true;
      updatePortraitCursor(e.clientX, e.clientY);
      scheduleTick();
    };

    const handlePointerLeave = () => {
      sectionRect = null;
      btnRect = null;
      targetX = 0;
      targetY = 0;
      isPointerOverPortrait = false;
      hasCursorMoved = false;
      spotTargetR = 0;
      section.style.cursor = '';
      scheduleTick();
    };

    const handleScroll = () => {
      targetScroll = window.scrollY;
      if (hasCursorMoved && isPointerOverPortrait) {
        if (targetScroll > (sectionRect?.height ?? window.innerHeight)) {
          isPointerOverPortrait = false;
          spotTargetR = 0;
          section.style.cursor = '';
        }
      }
      scheduleTick();
    };

    const tick = () => {
      rafId = 0;
      if (!isVisible) return;

      const dx = targetX - currentX;
      const dy = targetY - currentY;
      const ds = targetScroll - currentScroll;
      const sx = spotTargetX - spotCurrentX;
      const sy = spotTargetY - spotCurrentY;
      const sr = spotTargetR - spotCurrentR;

      currentX += dx * 0.075;
      currentY += dy * 0.075;
      currentScroll += ds * 0.14;

      const s = Math.min(currentScroll, 900);

      if (wordLayerRef.current) {
        wordLayerRef.current.style.transform = `translate3d(${(-currentX * 22).toFixed(2)}px, ${(-currentY * 12 + s * 0.18).toFixed(2)}px, 0)`;
      }
      if (portraitLayerRef.current) {
        portraitLayerRef.current.style.transform = `translate3d(${(currentX * 28).toFixed(2)}px, ${(currentY * 10 + s * 0.06).toFixed(2)}px, 0)`;
      }
      if (kickerLayerRef.current) {
        kickerLayerRef.current.style.transform = `translate3d(${(-currentX * 8).toFixed(2)}px, ${(-currentY * 5 + s * 0.1).toFixed(2)}px, 0)`;
      }
      if (nameLayerRef.current) {
        nameLayerRef.current.style.transform = `translate3d(${(currentX * 14).toFixed(2)}px, ${(currentY * 6 + s * 0.08).toFixed(2)}px, 0)`;
      }

      spotCurrentX += sx * 0.24;
      spotCurrentY += sy * 0.24;
      spotCurrentR += sr * (spotTargetR > spotCurrentR ? 0.18 : 0.14);
      sketchPortraitRef.current?.setSpotlight(spotCurrentX, spotCurrentY, spotCurrentR);

      // Go straight to sleep once all motion settles so idle CPU/GPU usage drops to 0%
      const stillMoving =
        Math.abs(dx) > 0.0008 ||
        Math.abs(dy) > 0.0008 ||
        Math.abs(ds) > 0.35 ||
        Math.abs(sx) > 0.25 ||
        Math.abs(sy) > 0.25 ||
        Math.abs(sr) > 0.25;

      if (stillMoving) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentX = targetX;
        currentY = targetY;
        currentScroll = targetScroll;
        spotCurrentR = spotTargetR;
        if (spotTargetR === 0) {
          sketchPortraitRef.current?.setSpotlight(0, 0, 0);
        }
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
        if (isVisible) scheduleTick();
        else if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0 }
    );
    io.observe(section);

    section.addEventListener('pointerenter', handlePointerEnter);
    section.addEventListener('pointermove', handlePointerMove, { passive: true });
    section.addEventListener('pointerleave', handlePointerLeave);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', refreshRects, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      io.disconnect();
      section.style.cursor = '';
      section.removeEventListener('pointerenter', handlePointerEnter);
      section.removeEventListener('pointermove', handlePointerMove);
      section.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', refreshRects);
    };
  }, []);

  // Gentle magnetic hover pull on the white CONTACT button (cached rect avoids reflow)
  const contactBtnRectRef = useRef<DOMRect | null>(null);

  const handleButtonEnter = () => {
    if (contactBtnRef.current) {
      contactBtnRectRef.current = contactBtnRef.current.getBoundingClientRect();
    }
  };

  const handleButtonMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== 'mouse' || !contactBtnRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = contactBtnRectRef.current ?? contactBtnRef.current.getBoundingClientRect();
    contactBtnRectRef.current = rect;
    const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.16;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.22;
    contactBtnRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  };

  const handleButtonLeave = () => {
    contactBtnRectRef.current = null;
    if (!contactBtnRef.current) return;
    contactBtnRef.current.style.transform = 'translate3d(0, 0, 0)';
  };

  const wordLetters = PROFILE.heroWord.split('');

  return (
    <header
      ref={sectionRef}
      className="relative w-full bg-[#015c50] overflow-hidden"
    >
      <div className="relative w-full min-h-[340px] sm:min-h-0 sm:aspect-[16/7.6] max-h-[86svh] max-w-[1920px] mx-auto overflow-hidden [@media(max-height:520px)]:aspect-auto [@media(max-height:520px)]:h-[92svh] [@media(max-height:520px)]:min-h-[300px]">
        {/* Option B: Brief minimalist camera focus reticle & exposure shutter flash (auto-unmounts after 1.25s) */}
        {showOptics && (
          <div className="absolute inset-0 pointer-events-none z-40" aria-hidden="true">
            {/* Subtle warm-white shutter exposure flash */}
            <div className="hero-shutter-flash absolute inset-0 bg-[#f9ffd7]" />

            {/* Four razor-thin corner focus brackets locking inward */}
            <div className="hero-reticle absolute inset-[4%] sm:inset-[5.5%]">
              <span className="absolute top-0 left-0 w-7 sm:w-10 h-7 sm:h-10 border-t border-l border-white/65" />
              <span className="absolute top-0 right-0 w-7 sm:w-10 h-7 sm:h-10 border-t border-r border-white/65" />
              <span className="absolute bottom-0 left-0 w-7 sm:w-10 h-7 sm:h-10 border-b border-l border-white/65" />
              <span className="absolute bottom-0 right-0 w-7 sm:w-10 h-7 sm:h-10 border-b border-r border-white/65" />
            </div>

            {/* Delicate center crosshair snapping onto the focus point */}
            <div className="hero-crosshair absolute left-1/2 top-[48%] w-7 h-7">
              <span className="absolute left-1/2 top-0 bottom-0 w-px -translate-x-1/2 bg-[#f9bb18]/75" />
              <span className="absolute top-1/2 left-0 right-0 h-px -translate-y-1/2 bg-[#f9bb18]/75" />
            </div>
          </div>
        )}

        {/* Warm golden-yellow kicker (Option A horizontal wipe) */}
        <div
          ref={kickerLayerRef}
          className="absolute z-20 left-[5%] right-[5%] sm:right-auto top-[14%] sm:top-[21%] max-w-[90%] will-change-transform"
        >
          <p
            className={`${ready ? 'hero-kicker-enter' : 'opacity-0'} font-pdf-sans font-normal uppercase text-[#f9bb18] m-0 tracking-[0.02em] leading-snug sm:whitespace-nowrap`}
            style={{ fontSize: 'clamp(0.56rem, 1.18vw, 1.12rem)' }}
          >
            {PROFILE.kicker}
          </p>
        </div>

        {/* Massive white PORTFOLIO (Option B focus + tracking lock -> Option A letter-by-letter rise) */}
        <div
          ref={wordLayerRef}
          className="absolute z-10 left-[4.5%] right-[4.5%] top-[31%] sm:top-[31.5%] will-change-transform"
        >
          <h1
            className={`${ready ? 'hero-word-focus' : 'opacity-0'} font-pdf-display font-black uppercase text-white m-0 text-center leading-[0.82] tracking-[-0.035em] select-none whitespace-nowrap`}
            style={{ fontSize: 'clamp(3.15rem, 14.8vw, 14.75rem)' }}
            aria-label={PROFILE.heroWord}
          >
            <span className="inline-flex items-baseline overflow-hidden py-[0.04em] px-[0.05em]">
              {wordLetters.map((char, idx) => (
                <span
                  key={`${char}-${idx}`}
                  aria-hidden="true"
                  className={`${ready ? 'hero-letter-rise' : 'opacity-0'} inline-block`}
                  style={ready ? { animationDelay: `${0.2 + idx * 0.042}s` } : undefined}
                >
                  {char}
                </span>
              ))}
            </span>
          </h1>
        </div>

        {/* Foreground cutout portrait (Option B blur-to-sharp -> Option A smooth bottom rise + hover art-sketch spotlight) */}
        <div
          ref={portraitLayerRef}
          className="absolute inset-0 z-20 pointer-events-none select-none will-change-transform"
        >
          <SketchPortrait
            ref={sketchPortraitRef}
            src={PDF_ASSETS.heroPortrait}
            alt={`${PROFILE.name} portrait`}
            className={`${ready ? 'hero-portrait-enter' : 'opacity-0'} absolute bottom-0 left-[49%] h-[74%] sm:h-[78%] w-auto object-contain object-bottom pointer-events-none select-none`}
          />
        </div>

        {/* Clean Gotham-style name under OLIO (Option A horizontal wipe) */}
        <div
          ref={nameLayerRef}
          className="absolute z-30 right-[5.2%] top-[63%] sm:top-[65.5%] will-change-transform"
        >
          <span
            className={`${ready ? 'hero-name-enter' : 'opacity-0'} block font-['Courier_New',Courier,monospace] font-bold uppercase text-[#f9be24] leading-none tracking-[0.08em] select-none pointer-events-none whitespace-nowrap`}
            style={{ fontSize: 'clamp(0.75rem, 1.85vw, 1.75rem)' }}
            aria-hidden="true"
          >
            {PROFILE.name}
          </span>
        </div>

        {/* Crisp flat white CONTACT button (Option A left-to-right slice + magnetic golden sweep hover) */}
        <button
          ref={contactBtnRef}
          type="button"
          onClick={onContactClick}
          onPointerEnter={handleButtonEnter}
          onPointerMove={handleButtonMove}
          onPointerLeave={handleButtonLeave}
          className={`${ready ? 'hero-contact-enter' : 'opacity-0'} hero-contact-btn absolute z-30 left-[5%] bottom-[10%] sm:bottom-[12%] w-[21%] min-w-[116px] max-w-[280px] h-[36px] sm:h-[48px] inline-flex items-center justify-center bg-white text-[#015c50] hover:text-black font-pdf-sans font-semibold uppercase tracking-[0.04em] border-0 rounded-none cursor-pointer will-change-transform`}
          style={{ fontSize: 'clamp(0.65rem, 1.05vw, 0.95rem)' }}
        >
          <span>CONTACT</span>
        </button>
      </div>
    </header>
  );
};
