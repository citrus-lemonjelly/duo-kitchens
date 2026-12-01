// Stickers for the passport, earned from the dinners you've stamped. Worked out from the passport
// each time, so both phones always agree and nothing extra is stored. Which ones you've already
// seen is remembered on each phone, so a new one gets a "New" tag once.
import type { Entry } from './types';

export type StickerMark = 'paw' | 'leaf' | 'heart' | 'star' | 'camera' | 'dice' | 'globe' | 'pot' | 'cal' | 'num';

export interface Sticker {
  id: string;
  name: string;
  /** How to earn it, shown while it's still to come. */
  hint: string;
  mark: StickerMark;
  /** For number stickers: what's printed in the middle. */
  num?: string;
  color: 'rose' | 'caramel' | 'plum' | 'sky' | 'latte';
  earned: (es: Entry[]) => boolean;
}

const cuisines = (es: Entry[]) => new Set(es.map((e) => e.cuisine.trim().toLowerCase())).size;
const monthOf = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}`;
};

/** Oldest first, for "in a row" stickers. */
const oldest = (es: Entry[]) => [...es].sort((x, y) => (x.cookedAt < y.cookedAt ? -1 : 1));

function longestRun(es: Entry[], ok: (e: Entry) => boolean): number {
  let best = 0;
  let run = 0;
  for (const e of oldest(es)) {
    run = ok(e) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export const STICKERS: Sticker[] = [
  { id: 'first', name: 'First stamp', hint: 'Stamp your first dinner', mark: 'paw', color: 'rose', earned: (es) => es.length >= 1 },
  { id: 'five-flags', name: 'Five flags', hint: 'Cook 5 different cuisines', mark: 'num', num: '5', color: 'sky', earned: (es) => cuisines(es) >= 5 },
  { id: 'globetrotters', name: 'Globetrotters', hint: 'Cook 10 different cuisines', mark: 'globe', color: 'sky', earned: (es) => cuisines(es) >= 10 },
  { id: 'five-paws', name: 'Five paws', hint: 'Get a 5-paw review', mark: 'star', color: 'caramel', earned: (es) => es.some((e) => e.rating === 5) },
  { id: 'wild', name: 'Wild thing', hint: 'Cook a wild card dinner', mark: 'dice', color: 'plum', earned: (es) => es.some((e) => e.wild) },
  { id: 'solo', name: 'Solo chef', hint: '3 dinners in a row without the lifeline', mark: 'pot', color: 'caramel', earned: (es) => longestRun(es, (e) => !e.lifeline) >= 3 },
  { id: 'photos', name: 'Food photographers', hint: 'Add photos to 5 dinners', mark: 'camera', color: 'latte', earned: (es) => es.filter((e) => e.photoPath).length >= 5 },
  { id: 'kind-words', name: 'Kind words', hint: 'Leave 5 reviews with a note', mark: 'heart', color: 'rose', earned: (es) => es.filter((e) => e.rating && e.note.trim()).length >= 5 },
  { id: 'tag-team', name: 'Tag team', hint: 'Both of you cook 3 dinners', mark: 'heart', color: 'plum', earned: (es) => es.filter((e) => e.chef === 'a').length >= 3 && es.filter((e) => e.chef === 'b').length >= 3 },
  { id: 'busy-month', name: 'Busy month', hint: 'Stamp 4 dinners in one month', mark: 'cal', color: 'latte', earned: (es) => {
    const n = new Map<string, number>();
    for (const e of es) n.set(monthOf(e.cookedAt), (n.get(monthOf(e.cookedAt)) ?? 0) + 1);
    return [...n.values()].some((v) => v >= 4);
  } },
  { id: 'ten', name: 'Ten dinners', hint: 'Stamp 10 dinners', mark: 'num', num: '10', color: 'rose', earned: (es) => es.length >= 10 },
  { id: 'regulars', name: 'Regulars', hint: 'Stamp 25 dinners', mark: 'num', num: '25', color: 'caramel', earned: (es) => es.length >= 25 },
  { id: 'fall', name: 'Sweater weather', hint: 'Cook a dinner in October or November', mark: 'leaf', color: 'caramel', earned: (es) => es.some((e) => [9, 10].includes(new Date(e.cookedAt).getMonth())) },
];

/** The ids of the stickers you've earned. */
export function earnedStickers(es: Entry[]): string[] {
  return STICKERS.filter((s) => s.earned(es)).map((s) => s.id);
}

/** What the cats wear this time of year: a scarf in the fall, a Santa hat in December. */
export type Outfit = 'scarf' | 'santa' | null;

export function seasonOutfit(d: Date): Outfit {
  const m = d.getMonth();
  if (m === 11) return 'santa';
  if (m === 9 || m === 10 || (m === 8 && d.getDate() >= 22)) return 'scarf';
  return null;
}
