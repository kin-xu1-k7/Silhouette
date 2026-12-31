import React, { useEffect, useRef, useState } from 'react';
import { PDF_ASSETS, PROFILE } from '../data/portfolioData';

interface StudioSectionProps {
  onEnterClick: () => void;
}

const STUDIO_LETTERS = PROFILE.studioTitle.split('');

// Symmetrical center-outward stagger matching Charminar's arch & flanking minarets
// For "STUDIO" (indices 0..5): U(2), D(3) -> T(1), I(4) -> S(0), O(5)
function getCenterDelayMs(index: number, total: number): number {
  const center = (total - 1) / 2;
  const dist = Math.abs(index - center);
  return Math.round(20 + (dist - 0.5) * 65);
}

export const StudioSection: React.FC<StudioSectionProps> = ({ onEnterClick }) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const bgLayerRef = useRef<HTMLDivElement | null>(null);
  const [revealed, setRevealed] = useState(false);

  // Trigger editorial text reveal right as Studio begins entering view (zero perceived delay)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setRevealed(true);
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setRevealed(true);
          io.disconnect();
        }
      },
      { rootMargin: '100px 0px', threshold: 0.05 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const sectionRectRef = useRef<DOMRect | null>(null);

  const handlePointerEnter = () => {
    if (sectionRef.current) {
      sectionRectRef.current = sectionRef.current.getBoundingClientRect();
    }
  };

  // Subtle ambient architectural depth following mouse pointer (zero reflow)
  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const bg = bgLayerRef.current;
    const rect = sectionRectRef.current;
    if (!bg || !rect || rect.width === 0 || rect.height === 0) return;

    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    bg.style.transform = `translate3d(${(-nx * 14).toFixed(2)}px, ${(-ny * 10).toFixed(2)}px, 0)`;
  };

  const handlePointerLeave = () => {
    sectionRectRef.current = null;
    const bg = bgLayerRef.current;
    if (!bg) return;
    bg.style.transform = 'translate3d(0, 0, 0)';
  };

  return (
    <section
      ref={sectionRef}
      id="studio"
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative w-full min-h-[380px] sm:min-h-0 sm:aspect-[932/522] sm:max-h-[100svh] flex flex-col items-center justify-center overflow-hidden bg-[#4e4e4e] [@media(max-height:520px)]:aspect-auto [@media(max-height:520px)]:h-[100svh] [@media(max-height:520px)]:min-h-[320px]"
    >
      {/* Monochrome Charminar photo backdrop with gentle breathe-in settle + pointer depth */}
      <div
        ref={bgLayerRef}
        className="pointer-events-none absolute inset-[-24px] transition-transform duration-700 ease-out will-change-transform"
      >
        <img
          src={PDF_ASSETS.studioBg}
          alt="Monochrome photograph of Charminar minarets"
          width={1200}
          height={1599}
          loading="lazy"
          decoding="async"
          draggable={false}
          className={`w-full h-full object-cover object-[50%_46%] block transition-transform duration-[1800ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
            revealed ? 'scale-[1.03]' : 'scale-[1.1]'
          }`}
        />
      </div>

      {/* Subtle neutral scrim for crisp readability */}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/14 via-black/18 to-black/26"
        aria-hidden="true"
      />

      {/* Exact screenshot-proportioned typography overlay */}
      <div className="relative z-10 w-full h-full px-6 py-16 sm:p-0 flex flex-col items-center justify-center text-center">
        {/* Golden "S T U D I O" — symmetrical center-outward curtain + focus pull + subtle gold sheen */}
        <h2
          className={`font-pdf-studio font-normal uppercase text-[#ecc130] leading-[0.88] m-0 select-none flex items-center justify-center drop-shadow-[0_4px_20px_rgba(0,0,0,0.32)] sm:absolute sm:left-0 sm:right-0 sm:top-[40.5%] ${
            revealed ? 'studio-title-tracking' : ''
          }`}
          style={{
            fontSize: 'clamp(2.8rem, 11.2vw, 9.8rem)',
            letterSpacing: '0.2em',
            paddingLeft: '0.2em',
          }}
        >
          {STUDIO_LETTERS.map((letter, idx) => (
            <span
              key={`${letter}-${idx}`}
              className="inline-block overflow-hidden py-[0.06em]"
            >
              <span
                className={`inline-block ${
                  revealed ? 'studio-letter-rise studio-gold-sheen' : 'opacity-0 translate-y-[110%]'
                }`}
                style={{
                  animationDelay: revealed
                    ? `${getCenterDelayMs(idx, STUDIO_LETTERS.length)}ms, 860ms`
                    : undefined,
                }}
              >
                {letter}
              </span>
            </span>
          ))}
        </h2>

        {/* Spaced 4-word kicker directly beneath STUDIO */}
        <div
          className="mt-3 sm:mt-0 w-full max-w-[300px] sm:max-w-none sm:w-[49.5%] flex items-center justify-between gap-2 font-pdf-sans font-semibold uppercase text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] sm:absolute sm:left-1/2 sm:-translate-x-1/2 sm:top-[58.2%]"
          style={{
            fontSize: 'clamp(0.62rem, 1.32vw, 1.18rem)',
            letterSpacing: '0.03em',
          }}
        >
          {PROFILE.studioKicker.map((word, idx) => (
            <span key={word} className="inline-block overflow-hidden py-0.5">
              <span
                className={`inline-block ${
                  revealed ? 'studio-kicker-word' : 'opacity-0 translate-y-full'
                }`}
                style={{
                  animationDelay: revealed ? `${220 + idx * 45}ms` : undefined,
                }}
              >
                {word}
              </span>
            </span>
          ))}
        </div>

        {/* Lower tagline — centered exhibition iris wipe */}
        <p
          className={`mt-12 sm:mt-0 font-pdf-sans font-medium uppercase text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.72)] m-0 sm:absolute sm:left-[6%] sm:right-[6%] sm:top-[76.4%] sm:whitespace-nowrap ${
            revealed ? 'studio-tagline-reveal' : 'opacity-0'
          }`}
          style={{
            fontSize: 'clamp(0.68rem, 1.28vw, 1.16rem)',
            letterSpacing: '0.035em',
          }}
        >
          {PROFILE.studioTagline}
        </p>

        {/* ENTER CTA with center-expanding crisp horizontal underline */}
        <button
          type="button"
          onClick={onEnterClick}
          className={`studio-enter-btn mt-6 sm:mt-0 group relative inline-flex flex-col items-center justify-center bg-transparent border-0 p-1 cursor-pointer font-pdf-sans font-bold uppercase text-white hover:text-[#ecc130] drop-shadow-[0_2px_10px_rgba(0,0,0,0.72)] transition-colors duration-300 sm:absolute sm:left-1/2 sm:-translate-x-1/2 sm:top-[86.8%] ${
            revealed ? 'studio-enter-reveal' : 'opacity-0'
          }`}
          style={{
            fontSize: 'clamp(0.8rem, 1.38vw, 1.22rem)',
            letterSpacing: '0.03em',
          }}
        >
          <span className="leading-none">{PROFILE.studioCta}</span>
          <span
            aria-hidden="true"
            className={`mt-[3px] h-[2px] w-[142%] bg-white group-hover:bg-[#ecc130] transition-colors duration-300 origin-center ${
              revealed ? 'studio-underline-draw' : 'scale-x-0'
            }`}
          />
        </button>
      </div>
    </section>
  );
};
