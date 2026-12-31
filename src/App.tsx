import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { PDF_ASSETS, PROFILE } from './data/portfolioData';
import { HeroSection } from './components/HeroSection';
import { SkillsStatsSection } from './components/SkillsStatsSection';
import { StudioSection } from './components/StudioSection';
import { ConcaveInfiniteGallery } from './components/ConcaveInfiniteGallery';
import { ContactSection } from './components/ContactSection';
import { Navbar } from './components/Navbar';
import { IntroLoader, shouldSkipIntro } from './components/IntroLoader';
import { InteractiveIdCard } from './components/InteractiveIdCard';
import { prefetchPortfolioApis } from './utils/dataCache';

const ProjectsCarousel3DModal = lazy(() =>
  import('./components/ProjectsCarousel3DModal').then((m) => ({
    default: m.ProjectsCarousel3DModal,
  }))
);

const PinterestGlobe3DModal = lazy(() =>
  import('./components/PinterestGlobe3DModal').then((m) => ({
    default: m.PinterestGlobe3DModal,
  }))
);

type ModalView = 'projects' | 'hobbies' | null;

export default function App() {
  const [modalView, setModalView] = useState<ModalView>(null);
  const [socialsOpen, setSocialsOpen] = useState(false);
  const [skipIntro] = useState<boolean>(() => shouldSkipIntro());
  const [loaderMounted, setLoaderMounted] = useState(() => !skipIntro);
  const [heroReady, setHeroReady] = useState(() => skipIntro);
  const socialsRef = useRef<HTMLDivElement | null>(null);

  const handleLoaderReveal = useCallback(() => {
    setHeroReady(true);
  }, []);

  const handleLoaderComplete = useCallback(() => {
    setLoaderMounted(false);
  }, []);

  // Warm pinned repos & Pinterest caches during intro curtain so scrolling & 3D modals open instantly
  useEffect(() => {
    prefetchPortfolioApis();
  }, []);
  const heroStickyRef = useRef<HTMLDivElement | null>(null);
  const heroRecessRef = useRef<HTMLDivElement | null>(null);
  const heroDimRef = useRef<HTMLDivElement | null>(null);
  const storyStickyRef = useRef<HTMLElement | null>(null);
  const storyRecessRef = useRef<HTMLDivElement | null>(null);
  const storyDimRef = useRef<HTMLDivElement | null>(null);
  const proudStickyRef = useRef<HTMLElement | null>(null);
  const proudRecessRef = useRef<HTMLDivElement | null>(null);
  const proudDimRef = useRef<HTMLDivElement | null>(null);
  const skillsSectionRef = useRef<HTMLElement | null>(null);
  const skillsStickyRef = useRef<HTMLDivElement | null>(null);
  const skillsRecessRef = useRef<HTMLDivElement | null>(null);
  const skillsDimRef = useRef<HTMLDivElement | null>(null);
  const [skillsStickyTop, setSkillsStickyTop] = useState(0);
  const studioStickyRef = useRef<HTMLDivElement | null>(null);
  const studioRecessRef = useRef<HTMLDivElement | null>(null);
  const studioDimRef = useRef<HTMLDivElement | null>(null);
  const gallerySectionRef = useRef<HTMLElement | null>(null);
  const cardHeightsRef = useRef<Map<HTMLElement, number>>(new Map());

  // Escape closes footer socials dropdown
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && socialsOpen) {
        setSocialsOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [socialsOpen]);

  // Close socials menu on outside click
  useEffect(() => {
    if (!socialsOpen) return;
    const onClick = (e: MouseEvent) => {
      if (socialsRef.current && !socialsRef.current.contains(e.target as Node)) {
        setSocialsOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [socialsOpen]);

  // Dynamically pin any sticky card right when its bottom hits viewport bottom AND cache heights so scroll reads zero layout properties
  useEffect(() => {
    const els = [
      heroStickyRef.current,
      storyStickyRef.current,
      proudStickyRef.current,
      skillsStickyRef.current,
      studioStickyRef.current,
    ].filter((n): n is HTMLElement => n !== null);
    if (els.length === 0) return;

    const updateTops = () => {
      const vh = window.innerHeight;
      for (const el of els) {
        const h = el.offsetHeight;
        cardHeightsRef.current.set(el, h);
        if (el === heroStickyRef.current) continue;
        const topOffset = Math.min(0, Math.round(vh - h));
        if (el === skillsStickyRef.current) {
          setSkillsStickyTop(topOffset);
        } else {
          el.style.top = `${topOffset}px`;
        }
      }
    };

    updateTops();
    const ro = new ResizeObserver(updateTops);
    for (const el of els) ro.observe(el);
    window.addEventListener('resize', updateTops, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateTops);
    };
  }, []);

  // Batched, zero-thrash scroll-linked depth recession on pinned cards
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let rafId = 0;
    const prevProgress = new Map<string, number>();

    const pairs = [
      {
        id: 'hero',
        under: heroStickyRef.current,
        recess: heroRecessRef.current,
        dim: heroDimRef.current,
        over: storyStickyRef.current,
      },
      {
        id: 'story',
        under: storyStickyRef.current,
        recess: storyRecessRef.current,
        dim: storyDimRef.current,
        over: proudStickyRef.current,
      },
      {
        id: 'proud',
        under: proudStickyRef.current,
        recess: proudRecessRef.current,
        dim: proudDimRef.current,
        over: skillsStickyRef.current,
      },
      {
        id: 'skills',
        under: skillsStickyRef.current,
        recess: skillsRecessRef.current,
        dim: skillsDimRef.current,
        over: studioStickyRef.current,
      },
      {
        id: 'studio',
        under: studioStickyRef.current,
        recess: studioRecessRef.current,
        dim: studioDimRef.current,
        over: gallerySectionRef.current,
      },
    ];

    const updateRecession = () => {
      rafId = 0;
      const vh = window.innerHeight;
      const heights = cardHeightsRef.current;

      // Phase 1: Batch all layout reads first (zero interleaved read/write thrashing)
      const updates: Array<{
        recess: HTMLElement;
        dim: HTMLElement;
        rounded: number;
      }> = [];

      for (const p of pairs) {
        if (!p.under || !p.recess || !p.dim || !p.over) continue;
        const underH = heights.get(p.under) || vh;
        const visibleHeight = Math.min(underH, vh);
        const overTop = p.over.getBoundingClientRect().top;
        const raw = (visibleHeight - overTop) / visibleHeight;
        const rounded = Math.round(Math.max(0, Math.min(1, raw)) * 1000) / 1000;

        if (prevProgress.get(p.id) !== rounded) {
          prevProgress.set(p.id, rounded);
          updates.push({ recess: p.recess, dim: p.dim, rounded });
        }
      }

      // Phase 2: Batch all GPU-composited style writes
      for (const u of updates) {
        u.recess.style.transform = `scale(${(1 - u.rounded * 0.06).toFixed(4)})`;
        u.dim.style.opacity = (u.rounded * 0.28).toFixed(4);
      }
    };

    const schedule = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateRecession);
      }
    };

    updateRecession();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div id="top" className="min-h-screen w-full bg-[#030405] text-white overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[250] focus:px-4 focus:py-2 focus:rounded-md focus:bg-[#fdfedb] focus:text-[#111417] focus:font-pdf-sans focus:text-sm focus:font-semibold"
      >
        Skip to content
      </a>
      {loaderMounted && (
        <IntroLoader
          onRevealStart={handleLoaderReveal}
          onComplete={handleLoaderComplete}
        />
      )}
      <Navbar onNavigate={scrollToSection} />
      <main id="main-content">
      {/* Pinned Card-Deck Wrapper: Hero pins while Section 2 (My story) stacks smoothly over it */}
      <div className="relative bg-[#013b33]">
        <div
          ref={heroStickyRef}
          className="sticky top-0 z-10 overflow-hidden bg-[#013b33]"
        >
          <div
            ref={heroRecessRef}
            className="relative origin-center will-change-transform"
          >
            {/* 1. HERO — Option B (Camera Focus & Aperture) -> Option A (Editorial Shutter Reveal) */}
            <HeroSection
              ready={heroReady}
              onContactClick={() => scrollToSection('contact')}
            />
          </div>
          {/* GPU-composited dimming veil (100% -> 72% perceived brightness as Section 2 covers it) */}
          <div
            ref={heroDimRef}
            className="pointer-events-none absolute inset-0 bg-black will-change-[opacity]"
            style={{ opacity: 0 }}
            aria-hidden="true"
          />
        </div>

        {/* 2. MY STORY — Exact Section 2 proportions (937×526 / 16:9 canvas), stacks over Hero then pins for Section 3 */}
        <section
          ref={storyStickyRef}
          id="story"
          className="sticky top-0 z-20 w-full bg-[#2c2a1e] text-[#000000] overflow-hidden shadow-[0_-12px_28px_rgba(0,0,0,0.28)]"
        >
          <div
            ref={storyRecessRef}
            className="relative w-full bg-[#fdfedb] origin-center will-change-transform"
          >
            <div className="relative w-full sm:aspect-[937/526] max-w-[1920px] mx-auto flex flex-col justify-between [@media(max-height:520px)]:aspect-auto [@media(max-height:520px)]:h-[100svh] [@media(max-height:520px)]:min-h-[320px]">
              {/* Upper cream band (69% of section height) */}
              <div className="relative w-full sm:h-[69%] px-6 sm:px-0 pt-14 pb-12 sm:pt-0 sm:pb-0">
                {/* "My story" title (left: 7.7%, top: 20.1% of cream band = 13.9% of section) */}
                <h2
                  className="font-pdf-serif font-normal leading-[0.94] tracking-[-0.015em] text-black m-0 sm:absolute sm:left-[7.7%] sm:top-[20.1%]"
                  style={{ fontSize: 'clamp(3.2rem, 6.9vw, 6.8rem)' }}
                >
                  {PROFILE.storyTitle}
                </h2>

                {/* Right bio paragraph (left: 50.7%, top: 20.7% of cream band = 14.3% of section, width: 40%) */}
                <p
                  className="font-pdf-sans font-normal leading-[1.38] text-[#111111] mt-6 sm:mt-0 m-0 max-w-[42ch] sm:max-w-none sm:w-[40%] sm:absolute sm:left-[50.7%] sm:top-[20.7%]"
                  style={{ fontSize: 'clamp(1rem, 1.85vw, 1.78rem)' }}
                >
                  {PROFILE.storyBody}
                </p>

                {/* Single-line italic mantra spanning across lower cream area (top: 79.6% of cream band = 54.9% of section) */}
                <p
                  className="mt-12 sm:mt-0 font-pdf-serif italic leading-[1.18] text-black text-center m-0 sm:absolute sm:left-[5.5%] sm:right-[5.5%] sm:top-[78.5%] sm:whitespace-nowrap tracking-[0.005em]"
                  style={{ fontSize: 'clamp(1.3rem, 2.85vw, 2.8rem)' }}
                >
                  {PROFILE.storyMantra}
                </p>
              </div>

              {/* Warm sunlit desk & notebook photo strip (exact 31% bottom slice, zoomed onto coffee cup & hands) */}
              <div className="relative w-full h-[160px] sm:h-[31%] overflow-hidden bg-[#5d3d26]">
                <img
                  src={PDF_ASSETS.deskStrip}
                  alt="Writing in a notebook beside a cup of coffee on a sunlit desk"
                  width={1920}
                  height={1280}
                  loading="eager"
                  decoding="async"
                  draggable={false}
                  className="w-full h-full object-cover object-[42%_34%] scale-[1.24] origin-[42%_34%] block"
                />
              </div>
            </div>
          </div>
          {/* GPU-composited dimming veil (100% -> 72% perceived brightness as Section 3 covers it) */}
          <div
            ref={storyDimRef}
            className="pointer-events-none absolute inset-0 bg-black will-change-[opacity]"
            style={{ opacity: 0 }}
            aria-hidden="true"
          />
        </section>

        {/* 3. A FEW THINGS I'M PROUD OF — Exact Section 3 proportions (936×521 on #bf884f), stacks over Section 2 then pins for Section 4 */}
        <section
          ref={proudStickyRef}
          id="proud"
          className="sticky top-0 z-30 w-full bg-[#4f341b] text-[#000000] overflow-hidden shadow-[0_-12px_28px_rgba(0,0,0,0.28)]"
        >
          <div
            ref={proudRecessRef}
            className="relative w-full bg-[#bf884f] origin-center will-change-transform"
          >
            <div className="proud-canvas relative w-full sm:aspect-[936/521] max-w-[1920px] mx-auto px-6 py-16 sm:p-0">
              {/* Top Title Group */}
              <div className="proud-heading-group sm:contents">
                {/* Heading (left: 7.4%, top: 12.3%) */}
                <h2
                  className="proud-title font-pdf-serif font-normal leading-[0.98] tracking-[-0.015em] text-black m-0 sm:absolute sm:left-[7.4%] sm:top-[12.3%] sm:whitespace-nowrap"
                  style={{ fontSize: 'clamp(2.4rem, 6.95vw, 6.75rem)' }}
                >
                  {PROFILE.proudTitle}
                </h2>

                {/* Subtitle (left: 7.5%, top: 32.3%) */}
                <p
                  className="proud-subtitle font-pdf-sans font-normal text-black mt-4 sm:mt-0 m-0 sm:absolute sm:left-[7.5%] sm:top-[32.3%]"
                  style={{ fontSize: 'clamp(0.95rem, 1.6vw, 1.5rem)' }}
                >
                  {PROFILE.proudSubtitle}
                </p>
              </div>

              {/* Two-column group: absolute pixel-matched on tablet/desktop, clean stacked on mobile portrait, clean 2-col grid on mobile landscape */}
              <div className="proud-grid mt-14 sm:mt-0 grid grid-cols-1 sm:block gap-12">
                {/* PROJECTS column (left: 7.6%, top: 66.4%) */}
                <div className="proud-col flex flex-col items-start sm:contents">
                  <h3
                    className="proud-col-title font-pdf-display font-extrabold uppercase tracking-[0.01em] text-black m-0 sm:absolute sm:left-[7.6%] sm:top-[66.4%]"
                    style={{ fontSize: 'clamp(1rem, 1.65vw, 1.6rem)' }}
                  >
                    {PROFILE.projectsTitle}
                  </h3>
                  <p
                    className="proud-col-desc font-pdf-sans font-normal leading-[1.32] text-black mt-2 sm:mt-0 m-0 max-w-[24ch] sm:max-w-none sm:w-[23%] sm:absolute sm:left-[7.6%] sm:top-[72%]"
                    style={{ fontSize: 'clamp(0.84rem, 1.38vw, 1.35rem)' }}
                  >
                    {PROFILE.projectsDescription}
                  </p>
                  <button
                    type="button"
                    onClick={() => setModalView('projects')}
                    className="proud-col-btn mt-5 sm:mt-0 inline-flex items-center justify-center rounded-full bg-black hover:bg-[#1e1e1e] text-white font-pdf-sans font-semibold border-0 cursor-pointer transition-colors whitespace-nowrap px-9 py-2.5 sm:px-0 sm:py-0 sm:w-[17%] sm:min-w-[144px] sm:h-[6.2%] sm:min-h-[34px] sm:absolute sm:left-[7.5%] sm:top-[82.1%]"
                    style={{ fontSize: 'clamp(0.8rem, 1.25vw, 1.15rem)' }}
                  >
                    {PROFILE.projectsCta}
                  </button>
                </div>

                {/* HOBBIES column (left: 37.2%, top: 66.4%) */}
                <div className="proud-col flex flex-col items-start sm:contents">
                  <h3
                    className="proud-col-title font-pdf-display font-extrabold uppercase tracking-[0.01em] text-black m-0 sm:absolute sm:left-[37.2%] sm:top-[66.4%]"
                    style={{ fontSize: 'clamp(1rem, 1.65vw, 1.6rem)' }}
                  >
                    {PROFILE.hobbiesTitle}
                  </h3>
                  <p
                    className="proud-col-desc font-pdf-sans font-normal leading-[1.32] text-black mt-2 sm:mt-0 m-0 max-w-[22ch] sm:max-w-none sm:w-[20%] sm:absolute sm:left-[37.2%] sm:top-[72%]"
                    style={{ fontSize: 'clamp(0.84rem, 1.38vw, 1.35rem)' }}
                  >
                    {PROFILE.hobbiesDescription}
                  </p>
                  <button
                    type="button"
                    onClick={() => setModalView('hobbies')}
                    className="proud-col-btn mt-5 sm:mt-0 inline-flex items-center justify-center rounded-full bg-black hover:bg-[#1e1e1e] text-white font-pdf-sans font-semibold border-0 cursor-pointer transition-colors whitespace-nowrap px-9 py-2.5 sm:px-0 sm:py-0 sm:w-[17%] sm:min-w-[144px] sm:h-[6.2%] sm:min-h-[34px] sm:absolute sm:left-[37.1%] sm:top-[82.1%]"
                    style={{ fontSize: 'clamp(0.8rem, 1.25vw, 1.15rem)' }}
                  >
                    {PROFILE.hobbiesCta}
                  </button>
                </div>
              </div>

              {/* Interactive swinging lanyard ID card anchored in the open right space */}
              <div className="proud-id-anchor mt-12 sm:mt-0 sm:absolute sm:top-0 sm:right-[7.5%] lg:right-[9%] flex justify-center z-20">
                <InteractiveIdCard />
              </div>
            </div>
          </div>
          {/* GPU-composited dimming veil (100% -> 72% perceived brightness as Section 4 covers it) */}
          <div
            ref={proudDimRef}
            className="pointer-events-none absolute inset-0 bg-black will-change-[opacity]"
            style={{ opacity: 0 }}
            aria-hidden="true"
          />
        </section>

        {/* 4. SKILLS, GITHUB & LEETCODE — Warm Charcoal #14171a Editorial Bento, dynamically pins at bottom edge so Studio stacks smoothly over it */}
        <div
          ref={skillsStickyRef}
          className="sticky z-40 overflow-hidden bg-[#0b0d0f] shadow-[0_-12px_28px_rgba(0,0,0,0.34)]"
          style={{ top: `${skillsStickyTop}px` }}
        >
          <div
            ref={skillsRecessRef}
            className="relative origin-bottom will-change-transform"
          >
            <SkillsStatsSection ref={skillsSectionRef} />
          </div>
          {/* GPU-composited dimming veil (100% -> 72% perceived brightness as Studio covers it) */}
          <div
            ref={skillsDimRef}
            className="pointer-events-none absolute inset-0 bg-black will-change-[opacity]"
            style={{ opacity: 0 }}
            aria-hidden="true"
          />
        </div>

        {/* 5. STUDIO BANNER — Exact 932×522 monochrome Charminar + animated golden STUDIO, stacks cleanly over Skills then pins for Gallery */}
        <div
          ref={studioStickyRef}
          className="sticky top-0 z-50 w-full overflow-hidden bg-[#2b2b2b] shadow-[0_-12px_28px_rgba(0,0,0,0.38)]"
        >
          <div
            ref={studioRecessRef}
            className="relative w-full bg-[#4e4e4e] origin-center will-change-transform"
          >
            <StudioSection onEnterClick={() => scrollToSection('gallery')} />
          </div>
          <div
            ref={studioDimRef}
            className="pointer-events-none absolute inset-0 bg-black will-change-[opacity]"
            style={{ opacity: 0 }}
            aria-hidden="true"
          />
        </div>
      </div>

      <div className="relative z-[60] shadow-[0_-12px_28px_rgba(0,0,0,0.34)]">
        {/* 6. GALLERY — Infinite 3D Concave (Inward Fisheye) Gallery pulling live @kinxuk Pinterest pins (+ backup photos) */}
        <section
          ref={gallerySectionRef}
          id="gallery"
          className="w-full bg-[#121519]"
        >
          <ConcaveInfiniteGallery />
        </section>

        {/* 7. CONTACT — Clean non-stacked sunlit cafe section matching screenshot proportions */}
        <ContactSection />
      </div>
      </main>

      {/* 8. FOOTER — Minimal black strip with Socials only (Email removed) */}
      <footer className="relative z-[60] w-full bg-[#030405] text-white">
        <div className="max-w-[1360px] mx-auto px-8 sm:px-24 lg:px-40 py-7 sm:py-9 flex items-center justify-center">
          <div ref={socialsRef} className="relative">
            <button
              type="button"
              aria-expanded={socialsOpen}
              onClick={() => setSocialsOpen((prev) => !prev)}
              className="font-pdf-sans font-bold text-sm sm:text-base text-white hover:text-[#f9ffd7] underline underline-offset-4 decoration-white bg-transparent border-0 p-0 cursor-pointer transition-colors"
            >
              Socials
            </button>

            {socialsOpen && (
              <div
                role="menu"
                className="absolute left-1/2 -translate-x-1/2 bottom-full mb-3 w-52 bg-[#111316] border border-white/18 rounded-lg p-1.5 shadow-2xl z-30 animate-modal-fade"
              >
                {PROFILE.socials.map((s) => (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    role="menuitem"
                    onClick={() => setSocialsOpen(false)}
                    className="flex items-center px-3 py-2.5 rounded font-pdf-sans text-sm text-white/90 hover:bg-white hover:text-black transition-colors no-underline whitespace-nowrap"
                  >
                    <span>{s.label}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </footer>

      {/* Lazy-loaded 3D Cylindrical Carousel of live pinned GitHub repo templates */}
      {modalView === 'projects' && (
        <Suspense fallback={null}>
          <ProjectsCarousel3DModal onClose={() => setModalView(null)} />
        </Suspense>
      )}

      {/* Lazy-loaded 3D Interactive Photo Globe of live @kinxuk Pinterest pins */}
      {modalView === 'hobbies' && (
        <Suspense fallback={null}>
          <PinterestGlobe3DModal onClose={() => setModalView(null)} />
        </Suspense>
      )}
    </div>
  );
}
