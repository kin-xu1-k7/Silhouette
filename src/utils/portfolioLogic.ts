export const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export function pickPinIndex(gx: number, gy: number, count: number): number {
  if (count <= 1) return 0;
  return mod(gx * 7 + gy * 13, count);
}

export function parseCaption(raw: string): { headline: string; tags: string[] } {
  const tags: string[] = [];
  const seen = new Set<string>();
  const cleaned = raw
    .replace(/#([\p{L}\p{N}_]+)/gu, (_, tag: string) => {
      const normalized = tag.toLowerCase();
      if (!seen.has(normalized)) {
        seen.add(normalized);
        tags.push(tag);
      }
      return '';
    })
    .replace(/\s+\.{2,}\s*$/, '')
    .replace(/\s+\.$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return {
    headline: cleaned || raw.trim(),
    tags: tags.slice(0, 6),
  };
}

export function formatReadableDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d || m < 1 || m > 12) return iso;
  return `${MONTH_NAMES[m - 1]} ${d}, ${y}`;
}

export interface ActivityDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export function computeStreaks(days: ReadonlyArray<{ count: number }>): {
  longest: number;
  activeDays: number;
} {
  let longest = 0;
  let run = 0;
  let activeDays = 0;
  for (const day of days) {
    if (day.count > 0) {
      activeDays += 1;
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 0;
    }
  }
  return { longest, activeDays };
}

export function buildLeetCodeMiniGrid(
  calendarJson: string,
  weeks = 16,
  referenceDate?: Date
): ActivityDay[][] {
  let parsed: Record<string, number> = {};
  try {
    const raw = JSON.parse(calendarJson || '{}');
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      parsed = raw as Record<string, number>;
    }
  } catch {
    parsed = {};
  }

  const dayCounts = new Map<string, number>();
  for (const [tsStr, count] of Object.entries(parsed)) {
    const ts = Number(tsStr);
    if (!Number.isFinite(ts)) continue;
    const key = new Date(ts * 1000).toISOString().slice(0, 10);
    dayCounts.set(key, (dayCounts.get(key) ?? 0) + Number(count || 0));
  }

  const today = referenceDate ? new Date(referenceDate.getTime()) : new Date();
  today.setUTCHours(0, 0, 0, 0);
  const end = new Date(today);
  end.setUTCDate(end.getUTCDate() + (6 - end.getUTCDay()));

  const totalDays = weeks * 7;
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (totalDays - 1));

  const grid: ActivityDay[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col: ActivityDay[] = [];
    for (let d = 0; d < 7; d++) {
      const cur = new Date(start);
      cur.setUTCDate(start.getUTCDate() + w * 7 + d);
      const iso = cur.toISOString().slice(0, 10);
      const count = dayCounts.get(iso) ?? 0;
      const level: 0 | 1 | 2 | 3 | 4 =
        count === 0 ? 0 : count === 1 ? 1 : count <= 2 ? 2 : count <= 4 ? 3 : 4;
      col.push({ date: iso, count, level });
    }
    grid.push(col);
  }
  return grid;
}
