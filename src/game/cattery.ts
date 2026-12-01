// The cattery: the cats' own room. Toys and furniture unlock as you cook (stamps, cuisines and
// passport stickers), so the room fills up as the passport does. Worked out from the passport
// each time, like stickers; what's put out and the wallpaper are chosen on each phone.
import { earnedStickers } from './stickers';
import type { Entry } from './types';

export type RoomItemId =
  | 'cushion' | 'yarn' | 'mouse' | 'post' | 'rug' | 'tower' | 'feather'
  | 'window-seat' | 'painting' | 'lights' | 'pumpkin' | 'fishbowl' | 'castle';

export interface RoomItem {
  id: RoomItemId;
  name: string;
  /** How to unlock it, shown while it's locked. */
  need: string;
  unlocked: (p: Progress) => boolean;
}

export type WallId = 'cream' | 'rose' | 'latte' | 'lavender';

export interface Wall {
  id: WallId;
  name: string;
  need: string;
  unlocked: (p: Progress) => boolean;
}

export interface Progress {
  stamps: number;
  cuisines: number;
  stickers: string[];
}

export function progressOf(es: Entry[]): Progress {
  return {
    stamps: es.length,
    cuisines: new Set(es.map((e) => e.cuisine.trim().toLowerCase())).size,
    stickers: earnedStickers(es),
  };
}

const has = (id: string) => (p: Progress) => p.stickers.includes(id);

export const ROOM_ITEMS: RoomItem[] = [
  { id: 'cushion', name: 'Pink cushion', need: 'Ready from the start', unlocked: () => true },
  { id: 'yarn', name: 'Ball of yarn', need: 'Ready from the start', unlocked: () => true },
  { id: 'mouse', name: 'Toy mouse', need: 'Stamp your first dinner', unlocked: (p) => p.stamps >= 1 },
  { id: 'post', name: 'Scratching post', need: 'Stamp 2 dinners', unlocked: (p) => p.stamps >= 2 },
  { id: 'rug', name: 'Round rug', need: 'Cook 3 different cuisines', unlocked: (p) => p.cuisines >= 3 },
  { id: 'tower', name: 'Cat tower', need: 'Stamp 4 dinners', unlocked: (p) => p.stamps >= 4 },
  { id: 'feather', name: 'Feather wand', need: 'Earn the Wild thing sticker', unlocked: has('wild') },
  { id: 'window-seat', name: 'Window seat', need: 'Earn the Five paws sticker', unlocked: has('five-paws') },
  { id: 'painting', name: 'Postmark painting', need: 'Earn the Food photographers sticker', unlocked: has('photos') },
  { id: 'lights', name: 'String lights', need: 'Earn the Busy month sticker', unlocked: has('busy-month') },
  { id: 'pumpkin', name: 'Little pumpkin', need: 'Earn the Sweater weather sticker', unlocked: has('fall') },
  { id: 'fishbowl', name: 'Fishbowl', need: 'Stamp 10 dinners', unlocked: (p) => p.stamps >= 10 },
  { id: 'castle', name: 'Cat castle', need: 'Stamp 25 dinners', unlocked: (p) => p.stamps >= 25 },
];

export const WALLS: Wall[] = [
  { id: 'cream', name: 'Cream', need: 'Ready from the start', unlocked: () => true },
  { id: 'rose', name: 'Rose stripes', need: 'Ready from the start', unlocked: () => true },
  { id: 'latte', name: 'Latte dots', need: 'Stamp 5 dinners', unlocked: (p) => p.stamps >= 5 },
  { id: 'lavender', name: 'Lavender lattice', need: 'Cook 10 different cuisines', unlocked: (p) => p.cuisines >= 10 },
];

/** The ids of the room items you've unlocked. */
export function unlockedItems(p: Progress): RoomItemId[] {
  return ROOM_ITEMS.filter((i) => i.unlocked(p)).map((i) => i.id);
}

/** The next thing to unlock, in list order, or null when the room is complete. */
export function nextUnlock(p: Progress): RoomItem | null {
  return ROOM_ITEMS.find((i) => !i.unlocked(p)) ?? null;
}

/** What's out in the room: everything unlocked that hasn't been put away. The castle replaces the tower. */
export function roomItems(p: Progress, away: string[]): Set<RoomItemId> {
  const out = new Set(unlockedItems(p).filter((id) => !away.includes(id)));
  if (out.has('castle')) out.delete('tower');
  return out;
}

export type Spot = 'tower' | 'window' | 'cushion' | 'rug' | 'floor-a' | 'floor-b';

/** Where each cat sits, best spots first: up high, by the window, on the cushion, then the floor. */
export function catSpots(items: Set<RoomItemId>, cats: number): Spot[] {
  const spots: Spot[] = [];
  if (items.has('tower') || items.has('castle')) spots.push('tower');
  if (items.has('window-seat')) spots.push('window');
  if (items.has('cushion')) spots.push('cushion');
  if (items.has('rug')) spots.push('rug');
  spots.push('floor-a', 'floor-b');
  return spots.slice(0, cats);
}
