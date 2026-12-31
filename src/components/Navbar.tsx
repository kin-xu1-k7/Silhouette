import React, { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { PROFILE } from '../data/portfolioData';
import { useDialogFocus } from '../hooks/useDialogFocus';

interface NavbarProps {
  onNavigate: (id: string) => void;
}

const DESKTOP_LINKS = [
  { id: 'top', label: 'Home' },
  { id: 'story', label: 'Story' },
  { id: 'proud', label: 'Works' },
  { id: 'skills', label: 'Skills' },
  { id: 'studio', label: 'Studio' },
] as const;

const MENU_LINKS = [
  { id: 'top', label: 'Home' },
  { id: 'story', label: 'My Story' },
  { id: 'proud', label: 'Proud Of' },
  { id: 'skills', label: 'Skills' },
  { id: 'studio', label: 'Studio' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'contact', label: 'Contact' },
] as const;

export const Navbar: React.FC<NavbarProps> = ({ onNavigate }) => {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const dialogRef = useDialogFocus<HTMLDivElement>(menuOpen);

  // Track scroll threshold to collapse desktop navbar into floating burger icon
  useEffect(() => {
    let ticking = false;
    const update = () => {
      ticking = false;
      const isPast = window.scrollY > 72;
      setScrolled((prev) => (prev === isPast ? prev : isPast));
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Lock body scroll & support Escape when drawer menu is open
  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const handleSelect = (id: string) => {
    setMenuOpen(false);
    if (id === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    onNavigate(id);
  };

  return (
    <>
      {/* Top 3-zone bar visible at page top; smoothly glides away on scroll */}
      <header
        className={`fixed top-0 inset-x-0 z-[90] transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          scrolled || menuOpen
            ? 'opacity-0 -translate-y-4 pointer-events-none'
            : 'opacity-100 translate-y-0'
        }`}
      >
        <div className="w-full px-5 sm:px-9 lg:px-12 h-16 sm:h-[72px] flex items-center justify-between gap-8">
          {/* Zone 1: Non-interactive KM monogram logo */}
          <span
            aria-label="KM"
            className="font-pdf-serif text-[1.45rem] sm:text-[1.6rem] tracking-[0.04em] text-[#fdfedb] select-none whitespace-nowrap shrink-0 leading-none"
          >
            KM
          </span>

          {/* Zone 2: Concise single-line desktop nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 lg:gap-8"
          >
            {DESKTOP_LINKS.map((link) => (
              <a
                key={link.id}
                href={link.id === 'top' ? '#top' : `#${link.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleSelect(link.id);
                }}
                className="relative font-pdf-sans text-[13px] font-medium tracking-[0.02em] text-white/86 hover:text-[#fdfedb] no-underline whitespace-nowrap shrink-0 transition-colors after:content-[''] after:absolute after:left-0 after:right-0 after:-bottom-1 after:h-px after:bg-[#f9bb18] after:scale-x-0 hover:after:scale-x-100 after:origin-left after:transition-transform after:duration-200"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Zone 3: Balancing spacer so desktop nav stays centered */}
          <div className="hidden md:block w-10 shrink-0" aria-hidden="true" />

          {/* Mobile right spacer so top bar stays clean alongside floating burger */}
          <div className="md:hidden w-11 h-11 shrink-0" aria-hidden="true" />
        </div>
      </header>

      {/* Compact floating burger toggle: always ready on mobile, gracefully fades in on desktop once scrolled */}
      <button
        type="button"
        aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={menuOpen}
        aria-controls="site-nav-overlay"
        onClick={() => setMenuOpen((prev) => !prev)}
        className={`fixed top-3.5 right-4 sm:top-4 sm:right-6 z-[125] w-11 h-11 rounded-full flex items-center justify-center cursor-pointer transition-[opacity,transform,background-color,border-color,color,visibility] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          scrolled || menuOpen
            ? 'opacity-100 visible scale-100 bg-[#0d1211]/86 backdrop-blur-md border border-white/18 text-[#fdfedb] shadow-[0_10px_28px_rgba(0,0,0,0.42)] hover:border-[#ecc130] hover:text-[#ecc130]'
            : 'md:opacity-0 md:invisible md:scale-90 md:pointer-events-none opacity-100 visible scale-100 bg-transparent border border-white/25 text-[#fdfedb] hover:border-[#f9bb18]'
        }`}
      >
        <span className="relative w-[18px] h-[12px] block" aria-hidden="true">
          <span
            className={`absolute left-0 right-0 h-[1.6px] rounded-full bg-current transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              menuOpen ? 'top-[5px] rotate-45' : 'top-0'
            }`}
          />
          <span
            className={`absolute left-0 right-0 top-[5px] h-[1.6px] rounded-full bg-current transition-opacity duration-200 ${
              menuOpen ? 'opacity-0' : 'opacity-100'
            }`}
          />
          <span
            className={`absolute left-0 right-0 h-[1.6px] rounded-full bg-current transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              menuOpen ? 'top-[5px] -rotate-45' : 'top-[10px]'
            }`}
          />
        </span>
      </button>

      {/* Full-screen minimal editorial navigation overlay */}
      {menuOpen && (
        <div
          ref={dialogRef}
          id="site-nav-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation"
          className="fixed inset-0 z-[120] bg-[#0a0d0c]/96 backdrop-blur-md text-white flex flex-col justify-between px-7 sm:px-14 lg:px-20 pt-20 pb-8 sm:pb-12 animate-modal-fade overflow-y-auto"
        >
          <nav
            aria-label="Full navigation"
            className="flex flex-col items-start gap-1 sm:gap-2 my-auto [@media(max-height:520px)]:grid [@media(max-height:520px)]:grid-cols-2 [@media(max-height:520px)]:gap-x-10 [@media(max-height:520px)]:gap-y-1"
          >
            {MENU_LINKS.map((item, idx) => (
              <a
                key={item.id}
                href={item.id === 'top' ? '#top' : `#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleSelect(item.id);
                }}
                style={{ animationDelay: `${idx * 42}ms` }}
                className="nav-overlay-link group inline-flex items-baseline gap-4 font-pdf-serif text-[2.4rem] sm:text-[3.6rem] [@media(max-height:520px)]:text-[2rem] leading-[1.08] text-[#fdfedb]/90 hover:text-[#ecc130] no-underline transition-colors py-0.5"
              >
                <span className="font-['Courier_New',Courier,monospace] text-[11px] tracking-[0.12em] text-white/35 group-hover:text-[#ecc130] tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span>{item.label}</span>
              </a>
            ))}
          </nav>

          {/* Clean unboxed socials row */}
          <div className="pt-6 border-t border-white/10 flex flex-wrap items-center gap-x-5 gap-y-2">
            {PROFILE.socials.map((s) => (
              <a
                key={s.label}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="inline-flex items-center gap-1 font-pdf-sans text-[13px] text-white/70 hover:text-[#ecc130] no-underline transition-colors whitespace-nowrap"
              >
                <span>{s.label}</span>
                <ArrowUpRight className="w-3.5 h-3.5 opacity-70" strokeWidth={1.7} />
              </a>
            ))}
          </div>
        </div>
      )}
    </>
  );
};
