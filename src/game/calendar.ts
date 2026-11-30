// The dinner calendar: which stamps landed on which day, a month laid out in weeks, what the month
// added up to, and dinners cooked on this date in an earlier year. All in the phone's own time zone.
import { dishKey } from './book';
import type { Entry, Slot } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-11-29" for a date or ISO time, on this phone's clock. */
export function dayKey(d: Date | string): string {
  const x = typeof d === 'string' ? new Date(d) : d;
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}

/** Stamps grouped by the day they were cooked, each day newest first. */
export function byDay(entries: Entry[]): Map<string, Entry[]> {
  const m = new Map<string, Entry[]>();
  for (const e of entries) {
    const k = dayKey(e.cookedAt);
    const list = m.get(k);
    if (list) list.push(e);
    else m.set(k, [e]);
  }
  for (const list of m.values()) list.sort((x, y) => (x.cookedAt < y.cookedAt ? 1 : -1));
  return m;
}

export interface Cell {
  key: string;
  day: number;
  /** False for the days from the months either side that fill out the first and last week. */
  inMonth: boolean;
}

/** The month as weeks of seven days, Sunday first. `month` is 0 to 11. */
export function monthGrid(year: number, month: number): Cell[][] {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  const weeks: Cell[][] = [];
  const d = new Date(start);
  do {
    const week: Cell[] = [];
    for (let i = 0; i < 7; i++) {
      week.push({ key: dayKey(d), day: d.getDate(), inMonth: d.getMonth() === month });
      d.setDate(d.getDate() + 1);
    }
    weeks.push(week);
  } while (d.getMonth() === month);
  return weeks;
}

export interface MonthSummary {
  dinners: number;
  /** Cuisines cooked for the very first time this month. */
  newCuisines: string[];
  /** Average paws of the reviewed dinners, to one decimal. */
  paws: number | null;
  /** The best-reviewed dinner (the newest one on a tie). */
  top: Entry | null;
  cooked: Record<Slot, number>;
  /** Dishes made for the first time this month. */
  firsts: string[];
}

const inMonth = (e: Entry, year: number, month: number) => {
  const d = new Date(e.cookedAt);
  return d.getFullYear() === year && d.getMonth() === month;
};

/** What a month added up to. `all` is every stamp, so "first time" means first ever. */
export function monthSummary(all: Entry[], year: number, month: number): MonthSummary {
  const start = new Date(year, month, 1).getTime();
  const these = all.filter((e) => inMonth(e, year, month)).sort((x, y) => (x.cookedAt < y.cookedAt ? -1 : 1));
  const before = all.filter((e) => new Date(e.cookedAt).getTime() < start);
  const seenCuisine = new Set(before.map((e) => e.cuisine.trim().toLowerCase()));
  const seenDish = new Set(before.map((e) => dishKey(e.cuisine, e.recipe)));
  const newCuisines: string[] = [];
  const firsts: string[] = [];
  for (const e of these) {
    const c = e.cuisine.trim().toLowerCase();
    if (!seenCuisine.has(c)) {
      seenCuisine.add(c);
      newCuisines.push(e.cuisine.trim());
    }
    const k = dishKey(e.cuisine, e.recipe);
    if (!seenDish.has(k)) {
      seenDish.add(k);
      firsts.push(e.recipe.trim());
    }
  }
  const rated = these.filter((e) => e.rating);
  let top: Entry | null = null;
  for (const e of rated) if (!top || e.rating! >= top.rating!) top = e;
  return {
    dinners: these.length,
    newCuisines,
    paws: rated.length ? Math.round((rated.reduce((n, e) => n + e.rating!, 0) / rated.length) * 10) / 10 : null,
    top,
    cooked: { a: these.filter((e) => e.chef === 'a').length, b: these.filter((e) => e.chef === 'b').length },
    firsts,
  };
}

/** Planned dinners from today through the next `days` days, soonest first. */
export function plansAhead<P extends { day: string }>(plans: P[], today: Date, days: number): P[] {
  const from = dayKey(today);
  const to = dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() + days - 1));
  return plans.filter((p) => p.day >= from && p.day <= to).sort((x, y) => (x.day < y.day ? -1 : 1));
}

/** Dinners cooked on today's date in an earlier year, the most recent year first. */
export function onThisDay(entries: Entry[], today: Date): Entry[] {
  return entries
    .filter((e) => {
      const d = new Date(e.cookedAt);
      return d.getMonth() === today.getMonth() && d.getDate() === today.getDate() && d.getFullYear() < today.getFullYear();
    })
    .sort((x, y) => (x.cookedAt < y.cookedAt ? 1 : -1));
}
