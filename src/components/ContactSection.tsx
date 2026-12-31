import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Check } from 'lucide-react';
import { PDF_ASSETS, PROFILE } from '../data/portfolioData';

interface FormErrors {
  name?: string;
  email?: string;
}

export const ContactSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [entered, setEntered] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setEntered(true);
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setEntered(true);
          io.disconnect();
        }
      },
      { rootMargin: '80px 0px', threshold: 0.08 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: FormErrors = {};
    if (!name.trim()) {
      nextErrors.name = 'Please enter your name.';
    }
    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setSubmitted(true);
  };

  const mailtoDraft = useMemo(() => {
    const subject = encodeURIComponent(
      `Portfolio Inquiry from ${name.trim() || 'a visitor'}`
    );
    const body = encodeURIComponent(
      `Name: ${name.trim()}\nEmail: ${email.trim()}\n\n${message.trim()}`
    );
    return `mailto:${PROFILE.email}?subject=${subject}&body=${body}`;
  }, [name, email, message]);

  return (
    <section
      ref={sectionRef}
      id="contact"
      data-entered={entered ? 'true' : 'false'}
      className="contact-section relative w-full overflow-hidden bg-[#161310] [contain:layout_style]"
    >
      {/* Ambient sunlit cafe workspace photo with gentle settle-on-enter */}
      <img
        src={PDF_ASSETS.contactBg}
        alt="Sunlit cafe table with laptop, coffee cup, and open notebook"
        width={1920}
        height={1281}
        loading="lazy"
        decoding="async"
        draggable={false}
        className="contact-bg-img absolute inset-0 w-full h-full object-cover object-center block pointer-events-none select-none"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
        style={{
          background:
            'linear-gradient(95deg, rgba(10,8,6,0.68) 0%, rgba(10,8,6,0.46) 52%, rgba(10,8,6,0.38) 100%)',
        }}
      />

      {/* Exact wide editorial proportion matching screenshot across mobile, tablet, portrait, landscape & desktop */}
      <div className="contact-inner relative z-10 w-full max-w-[1440px] mx-auto px-6 sm:px-12 lg:px-20 xl:px-24 py-14 sm:py-16 lg:py-20 min-h-[min(92svh,760px)] grid grid-cols-1 md:grid-cols-12 gap-9 md:gap-8 lg:gap-12 items-center">
        {/* Left cream serif heading matching screenshot */}
        <div className="contact-copy-col md:col-span-6 lg:col-span-6 flex flex-col justify-center">
          <h2 className="contact-heading font-pdf-serif font-normal text-[clamp(3rem,8.4vw,6.2rem)] md:text-[clamp(3.3rem,6.3vw,5.75rem)] leading-[0.94] tracking-[-0.015em] text-[#f9ffd7] m-0">
            {PROFILE.contactHeadingLines.map((line, i) => (
              <span key={line} className="block overflow-hidden pb-[0.06em] -mb-[0.06em]">
                <span
                  className="contact-heading-line block"
                  style={{ transitionDelay: `${90 + i * 85}ms` }}
                >
                  {line}
                </span>
              </span>
            ))}
          </h2>
          <p className="contact-subtitle mt-6 sm:mt-7 font-pdf-sans text-[15.5px] sm:text-[18.5px] lg:text-[21px] font-medium leading-[1.35] text-[#f9ffd7]/95 max-w-[30ch] m-0">
            {PROFILE.contactSubtitle}
          </p>
        </div>

        {/* Right #f9ffd7 cream form card matching screenshot */}
        <div className="contact-card-col md:col-span-6 lg:col-span-6 md:flex md:justify-end">
          <div className="contact-card w-full md:max-w-[500px] lg:max-w-[540px] bg-[#f9ffd7] text-[#141414] rounded-[20px] p-6 sm:p-8 lg:p-9 shadow-[0_28px_64px_rgba(0,0,0,0.44)]">
            {submitted ? (
              <div className="py-6 sm:py-8 space-y-5">
                <div className="inline-flex items-center gap-2 font-pdf-sans text-sm font-semibold text-[#015c50]">
                  <Check className="w-4 h-4" strokeWidth={2.2} />
                  <span>Ready to send</span>
                </div>
                <h3 className="font-pdf-serif text-4xl font-normal text-[#141414] m-0">
                  Thanks, {name.trim()}.
                </h3>
                <p className="font-pdf-sans text-sm leading-relaxed text-[#2a2a2a] m-0">
                  Click below to open your email app with your message pre-filled for{' '}
                  <span className="font-semibold">{PROFILE.email}</span>.
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <a
                    href={mailtoDraft}
                    className="inline-flex items-center gap-2 rounded-full bg-[#be8449] hover:bg-[#a9723b] text-[#111111] font-pdf-sans font-medium text-sm px-7 py-2.5 transition-colors no-underline"
                  >
                    <span>Open Email Draft</span>
                    <ArrowUpRight className="w-4 h-4" strokeWidth={1.8} />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setName('');
                      setEmail('');
                      setMessage('');
                      setErrors({});
                    }}
                    className="font-pdf-sans text-sm text-[#222222] underline underline-offset-4 bg-transparent border-0 p-1 cursor-pointer"
                  >
                    Send another
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="contact-form space-y-4 sm:space-y-5">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block font-pdf-sans text-[12.5px] sm:text-[13px] font-medium text-[#1b1b1b] mb-1.5"
                  >
                    Name*
                  </label>
                  <input
                    id="contact-name"
                    name="name"
                    type="text"
                    required
                    maxLength={120}
                    autoComplete="name"
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? 'contact-name-error' : undefined}
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
                    }}
                    className="w-full h-11 px-3.5 rounded-[7px] bg-white/35 border border-[#2d2d2d]/55 text-[#111111] font-pdf-sans text-sm transition-colors focus:border-[#015c50] focus:bg-white/60 focus:outline-none"
                  />
                  {errors.name && (
                    <p id="contact-name-error" role="alert" className="mt-1 font-pdf-sans text-xs text-[#9b2c2c] m-0">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="contact-email"
                    className="block font-pdf-sans text-[12.5px] sm:text-[13px] font-medium text-[#1b1b1b] mb-1.5"
                  >
                    Email*
                  </label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    required
                    maxLength={180}
                    autoComplete="email"
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'contact-email-error' : undefined}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
                    }}
                    className="w-full h-11 px-3.5 rounded-[7px] bg-white/35 border border-[#2d2d2d]/55 text-[#111111] font-pdf-sans text-sm transition-colors focus:border-[#015c50] focus:bg-white/60 focus:outline-none"
                  />
                  {errors.email && (
                    <p id="contact-email-error" role="alert" className="mt-1 font-pdf-sans text-xs text-[#9b2c2c] m-0">
                      {errors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="block font-pdf-sans text-[12.5px] sm:text-[13px] font-medium text-[#1b1b1b] mb-1.5"
                  >
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    name="message"
                    rows={4}
                    maxLength={2000}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="contact-textarea w-full p-3.5 rounded-[7px] bg-white/35 border border-[#2d2d2d]/55 text-[#111111] font-pdf-sans text-sm resize-y transition-colors focus:border-[#015c50] focus:bg-white/60 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full h-11 sm:h-12 mt-2 rounded-full bg-[#be8449] hover:bg-[#a9723b] active:scale-[0.99] text-[#111111] font-pdf-sans font-medium text-[14.5px] border-0 cursor-pointer transition-[background-color,transform] duration-200"
                >
                  Send
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
