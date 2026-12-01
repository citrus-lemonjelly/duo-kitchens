// The cattery: the cats' own room. Toys and furniture unlock as you cook (stamps, cuisines and
// passport stickers), so the room fills up as the passport does. Worked out from the passport
// each time, like stickers. The look of the room and who sits where are kept in the kitchen,
// so both phones see the same room; what's new is tracked on each phone.
import { earnedStickers } from './stickers';
import type { Entry } from './types';

export type RoomItemId =
  | 'cushion' | 'yarn' | 'mouse' | 'post' | 'box' | 'rug' | 'tower' | 'feather' | 'lamp'
  | 'window-seat' | 'bed' | 'painting' | 'shelves' | 'lights' | 'pumpkin' | 'fishbowl' | 'castle';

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
  { id: 'box', name: 'Cardboard box', need: 'Stamp 3 dinners', unlocked: (p) => p.stamps >= 3 },
  { id: 'rug', name: 'Round rug', need: 'Cook 3 different cuisines', unlocked: (p) => p.cuisines >= 3 },
  { id: 'tower', name: 'Cat tower', need: 'Stamp 4 dinners', unlocked: (p) => p.stamps >= 4 },
  { id: 'feather', name: 'Feather wand', need: 'Earn the Wild thing sticker', unlocked: has('wild') },
  { id: 'lamp', name: 'Floor lamp', need: 'Earn the Solo chef sticker', unlocked: has('solo') },
  { id: 'window-seat', name: 'Window seat', need: 'Earn the Five paws sticker', unlocked: has('five-paws') },
  { id: 'bed', name: 'Cat bed', need: 'Earn the Kind words sticker', unlocked: has('kind-words') },
  { id: 'painting', name: 'Postmark painting', need: 'Earn the Food photographers sticker', unlocked: has('photos') },
  { id: 'shelves', name: 'Wall shelf', need: 'Earn the Tag team sticker', unlocked: has('tag-team') },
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

/** What's out in the room: everything unlocked that hasn't been put away. The castle replaces the tower, the bed the cushion. */
export function roomItems(p: Progress, away: string[]): Set<RoomItemId> {
  const out = new Set(unlockedItems(p).filter((id) => !away.includes(id)));
  if (out.has('castle')) out.delete('tower');
  if (out.has('bed')) out.delete('cushion');
  return out;
}

export type Spot = 'tower' | 'shelf' | 'window' | 'cushion' | 'box' | 'rug' | 'floor-a' | 'floor-b';

export const SPOT_LABEL: Record<Spot, string> = {
  tower: 'Top of the tower', shelf: 'The wall shelf', window: 'The window seat', cushion: 'The cushion or bed',
  box: 'In the box', rug: 'On the rug', 'floor-a': 'By the door', 'floor-b': 'On the floor',
};

/** The spots there are, given what's out, best first: up high, by the window, cosy, then the floor. */
export function openSpots(items: Set<RoomItemId>): Spot[] {
  const spots: Spot[] = [];
  if (items.has('tower') || items.has('castle')) spots.push('tower');
  if (items.has('shelves')) spots.push('shelf');
  if (items.has('window-seat')) spots.push('window');
  if (items.has('cushion') || items.has('bed')) spots.push('cushion');
  if (items.has('box')) spots.push('box');
  if (items.has('rug')) spots.push('rug');
  spots.push('floor-a', 'floor-b');
  return spots;
}

/**
 * Where each cat sits. A cat with a favourite spot gets it if it's out and nobody has it yet;
 * the rest take the best spots left.
 */
export function catSpots(items: Set<RoomItemId>, cats: number, seats: Array<string | undefined> = []): Spot[] {
  const open = openSpots(items);
  const out: Array<Spot | null> = Array.from({ length: cats }, () => null);
  const taken = new Set<Spot>();
  seats.slice(0, cats).forEach((s, i) => {
    if (s && open.includes(s as Spot) && !taken.has(s as Spot)) {
      out[i] = s as Spot;
      taken.add(s as Spot);
    }
  });
  const left = open.filter((s) => !taken.has(s));
  return out.map((s) => s ?? left.shift() ?? 'floor-b');
}

/** Choices for the room that are always there: floors, colours for the rug and cushion, and the view. */
export const FLOORS = [
  { id: 'wood', name: 'Honey wood' },
  { id: 'tiles', name: 'Rose tiles' },
  { id: 'latte', name: 'Latte boards' },
] as const;
export type FloorId = (typeof FLOORS)[number]['id'];

export const SOFT = {
  pink: { name: 'Pink', main: '#F2CBD4', deep: '#D88FA2' },
  lavender: { name: 'Lavender', main: '#E2D6F0', deep: '#B9A2D8' },
  peach: { name: 'Peach', main: '#F8D9C4', deep: '#E0A57C' },
  latte: { name: 'Latte', main: '#EBD9C6', deep: '#C9A88A' },
  sky: { name: 'Sky', main: '#D7E6F3', deep: '#9CC0E2' },
} as const;
export type SoftId = keyof typeof SOFT;
export const SOFT_IDS = Object.keys(SOFT) as SoftId[];

export const VIEWS = [
  { id: 'season', name: 'This season' },
  { id: 'blossoms', name: 'Blossoms' },
  { id: 'sunny', name: 'Sunny day' },
  { id: 'night', name: 'Starry night' },
  { id: 'snow', name: 'Snow' },
] as const;
export type ViewId = (typeof VIEWS)[number]['id'];

/** The room as the kitchen keeps it, shared by both phones. */
export interface SharedRoom {
  wall: WallId;
  floor: FloorId;
  rug: SoftId;
  cushion: SoftId;
  view: ViewId;
  /** A favourite spot for each cat, by cat id. */
  seats: Record<string, string>;
  /** Things put away. */
  away: string[];
}

export const DEFAULT_ROOM: SharedRoom = { wall: 'rose', floor: 'wood', rug: 'pink', cushion: 'pink', view: 'season', seats: {}, away: [] };

const oneOf = <T extends string>(v: unknown, ok: readonly T[], d: T): T => (ok.includes(v as T) ? (v as T) : d);

/** Reads a stored room defensively. Nothing stored yet gives undefined, so older kitchens stay as they were. */
export function cleanRoom(raw: unknown): SharedRoom | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const seats = r.seats && typeof r.seats === 'object' ? (r.seats as Record<string, unknown>) : {};
  return {
    wall: oneOf(r.wall, WALLS.map((w) => w.id), DEFAULT_ROOM.wall),
    floor: oneOf(r.floor, FLOORS.map((f) => f.id), DEFAULT_ROOM.floor),
    rug: oneOf(r.rug, SOFT_IDS, DEFAULT_ROOM.rug),
    cushion: oneOf(r.cushion, SOFT_IDS, DEFAULT_ROOM.cushion),
    view: oneOf(r.view, VIEWS.map((v) => v.id), DEFAULT_ROOM.view),
    seats: Object.fromEntries(
      Object.entries(seats).filter(([k, v]) => typeof v === 'string' && v.length <= 20 && k.length <= 40).slice(0, 6),
    ) as Record<string, string>,
    away: Array.isArray(r.away) ? r.away.filter((x): x is string => typeof x === 'string' && x.length <= 40).slice(0, 40) : [],
  };
}
