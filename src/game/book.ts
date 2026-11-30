// The recipe book: every dish you've stamped, one page per dish however many times you've made it,
// with the recipe it was cooked from and what the picker thought of it.
import type { Entry, RecipeCard, Slot } from './types';

export interface BookNote {
  text: string;
  by: Slot;
  at: string;
}

export interface BookItem {
  key: string;
  recipe: string;
  cuisine: string;
  times: number;
  /** When it was last cooked (ISO). */
  last: string;
  /** Average paws across the reviewed dinners, to one decimal, or null when none were reviewed. */
  rating: number | null;
  /** The newest saved recipe for this dish, if any. */
  card: RecipeCard | null;
  link: string;
  notes: BookNote[];
  chefs: Slot[];
  /** Every dinner of this dish, newest first. */
  entries: Entry[];
}

export type PawFilter = 'all' | '3' | '4' | '5' | 'unrated';
export type BookSort = 'best' | 'newest' | 'az' | 'most';

export interface BookQuery {
  text: string;
  cuisine: string; // lower case, or '' for every cuisine
  paws: PawFilter;
  sort: BookSort;
}

export const ALL_RECIPES: BookQuery = { text: '', cuisine: '', paws: 'all', sort: 'newest' };

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** Groups the passport into one page per dish (same name and cuisine). */
export function buildBook(entries: Entry[]): BookItem[] {
  const byNewest = [...entries].sort((x, y) => (x.cookedAt < y.cookedAt ? 1 : x.cookedAt > y.cookedAt ? -1 : 0));
  const pages = new Map<string, BookItem>();
  for (const e of byNewest) {
    const key = `${norm(e.cuisine)}|${norm(e.recipe)}`;
    let p = pages.get(key);
    if (!p) {
      p = { key, recipe: e.recipe.trim(), cuisine: e.cuisine.trim(), times: 0, last: e.cookedAt, rating: null, card: null, link: '', notes: [], chefs: [], entries: [] };
      pages.set(key, p);
    }
    p.times += 1;
    p.entries.push(e);
    if (!p.card && e.card) p.card = e.card;
    if (!p.link && e.link.trim()) p.link = e.link.trim();
    if (e.note.trim()) p.notes.push({ text: e.note.trim(), by: e.picker, at: e.cookedAt });
    if (!p.chefs.includes(e.chef)) p.chefs.push(e.chef);
  }
  for (const p of pages.values()) {
    const rated = p.entries.filter((e) => e.rating);
    p.rating = rated.length ? Math.round((rated.reduce((n, e) => n + e.rating!, 0) / rated.length) * 10) / 10 : null;
  }
  return [...pages.values()];
}

/** The cuisines in the book, A to Z, with how many dishes each has. */
export function bookCuisines(items: BookItem[]): Array<{ key: string; label: string; count: number }> {
  const m = new Map<string, { key: string; label: string; count: number }>();
  for (const it of items) {
    const k = norm(it.cuisine);
    const c = m.get(k);
    if (c) c.count += 1;
    else m.set(k, { key: k, label: it.cuisine, count: 1 });
  }
  return [...m.values()].sort((x, y) => x.label.localeCompare(y.label));
}

function matchesPaws(it: BookItem, paws: PawFilter): boolean {
  if (paws === 'all') return true;
  if (paws === 'unrated') return it.rating == null;
  // Rounded the way the paws are drawn, so a 4.5 average shows (and filters) as 5 paws.
  return it.rating != null && Math.round(it.rating) >= Number(paws);
}

/** The pages that match the search and filters, in the chosen order. */
export function filterBook(items: BookItem[], q: BookQuery): BookItem[] {
  const words = norm(q.text).split(' ').filter(Boolean);
  const hit = (it: BookItem) => {
    if (!words.length) return true;
    const hay = norm([it.recipe, it.cuisine, ...(it.card?.ingredients ?? [])].join(' '));
    return words.every((w) => hay.includes(w));
  };
  const out = items.filter((it) => (!q.cuisine || norm(it.cuisine) === q.cuisine) && matchesPaws(it, q.paws) && hit(it));
  const newest = (x: BookItem, y: BookItem) => (x.last < y.last ? 1 : x.last > y.last ? -1 : 0);
  const sorts: Record<BookSort, (x: BookItem, y: BookItem) => number> = {
    newest,
    best: (x, y) => (y.rating ?? -1) - (x.rating ?? -1) || y.times - x.times || newest(x, y),
    most: (x, y) => y.times - x.times || newest(x, y),
    az: (x, y) => x.recipe.localeCompare(y.recipe) || x.cuisine.localeCompare(y.cuisine),
  };
  return out.sort(sorts[q.sort]);
}
