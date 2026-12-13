// The recipe book: every dish you've stamped, one page per dish however many times you've made it,
// with the recipe it was cooked from and what the picker thought of it. Recipes saved to try some
// day sit on the same shelves, marked "Want to try" until they're cooked.
import { coursesOf, type Course, type CourseTags } from './courses';
import type { Entry, RecipeCard, SavedRecipe, Slot } from './types';

export interface BookNote {
  text: string;
  by: Slot;
  at: string;
}

export interface BookItem {
  key: string;
  recipe: string;
  cuisine: string;
  /** How many times it's been stamped. 0 for a recipe that's only been saved. */
  times: number;
  /** When it was last cooked, or saved if it hasn't been cooked yet (ISO). */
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
  /** The "Want to try" save for this dish, if there is one. */
  saved: SavedRecipe | null;
  /** Its courses (appetizer, entrée...). A stamped dinner nobody has tagged counts as an entrée. */
  courses: Course[];
}

export type PawFilter = 'all' | '3' | '4' | '5' | 'unrated';
export type BookSort = 'best' | 'newest' | 'az' | 'most';
export type Shelf = 'all' | 'cooked' | 'try';

export interface BookQuery {
  text: string;
  cuisine: string; // lower case, or '' for every cuisine
  paws: PawFilter;
  sort: BookSort;
  shelf: Shelf;
  course: Course | '';
}

export const ALL_RECIPES: BookQuery = { text: '', cuisine: '', paws: 'all', sort: 'newest', shelf: 'all', course: '' };

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
export const dishKey = (cuisine: string, recipe: string) => `${norm(cuisine)}|${norm(recipe)}`;

/** Groups the passport into one page per dish (same name and cuisine), plus a page per saved recipe. */
export function buildBook(entries: Entry[], saved: SavedRecipe[] = [], tags: CourseTags = {}): BookItem[] {
  const byNewest = [...entries].sort((x, y) => (x.cookedAt < y.cookedAt ? 1 : x.cookedAt > y.cookedAt ? -1 : 0));
  const pages = new Map<string, BookItem>();
  const page = (key: string, recipe: string, cuisine: string, at: string): BookItem => {
    let p = pages.get(key);
    if (!p) {
      p = { key, recipe: recipe.trim(), cuisine: cuisine.trim(), times: 0, last: at, rating: null, card: null, link: '', notes: [], chefs: [], entries: [], saved: null, courses: [] };
      pages.set(key, p);
    }
    return p;
  };
  for (const e of byNewest) {
    const p = page(dishKey(e.cuisine, e.recipe), e.recipe, e.cuisine, e.cookedAt);
    p.times += 1;
    p.entries.push(e);
    if (!p.card && e.card) p.card = e.card;
    if (!p.link && e.link.trim()) p.link = e.link.trim();
    if (e.note.trim()) p.notes.push({ text: e.note.trim(), by: e.picker, at: e.cookedAt });
    if (!p.chefs.includes(e.chef)) p.chefs.push(e.chef);
  }
  for (const s of saved) {
    const p = page(dishKey(s.cuisine, s.recipe), s.recipe, s.cuisine, s.savedAt);
    if (p.saved) continue; // the same dish saved twice: keep the newest
    p.saved = s;
    if (!p.card && s.card) p.card = s.card;
    if (!p.link && s.link.trim()) p.link = s.link.trim();
  }
  for (const p of pages.values()) {
    const rated = p.entries.filter((e) => e.rating);
    p.rating = rated.length ? Math.round((rated.reduce((n, e) => n + e.rating!, 0) / rated.length) * 10) / 10 : null;
    p.courses = coursesOf(tags, p.key, p.times > 0);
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
  if (paws === 'unrated') return it.times > 0 && it.rating == null;
  // Rounded the way the paws are drawn, so a 4.5 average shows (and filters) as 5 paws.
  return it.rating != null && Math.round(it.rating) >= Number(paws);
}

function matchesShelf(it: BookItem, shelf: Shelf): boolean {
  return shelf === 'all' || (shelf === 'cooked' ? it.times > 0 : it.times === 0);
}

/** The pages that match the search and filters, in the chosen order. */
export function filterBook(items: BookItem[], q: BookQuery): BookItem[] {
  const words = norm(q.text).split(' ').filter(Boolean);
  const hit = (it: BookItem) => {
    if (!words.length) return true;
    const hay = norm([it.recipe, it.cuisine, it.saved?.note ?? '', ...(it.card?.ingredients ?? [])].join(' '));
    return words.every((w) => hay.includes(w));
  };
  const out = items.filter((it) => matchesShelf(it, q.shelf) && (!q.course || it.courses.includes(q.course)) && (!q.cuisine || norm(it.cuisine) === q.cuisine) && (q.shelf === 'try' || matchesPaws(it, q.paws)) && hit(it));
  const newest = (x: BookItem, y: BookItem) => (x.last < y.last ? 1 : x.last > y.last ? -1 : 0);
  const sorts: Record<BookSort, (x: BookItem, y: BookItem) => number> = {
    newest,
    best: (x, y) => (y.rating ?? -1) - (x.rating ?? -1) || y.times - x.times || newest(x, y),
    most: (x, y) => y.times - x.times || newest(x, y),
    az: (x, y) => x.recipe.localeCompare(y.recipe) || x.cuisine.localeCompare(y.cuisine),
  };
  return out.sort(sorts[q.sort]);
}

/**
 * A link reduced to what names the page: no https or www, no tracking bits after "?", no trailing
 * slash. Instagram's /reel/ and /p/ (and TikTok's video pages) name a post by its id alone.
 */
export function linkKey(link: string): string {
  const s = link.trim().toLowerCase();
  if (!/^(?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}(?:\/|$)/.test(s)) return '';
  const ig = s.match(/instagram\.com\/(?:[\w.]+\/)?(?:p|reels?|tv)\/([\w-]+)/);
  if (ig) return `instagram:${ig[1]}`;
  const tt = s.match(/tiktok\.com\/.*?\/(?:video|photo)\/(\d+)/);
  if (tt) return `tiktok:${tt[1]}`;
  return s.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
}

/** The dish already in the book with this link, or failing that this name. Null when it's new. */
export function findTwin(book: BookItem[], link: string, recipe: string): BookItem | null {
  const k = linkKey(link);
  if (k) {
    const byLink = book.find((b) => linkKey(b.link) === k);
    if (byLink) return byLink;
  }
  const n = norm(recipe);
  if (n.length < 4) return null;
  return book.find((b) => norm(b.recipe) === n) ?? null;
}
