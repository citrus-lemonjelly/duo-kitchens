// "Year in the kitchen": the numbers behind a year of weekend dinners, from the passport.
import { weekNo } from './rules';
import type { Entry, Slot } from './types';

export interface YearStats {
  year: number;
  dinners: number;
  cuisines: number;
  /** Cuisines stamped for the first time ever this year, in the order you tried them. */
  firsts: string[];
  /** The most-stamped cuisine, if one was cooked more than once. */
  favourite: { cuisine: string; times: number } | null;
  byChef: Record<Slot, number>;
  wild: number;
  lifelines: number;
  topTask: string | null;
  /** The most weekends in a row with a stamp. */
  streak: number;
  photos: number;
  /** The best-rated dinner (newest wins a tie). */
  best: Entry | null;
  avgRating: number | null;
  /** Dinners per month, January first. */
  months: number[];
}

/** Which year to celebrate: this one, or last year during the first half of January. */
export function recapYear(now: Date): number {
  return now.getMonth() === 0 && now.getDate() <= 15 ? now.getFullYear() - 1 : now.getFullYear();
}

/** True from 1 December to 15 January, when Home offers the recap. */
export function recapSeason(now: Date): boolean {
  return now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 15);
}

const yearOf = (iso: string) => new Date(iso).getFullYear();

export function yearInReview(entries: Entry[], year: number): YearStats {
  const all = [...entries].filter((e) => !Number.isNaN(new Date(e.cookedAt).getTime())).sort((x, y) => (x.cookedAt < y.cookedAt ? -1 : 1));
  const these = all.filter((e) => yearOf(e.cookedAt) === year);
  const before = new Set(all.filter((e) => yearOf(e.cookedAt) < year).map((e) => e.cuisine.trim().toLowerCase()));

  const counts = new Map<string, { cuisine: string; times: number }>();
  const firsts: string[] = [];
  for (const e of these) {
    const k = e.cuisine.trim().toLowerCase();
    const c = counts.get(k);
    if (c) c.times += 1;
    else counts.set(k, { cuisine: e.cuisine, times: 1 });
    if (!before.has(k) && !firsts.some((f) => f.toLowerCase() === k)) firsts.push(e.cuisine);
  }
  const top = [...counts.values()].sort((x, y) => y.times - x.times)[0];

  const tasks = new Map<string, number>();
  for (const e of these) if (e.lifeline) tasks.set(e.lifeline, (tasks.get(e.lifeline) ?? 0) + 1);
  const topTask = [...tasks.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;

  const weeks = [...new Set(these.map((e) => weekNo(new Date(e.cookedAt))))].sort((x, y) => x - y);
  let streak = 0;
  let run = 0;
  for (let i = 0; i < weeks.length; i++) {
    run = i > 0 && weeks[i]! === weeks[i - 1]! + 1 ? run + 1 : 1;
    streak = Math.max(streak, run);
  }

  const rated = these.filter((e) => e.rating);
  const best = rated.length ? [...rated].sort((x, y) => (y.rating! - x.rating!) || (x.cookedAt < y.cookedAt ? 1 : -1))[0]! : null;
  const months = Array.from({ length: 12 }, () => 0);
  for (const e of these) months[new Date(e.cookedAt).getMonth()]! += 1;

  return {
    year,
    dinners: these.length,
    cuisines: counts.size,
    firsts,
    favourite: top && top.times > 1 ? top : null,
    byChef: { a: these.filter((e) => e.chef === 'a').length, b: these.filter((e) => e.chef === 'b').length },
    wild: these.filter((e) => e.wild).length,
    lifelines: these.filter((e) => e.lifeline).length,
    topTask,
    streak,
    photos: these.filter((e) => e.photoPath).length,
    best,
    avgRating: rated.length ? Math.round((rated.reduce((n, e) => n + e.rating!, 0) / rated.length) * 10) / 10 : null,
    months,
  };
}
