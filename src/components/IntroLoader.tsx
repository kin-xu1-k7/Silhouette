import React, { useEffect, useRef, useState } from 'react';

interface IntroLoaderProps {
  /** Fired right as the crimson curtain starts lifting so Hero animations run seamlessly underneath */
  onRevealStart: () => void;
  /** Fired once the loader finishes exiting and can be unmounted cleanly */
  onComplete: () => void;
}

type LoaderPhase = 'bn' | 'hi' | 'en' | 'logo' | 'exit';

export const INTRO_SEEN_KEY = 'km_intro_seen_v1';

const GREETINGS = [
  {
    key: 'bn' as const,
    text: 'নমস্কার',
    fontClass: "font-['Noto_Serif_Bengali',serif]",
    lang: 'bn',
  },
  {
    key: 'hi' as const,
    text: 'नमस्ते',
    fontClass: "font-['Noto_Serif_Devanagari',serif]",
    lang: 'hi',
  },
  {
    key: 'en' as const,
    text: 'Hello',
    fontClass: 'font-pdf-serif italic tracking-[0.01em]',
    lang: 'en',
  },
];

export function shouldSkipIntro(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    if (window.sessionStorage.getItem(INTRO_SEEN_KEY) === '1') return true;
  } catch {
    return false;
  }
  return false;
}

export function markIntroSeen(): void {
  try {
    window.sessionStorage.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export const IntroLoader: React.FC<IntroLoaderProps> = ({
  onRevealStart,
  onComplete,
}) => {
  const [phase, setPhase] = useState<LoaderPhase>('bn');
  const skipRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    markIntroSeen();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    let completed = false;
    let exitTimer: number | null = null;
    const timers: number[] = [];

    const finishExit = (delayMs: number) => {
      exitTimer = window.setTimeout(() => {
        document.body.style.overflow = prevOverflow;
        onComplete();
      }, delayMs);
    };

    const triggerSkip = () => {
      if (completed) return;
      completed = true;
      timers.forEach((id) => window.clearTimeout(id));
      setPhase('exit');
      onRevealStart();
      finishExit(420);
    };
    skipRef.current = triggerSkip;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerSkip();
      }
    };
    window.addEventListener('keydown', onKey);

    // Brisk first-visit sequence (~1.48s before curtain lifts, ~2.05s total)
    timers.push(window.setTimeout(() => setPhase('hi'), 340));
    timers.push(window.setTimeout(() => setPhase('en'), 680));
    timers.push(window.setTimeout(() => setPhase('logo'), 1020));
    timers.push(
      window.setTimeout(() => {
        if (completed) return;
        completed = true;
        setPhase('exit');
        onRevealStart();
        finishExit(570);
      }, 1480)
    );
    // Watchdog safeguard ensures the overlay can never trap the visitor
    timers.push(
      window.setTimeout(() => {
        if (!completed) {
          completed = true;
          onRevealStart();
        }
        document.body.style.overflow = prevOverflow;
        onComplete();
      }, 2600)
    );

    return () => {
      skipRef.current = null;
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      timers.forEach((id) => window.clearTimeout(id));
      if (exitTimer !== null) window.clearTimeout(exitTimer);
    };
  }, [onComplete, onRevealStart]);

  const activeGreeting = GREETINGS.find((g) => g.key === phase);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Kingshuk Majee portfolio"
      onClick={() => skipRef.current?.()}
      className={`intro-loader fixed inset-0 z-[200] flex items-center justify-center bg-[#b84c65] text-[#eeddac] overflow-hidden cursor-pointer ${
        phase === 'exit' ? 'intro-loader-exit pointer-events-none' : ''
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 64% at 50% 50%, rgba(238,221,172,0.08) 0%, rgba(184,76,101,0) 68%)',
        }}
      />

      <div className="relative z-10 flex items-center justify-center px-6 text-center min-h-[120px]">
        {activeGreeting && (
          <div className="overflow-hidden px-4 py-2">
            <span
              key={activeGreeting.key}
              lang={activeGreeting.lang}
              className={`intro-greeting block ${activeGreeting.fontClass} font-normal leading-[1.15] text-[#eeddac] select-none`}
              style={{ fontSize: 'clamp(2.8rem, 8.2vw, 6.2rem)' }}
            >
              {activeGreeting.text}
            </span>
          </div>
        )}

        {(phase === 'logo' || phase === 'exit') && (
          <div
            className={`flex flex-col items-center justify-center ${
              phase === 'exit' ? 'intro-logo-lift' : ''
            }`}
          >
            <span
              className="intro-logo-mark block font-pdf-serif font-normal text-[#eeddac] leading-none select-none"
              style={{ fontSize: 'clamp(4.2rem, 13vw, 8.8rem)' }}
            >
              KM
            </span>
            <span
              aria-hidden="true"
              className="intro-logo-rule block mt-3 h-[1.5px] w-20 bg-[#eeddac]/75 origin-center"
            />
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          skipRef.current?.();
        }}
        aria-label="Skip intro animation"
        className="absolute bottom-6 right-6 z-20 px-4 py-2 min-h-[36px] rounded-full border border-[#eeddac]/45 bg-transparent hover:bg-[#eeddac]/12 text-[#eeddac] font-pdf-sans text-xs font-medium tracking-[0.06em] uppercase cursor-pointer transition-colors"
      >
        Skip
      </button>
    </div>
  );
};
