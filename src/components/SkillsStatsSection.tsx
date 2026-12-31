import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CODING_HANDLES, SKILL_GROUPS } from '../data/portfolioData';
import {
  MONTH_NAMES,
  buildLeetCodeMiniGrid,
  computeStreaks,
  formatReadableDate,
} from '../utils/portfolioLogic';
import { PinnedReposMarquee } from './PinnedReposMarquee';

interface GitHubDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

interface GitHubData {
  total: Record<string, number>;
  contributions: GitHubDay[];
}

interface LeetCodeCount {
  difficulty: string;
  count: number;
}

interface LeetCodeData {
  username: string;
  acSubmissionNum: LeetCodeCount[];
  allQuestionsCount: LeetCodeCount[];
  streak: number;
  totalActiveDays: number;
  submissionCalendar: string;
}

const GH_LEVEL_COLORS: Record<number, string> = {
  0: 'rgba(255,255,255,0.06)',
  1: '#014d43',
  2: '#0d7e6c',
  3: '#bf884f',
  4: '#f9bb18',
};


export const SkillsStatsSection = React.forwardRef<HTMLElement>((_, ref) => {
  const [ghData, setGhData] = useState<GitHubData | null>(null);
  const [ghError, setGhError] = useState(false);
  const [lcData, setLcData] = useState<LeetCodeData | null>(null);
  const [lcError, setLcError] = useState(false);
  const [hoveredTip, setHoveredTip] = useState<{ label: string; sub: string } | null>(null);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
  const [ghInView, setGhInView] = useState(false);
  const [ghWaveDone, setGhWaveDone] = useState(false);
  const [animatedGh, setAnimatedGh] = useState({ total: 0, activeDays: 0, longest: 0 });

  const ghCardRef = useRef<HTMLDivElement | null>(null);
  const ghGridWrapRef = useRef<HTMLDivElement | null>(null);
  const gridRectRef = useRef<DOMRect | null>(null);
  const tileRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const rippledKeysRef = useRef<string[]>([]);
  const waveRafRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadGitHub = async () => {
      try {
        let res = await fetch(`/api/github/${CODING_HANDLES.github}`);
        if (!res.ok) {
          // Graceful fallback to public contributions endpoint if hosted statically
          res = await fetch(
            `https://github-contributions-api.jogruber.de/v4/${CODING_HANDLES.github}?y=last`
          );
        }
        if (!res.ok) throw new Error('GitHub fetch failed');
        const json = (await res.json()) as GitHubData;
        if (!cancelled && Array.isArray(json.contributions)) {
          setGhData(json);
        }
      } catch {
        if (!cancelled) setGhError(true);
      }
    };

    const loadLeetCode = async () => {
      try {
        const res = await fetch(`/api/leetcode/${CODING_HANDLES.leetcode}`);
        if (!res.ok) throw new Error('LeetCode fetch failed');
        const json = (await res.json()) as LeetCodeData;
        if (!cancelled && Array.isArray(json.acSubmissionNum)) {
          setLcData(json);
        }
      } catch {
        if (!cancelled) setLcError(true);
      }
    };

    loadGitHub();
    loadLeetCode();

    return () => {
      cancelled = true;
    };
  }, []);

  // Build Sunday-to-Saturday weeks + clickable month filter descriptors
  const ghGrid = useMemo(() => {
    if (!ghData?.contributions?.length) {
      return {
        weeks: [] as GitHubDay[][],
        months: [] as Array<{ col: number; label: string; key: string; total: number; activeDays: number }>,
      };
    }
    const sorted = [...ghData.contributions].sort((a, b) => a.date.localeCompare(b.date));
    const monthTotals = new Map<string, { total: number; activeDays: number }>();
    for (const d of sorted) {
      const key = d.date.slice(0, 7);
      const prev = monthTotals.get(key) ?? { total: 0, activeDays: 0 };
      prev.total += d.count;
      if (d.count > 0) prev.activeDays += 1;
      monthTotals.set(key, prev);
    }

    const weeks: GitHubDay[][] = [];
    let currentWeek: GitHubDay[] = [];

    const firstDate = new Date(`${sorted[0].date}T00:00:00Z`);
    const leadPad = firstDate.getUTCDay();
    for (let p = 0; p < leadPad; p++) {
      currentWeek.push({ date: '', count: 0, level: 0 });
    }

    for (const day of sorted) {
      currentWeek.push(day);
      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];
      }
    }
    if (currentWeek.length > 0) {
      weeks.push(currentWeek);
    }

    const months: Array<{ col: number; label: string; key: string; total: number; activeDays: number }> = [];
    let lastMonthKey = '';
    weeks.forEach((week, colIdx) => {
      const validDay = week.find((d) => d.date !== '');
      if (!validDay) return;
      const key = validDay.date.slice(0, 7);
      if (key !== lastMonthKey) {
        const m = Number(validDay.date.slice(5, 7)) - 1;
        const stats = monthTotals.get(key) ?? { total: 0, activeDays: 0 };
        months.push({
          col: colIdx,
          label: MONTH_NAMES[m],
          key,
          total: stats.total,
          activeDays: stats.activeDays,
        });
        lastMonthKey = key;
      }
    });

    if (months.length >= 2 && months[1].col - months[0].col < 3) {
      months.shift();
    }

    return { weeks, months };
  }, [ghData]);

  const ghTotal = useMemo(() => {
    if (!ghData) return 0;
    if (typeof ghData.total?.lastYear === 'number') return ghData.total.lastYear;
    return ghData.contributions.reduce((acc, d) => acc + d.count, 0);
  }, [ghData]);

  const ghStreaks = useMemo(() => {
    if (!ghData?.contributions?.length) return { longest: 0, activeDays: 0 };
    return computeStreaks(ghData.contributions);
  }, [ghData]);

  const selectedMonthMeta = useMemo(
    () => (selectedMonthKey ? ghGrid.months.find((m) => m.key === selectedMonthKey) ?? null : null),
    [ghGrid.months, selectedMonthKey]
  );

  // Trigger wave entrance & counter roll-up once GitHub card scrolls into view
  useEffect(() => {
    const el = ghCardRef.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setGhInView(true);
          io.disconnect();
        }
      },
      { rootMargin: '120px 0px', threshold: 0.04 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Clear month spotlight on Escape
  useEffect(() => {
    if (!selectedMonthKey) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedMonthKey(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedMonthKey]);

  // Smooth exponential ease-out roll-up for GitHub stats & clear entrance fill-mode after sweep
  useEffect(() => {
    if (!ghData || !ghInView) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setAnimatedGh({
        total: ghTotal,
        activeDays: ghStreaks.activeDays,
        longest: ghStreaks.longest,
      });
      setGhWaveDone(true);
      return;
    }

    const waveTimer = window.setTimeout(() => {
      setGhWaveDone(true);
    }, 640);

    const duration = 760;
    const start = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3.2);
      setAnimatedGh({
        total: Math.round(ghTotal * eased),
        activeDays: Math.round(ghStreaks.activeDays * eased),
        longest: Math.round(ghStreaks.longest * eased),
      });
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(waveTimer);
    };
  }, [ghData, ghInView, ghTotal, ghStreaks.activeDays, ghStreaks.longest]);

  const clearWaveRipple = useCallback(() => {
    if (waveRafRef.current !== null) {
      cancelAnimationFrame(waveRafRef.current);
      waveRafRef.current = null;
    }
    for (const key of rippledKeysRef.current) {
      const node = tileRefs.current.get(key);
      if (node) {
        node.style.transform = '';
        node.style.boxShadow = '';
        node.style.zIndex = '';
        node.style.filter = '';
      }
    }
    rippledKeysRef.current = [];
  }, []);

  const handleGridPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType !== 'mouse') return;
      const gridEl = ghGridWrapRef.current;
      if (!gridEl) return;

      const clientX = e.clientX;
      const clientY = e.clientY;

      if (waveRafRef.current !== null) cancelAnimationFrame(waveRafRef.current);
      waveRafRef.current = requestAnimationFrame(() => {
        const rect = gridRectRef.current ?? gridEl.getBoundingClientRect();
        gridRectRef.current = rect;
        const step = 14; // 11px tile + 3px gap
        const cx = (clientX - rect.left - 5.5) / step;
        const cy = (clientY - rect.top - 5.5) / step;

        const radius = 3.6;
        const nextRippled: string[] = [];
        const prevSet = new Set(rippledKeysRef.current);

        const minC = Math.max(0, Math.floor(cx - radius));
        const maxC = Math.min(ghGrid.weeks.length - 1, Math.ceil(cx + radius));
        const minR = Math.max(0, Math.floor(cy - radius));
        const maxR = Math.min(6, Math.ceil(cy + radius));

        for (let c = minC; c <= maxC; c++) {
          for (let r = minR; r <= maxR; r++) {
            const dist = Math.hypot(c - cx, r - cy);
            if (dist > radius) continue;
            const key = `${c}:${r}`;
            const node = tileRefs.current.get(key);
            if (!node) continue;

            const falloff = Math.exp(-(dist * dist) / 3.4);
            const scale = 1 + falloff * 0.42;
            const lvl = Number(node.dataset.level || 0);
            const glowColor =
              lvl >= 4
                ? `rgba(249,187,24,${(0.42 * falloff).toFixed(2)})`
                : lvl === 3
                ? `rgba(191,136,79,${(0.42 * falloff).toFixed(2)})`
                : lvl >= 1
                ? `rgba(20,150,130,${(0.42 * falloff).toFixed(2)})`
                : `rgba(253,254,219,${(0.2 * falloff).toFixed(2)})`;

            node.style.transform = `scale(${scale.toFixed(3)})`;
            node.style.zIndex = String(Math.round(falloff * 10) + 1);
            node.style.boxShadow = `0 0 ${Math.round(10 * falloff)}px ${glowColor}`;
            node.style.filter = `brightness(${(1 + falloff * 0.35).toFixed(2)})`;
            nextRippled.push(key);
            prevSet.delete(key);
          }
        }

        // Reset tiles that left the ripple radius
        prevSet.forEach((key) => {
          const node = tileRefs.current.get(key);
          if (node) {
            node.style.transform = '';
            node.style.boxShadow = '';
            node.style.zIndex = '';
            node.style.filter = '';
          }
        });

        rippledKeysRef.current = nextRippled;
      });
    },
    [ghGrid.weeks.length]
  );

  useEffect(() => {
    return () => {
      if (waveRafRef.current !== null) cancelAnimationFrame(waveRafRef.current);
    };
  }, []);

  const lcStats = useMemo(() => {
    if (!lcData) return null;
    const ac = new Map(lcData.acSubmissionNum.map((c) => [c.difficulty, c.count]));
    const all = new Map(lcData.allQuestionsCount.map((c) => [c.difficulty, c.count]));
    return {
      solved: ac.get('All') ?? 0,
      totalAll: all.get('All') ?? 0,
      easy: ac.get('Easy') ?? 0,
      easyTotal: all.get('Easy') ?? 1,
      medium: ac.get('Medium') ?? 0,
      mediumTotal: all.get('Medium') ?? 1,
      hard: ac.get('Hard') ?? 0,
      hardTotal: all.get('Hard') ?? 1,
      streak: lcData.streak ?? 0,
      activeDays: lcData.totalActiveDays ?? 0,
      miniWeeks: buildLeetCodeMiniGrid(lcData.submissionCalendar, 16),
    };
  }, [lcData]);

  // SVG donut geometry for LeetCode solved breakdown
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringSegments = useMemo(() => {
    if (!lcStats || lcStats.solved === 0) {
      return { easyLen: 0, medLen: 0, hardLen: 0 };
    }
    const total = lcStats.solved;
    const easyLen = (lcStats.easy / total) * ringCircumference;
    const medLen = (lcStats.medium / total) * ringCircumference;
    const hardLen = (lcStats.hard / total) * ringCircumference;
    return { easyLen, medLen, hardLen };
  }, [lcStats, ringCircumference]);

  return (
    <section
      ref={ref}
      id="skills"
      className="relative w-full bg-[#14171a] text-white overflow-hidden py-12 sm:py-20 lg:py-28"
    >
      <div className="max-w-[1260px] mx-auto px-4 sm:px-10 lg:px-16">
        {/* Top Editorial Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 sm:pb-10 border-b border-white/12">
          <div>
            <h2 className="font-pdf-serif font-normal text-[2.85rem] sm:text-[4.25rem] lg:text-[4.9rem] leading-[0.96] tracking-[-0.015em] text-[#fdfedb] m-0">
              Skills &amp; Practice
            </h2>
          </div>
        </div>

        {/* Layout A: Full-Width GitHub Bento Card */}
        <div
          ref={ghCardRef}
          className="mt-8 sm:mt-10 rounded-2xl border border-white/12 bg-[#1a1e22] p-5 sm:p-7"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h3 className="font-pdf-display font-extrabold text-sm sm:text-base uppercase tracking-[0.06em] text-white m-0">
                GitHub Contributions
              </h3>
              <a
                href={CODING_HANDLES.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-['Courier_New',Courier,monospace] text-xs text-[#f9bb18] hover:text-[#fdfedb] no-underline transition-colors"
              >
                <span>@{CODING_HANDLES.github}</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-pdf-sans text-white/65">
              <span>
                <strong className="text-[#fdfedb] font-semibold tabular-nums">
                  {ghData ? animatedGh.total : '—'}
                </strong>{' '}
                contributions
              </span>
              <span>
                <strong className="text-[#fdfedb] font-semibold tabular-nums">
                  {ghData ? animatedGh.activeDays : '—'}
                </strong>{' '}
                active days
              </span>
              <span>
                <strong className="text-[#fdfedb] font-semibold tabular-nums">
                  {ghData ? `${animatedGh.longest}d` : '—'}
                </strong>{' '}
                best streak
              </span>
            </div>
          </div>

          {ghError ? (
            <div className="py-10 text-center border border-dashed border-white/12 rounded-xl">
              <p className="font-pdf-sans text-sm text-white/60 m-0">
                Couldn’t load live contributions right now.{' '}
                <a
                  href={CODING_HANDLES.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#f9bb18] underline underline-offset-4"
                >
                  View on GitHub
                </a>
              </p>
            </div>
          ) : !ghData ? (
            <div className="h-[132px] rounded-xl bg-white/[0.03] animate-pulse" />
          ) : (
            <div className="relative">
              <div className="overflow-x-auto pb-2 pt-1">
                <div className="inline-block min-w-full">
                  {/* Clickable Month Filter Row */}
                  <div
                    className="relative h-5 mb-1.5"
                    style={{ width: `${ghGrid.weeks.length * 14}px` }}
                  >
                    {ghGrid.months.map((m) => {
                      const isActive = selectedMonthKey === m.key;
                      return (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() =>
                            setSelectedMonthKey((prev) => (prev === m.key ? null : m.key))
                          }
                          aria-pressed={isActive}
                          className={`absolute top-0 py-0.5 px-1 -ml-1 min-h-[20px] border-0 bg-transparent cursor-pointer font-['Courier_New',Courier,monospace] text-[10px] whitespace-nowrap transition-colors ${
                            isActive
                              ? 'text-[#f9bb18] underline underline-offset-4'
                              : selectedMonthKey
                              ? 'text-white/28 hover:text-white/80'
                              : 'text-white/48 hover:text-[#fdfedb]'
                          }`}
                          style={{ left: `${m.col * 14}px` }}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Interactive Magnetic-Ripple Contribution Grid */}
                  <div
                    ref={ghGridWrapRef}
                    className="flex gap-[3px] py-1"
                    onPointerEnter={() => {
                      gridRectRef.current = ghGridWrapRef.current?.getBoundingClientRect() ?? null;
                    }}
                    onPointerMove={handleGridPointerMove}
                    onPointerLeave={() => {
                      gridRectRef.current = null;
                      setHoveredTip(null);
                      clearWaveRipple();
                    }}
                  >
                    {ghGrid.weeks.map((week, wIdx) => (
                      <div key={wIdx} className="flex flex-col gap-[3px]">
                        {week.map((day, dIdx) => {
                          if (day.date === '') {
                            return <span key={dIdx} className="w-[11px] h-[11px] block" />;
                          }

                          const monthKey = day.date.slice(0, 7);
                          const isDimmed = selectedMonthKey !== null && selectedMonthKey !== monthKey;
                          const cellKey = `${wIdx}:${dIdx}`;

                          return (
                            <button
                              key={day.date}
                              ref={(node) => {
                                if (node) {
                                  tileRefs.current.set(cellKey, node);
                                } else {
                                  tileRefs.current.delete(cellKey);
                                }
                              }}
                              data-level={day.level}
                              type="button"
                              aria-label={`${day.count} contributions on ${formatReadableDate(day.date)}`}
                              onMouseEnter={() =>
                                setHoveredTip({
                                  label: `${day.count} contribution${day.count === 1 ? '' : 's'}`,
                                  sub: formatReadableDate(day.date),
                                })
                              }
                              onFocus={() =>
                                setHoveredTip({
                                  label: `${day.count} contribution${day.count === 1 ? '' : 's'}`,
                                  sub: formatReadableDate(day.date),
                                })
                              }
                              onClick={() =>
                                setSelectedMonthKey((prev) =>
                                  prev === monthKey ? null : monthKey
                                )
                              }
                              className={`gh-wave-tile w-[11px] h-[11px] rounded-[2px] p-0 border-0 cursor-pointer ${
                                ghInView && !ghWaveDone ? 'gh-tile-wave-in' : ''
                              }`}
                              style={{
                                backgroundColor: GH_LEVEL_COLORS[day.level],
                                opacity: ghInView ? (isDimmed ? 0.2 : 1) : 0.25,
                                animationDelay:
                                  ghInView && !ghWaveDone
                                    ? `${Math.min(wIdx * 5, 260)}ms`
                                    : undefined,
                              }}
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Bottom legend + live hovered day / month spotlight readout */}
              <div className="mt-3 pt-3 border-t border-white/8 flex flex-wrap items-center justify-between gap-3 text-[11px]">
                <span className="font-['Courier_New',Courier,monospace] text-white/55 min-h-[16px]">
                  {hoveredTip ? (
                    <>
                      <span className="text-[#fdfedb]">{hoveredTip.label}</span>
                      {' · '}
                      {hoveredTip.sub}
                    </>
                  ) : selectedMonthMeta ? (
                    <>
                      <span className="text-[#f9bb18]">
                        {selectedMonthMeta.label} {selectedMonthMeta.key.slice(0, 4)}
                      </span>
                      {' · '}
                      <span className="text-[#fdfedb]">{selectedMonthMeta.total}</span> contribution
                      {selectedMonthMeta.total === 1 ? '' : 's'} across{' '}
                      <span className="text-[#fdfedb]">{selectedMonthMeta.activeDays}</span> active
                      day{selectedMonthMeta.activeDays === 1 ? '' : 's'}
                    </>
                  ) : (
                    'Hover tiles to ripple · Click a month to spotlight'
                  )}
                </span>

                <div className="flex items-center gap-1.5 font-['Courier_New',Courier,monospace] text-white/60">
                  <span>Less</span>
                  {[0, 1, 2, 3, 4].map((lvl) => (
                    <span
                      key={lvl}
                      className="w-[10px] h-[10px] rounded-[2px] inline-block"
                      style={{ backgroundColor: GH_LEVEL_COLORS[lvl] }}
                    />
                  ))}
                  <span>More</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sliding Pinned Repositories Template Banner */}
        <PinnedReposMarquee />

        {/* Bottom 2-Column Split: LeetCode Card + Core Skills Index */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* LEFT: LeetCode Progress Card */}
          <div className="lg:col-span-5 rounded-2xl border border-white/12 bg-[#1a1e22] p-5 sm:p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-3 mb-6">
                <h3 className="font-pdf-display font-extrabold text-sm sm:text-base uppercase tracking-[0.06em] text-white m-0">
                  LeetCode
                </h3>
                <a
                  href={CODING_HANDLES.leetcodeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-['Courier_New',Courier,monospace] text-xs text-[#f9bb18] hover:text-[#fdfedb] no-underline transition-colors"
                >
                  <span>@{CODING_HANDLES.leetcode}</span>
                </a>
              </div>

              {lcError ? (
                <div className="py-12 text-center border border-dashed border-white/12 rounded-xl">
                  <p className="font-pdf-sans text-sm text-white/60 m-0">
                    Couldn’t load LeetCode stats right now.{' '}
                    <a
                      href={CODING_HANDLES.leetcodeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#f9bb18] underline underline-offset-4"
                    >
                      View profile
                    </a>
                  </p>
                </div>
              ) : !lcStats ? (
                <div className="space-y-4">
                  <div className="h-28 rounded-xl bg-white/[0.03] animate-pulse" />
                  <div className="h-16 rounded-xl bg-white/[0.03] animate-pulse" />
                </div>
              ) : (
                <>
                  {/* Donut ring + Easy / Medium / Hard bars */}
                  <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-6">
                    <div className="relative w-[124px] h-[124px] shrink-0">
                      <svg
                        viewBox="0 0 112 112"
                        className="w-full h-full -rotate-90 block"
                        aria-hidden="true"
                      >
                        <circle
                          cx="56"
                          cy="56"
                          r={ringRadius}
                          fill="none"
                          stroke="rgba(255,255,255,0.08)"
                          strokeWidth="8"
                        />
                        {/* Easy arc */}
                        <circle
                          cx="56"
                          cy="56"
                          r={ringRadius}
                          fill="none"
                          stroke="#149682"
                          strokeWidth="8"
                          strokeDasharray={`${ringSegments.easyLen} ${ringCircumference}`}
                          strokeDashoffset={0}
                        />
                        {/* Medium arc */}
                        <circle
                          cx="56"
                          cy="56"
                          r={ringRadius}
                          fill="none"
                          stroke="#bf884f"
                          strokeWidth="8"
                          strokeDasharray={`${ringSegments.medLen} ${ringCircumference}`}
                          strokeDashoffset={-ringSegments.easyLen}
                        />
                        {/* Hard arc */}
                        <circle
                          cx="56"
                          cy="56"
                          r={ringRadius}
                          fill="none"
                          stroke="#f9bb18"
                          strokeWidth="8"
                          strokeDasharray={`${ringSegments.hardLen} ${ringCircumference}`}
                          strokeDashoffset={-(ringSegments.easyLen + ringSegments.medLen)}
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="font-pdf-serif text-[2.25rem] leading-none text-[#fdfedb] tabular-nums">
                          {lcStats.solved}
                        </span>
                        <span className="font-['Courier_New',Courier,monospace] text-[10px] uppercase tracking-[0.08em] text-white/60 mt-1">
                          Solved
                        </span>
                      </div>
                    </div>

                    <div className="w-full flex-1 space-y-3.5">
                      {[
                        {
                          label: 'Easy',
                          count: lcStats.easy,
                          total: lcStats.easyTotal,
                          color: '#149682',
                        },
                        {
                          label: 'Medium',
                          count: lcStats.medium,
                          total: lcStats.mediumTotal,
                          color: '#bf884f',
                        },
                        {
                          label: 'Hard',
                          count: lcStats.hard,
                          total: lcStats.hardTotal,
                          color: '#f9bb18',
                        },
                      ].map((row) => (
                        <div key={row.label}>
                          <div className="flex items-baseline justify-between text-xs mb-1">
                            <span className="font-pdf-sans font-medium text-white/80">
                              {row.label}
                            </span>
                            <span className="font-['Courier_New',Courier,monospace] text-white/55 tabular-nums">
                              <strong className="text-white">{row.count}</strong> / {row.total}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-white/8 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-[width] duration-700"
                              style={{
                                width:
                                  row.count === 0
                                    ? '0%'
                                    : `${Math.max(2, (row.count / row.total) * 100)}%`,
                                backgroundColor: row.color,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Mini 16-week real submission streak heatmap */}
                  <div className="mt-7 pt-5 border-t border-white/10">
                    <div className="flex items-center justify-between gap-2 text-xs mb-3">
                      <span className="font-['Courier_New',Courier,monospace] uppercase tracking-[0.06em] text-white/50 text-[10px]">
                        Recent Submissions
                      </span>
                      <span className="font-pdf-sans text-white/60 text-[11px] tabular-nums">
                        <strong className="text-[#fdfedb]">{lcStats.streak}d</strong> streak ·{' '}
                        <strong className="text-[#fdfedb]">{lcStats.activeDays}</strong> active days
                      </span>
                    </div>

                    <div className="overflow-x-auto pb-1">
                      <div className="flex gap-[4px]">
                        {lcStats.miniWeeks.map((week, wIdx) => (
                          <div key={wIdx} className="flex flex-col gap-[4px]">
                            {week.map((day) => (
                              <span
                                key={day.date}
                                title={`${day.count} submissions · ${formatReadableDate(day.date)}`}
                                className="w-[10px] h-[10px] rounded-[2px] block"
                                style={{ backgroundColor: GH_LEVEL_COLORS[day.level] }}
                              />
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* RIGHT: Core Skills Index Card */}
          <div className="lg:col-span-7 rounded-2xl border border-white/12 bg-[#1a1e22] p-5 sm:p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-3 mb-5">
                <h3 className="font-pdf-display font-extrabold text-sm sm:text-base uppercase tracking-[0.06em] text-white m-0">
                  Core Skills
                </h3>
              </div>

              <div className="divide-y divide-white/10">
                {SKILL_GROUPS.map((group) => (
                  <div
                    key={group.label}
                    className="py-3.5 first:pt-1 last:pb-0 grid grid-cols-1 sm:grid-cols-12 gap-2.5 sm:gap-4 items-start"
                  >
                    <h4 className="sm:col-span-4 font-['Courier_New',Courier,monospace] text-[11px] uppercase tracking-[0.07em] m-0 sm:pt-1 text-[#bf884f]">
                      {group.label}
                    </h4>

                    <div className="sm:col-span-8 flex flex-wrap gap-1.5">
                      {group.items.map((skill) => (
                        <span
                          key={skill}
                          className="inline-flex items-center rounded-full px-3 py-1 font-pdf-sans text-xs transition-colors bg-white/[0.04] text-white/88 border border-white/12 hover:border-[#fdfedb]/45 hover:text-[#fdfedb]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});

SkillsStatsSection.displayName = 'SkillsStatsSection';
