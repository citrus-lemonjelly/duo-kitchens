// Settings that belong to this phone, not the shared kitchen: theme, accent colour, animations,
// which release notes you've seen, the last cats you saw (shown before you sign in), and keeping the screen on.
import { useSyncExternalStore } from 'react';
import { normalizeCats } from './game/cats';
import type { HouseCat } from './game/types';
import type { Units } from './game/units';
import { FLOORS, SOFT_IDS, VIEWS, WALLS, type FloorId, type SoftId, type ViewId, type WallId } from './game/cattery';

/** "evening" is light by day and dark from about sunset to sunrise, whatever the phone is set to. */
export type Theme = 'system' | 'light' | 'dark' | 'evening';
export type Accent = 'rose' | 'plum' | 'terracotta' | 'lavender' | 'sky';
export type Motion = 'full' | 'reduced';

export interface Prefs {
  theme: Theme;
  accent: Accent;
  motion: Motion;
  seenVersion: string | null;
  lastCats: HouseCat[] | null;
  /** Keep the screen on during cook night and while a timer runs. */
  awake: boolean;
  /** Recipes as written, or in cups and °F, or in grams and °C. */
  units: Units;
  /** The cook-night tip pointing at the lightbulb has been seen on this phone. */
  awakeTip: boolean;
  /** The cats dress for the season: a scarf in the fall, a Santa hat in December. */
  outfits: boolean;
  /** Passport stickers this phone has already shown as new. */
  stickersSeen: string[];
  /** Stamps whose review the head chef has already reacted to on this phone. */
  reacted: string[];
  /** When this phone last left Home, for "since you last looked". */
  homeSeenAt: string | null;
  /** The cattery on this phone: the wallpaper, toys put away, and unlocks already seen. */
  room: {
    wall: WallId;
    floor: FloorId;
    rug: SoftId;
    cushion: SoftId;
    view: ViewId;
    /** A favourite spot for each cat, by cat id. */
    seats: Record<string, string>;
    away: string[];
    seen: string[];
  };
}

interface Tone {
  accent: string;
  seal: string;
}

export const ACCENTS: Record<Accent, { label: string; light: Tone; dark: Tone }> = {
  rose: { label: 'Rose', light: { accent: '#B24C66', seal: '#B24C66' }, dark: { accent: '#F08AA4', seal: '#C85A76' } },
  plum: { label: 'Plum', light: { accent: '#8E3B7A', seal: '#8E3B7A' }, dark: { accent: '#E08CCB', seal: '#A8508F' } },
  terracotta: { label: 'Terracotta', light: { accent: '#B0502F', seal: '#B0502F' }, dark: { accent: '#F0A07E', seal: '#C4664A' } },
  lavender: { label: 'Lavender', light: { accent: '#7457A8', seal: '#7457A8' }, dark: { accent: '#B9A2F0', seal: '#8A6CC0' } },
  sky: { label: 'Sky', light: { accent: '#2F6E9E', seal: '#2F6E9E' }, dark: { accent: '#8CC4F0', seal: '#4A86B5' } },
};

const KEY = 'duo-kitchens-prefs';
const DEFAULTS: Prefs = { theme: 'system', accent: 'rose', motion: 'full', seenVersion: null, lastCats: null, awake: true, units: 'asis', awakeTip: false, outfits: true, stickersSeen: [], reacted: [], homeSeenAt: null, room: { wall: 'rose', floor: 'wood', rug: 'pink', cushion: 'pink', view: 'season', seats: {}, away: [], seen: [] } };
const strings = (v: unknown, n: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, n) : []);
const pick = <T extends string>(v: unknown, ok: readonly T[], d: T): T => (ok.includes(v as T) ? (v as T) : d);

function load(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Prefs> | null;
    if (!raw || typeof raw !== 'object') return DEFAULTS;
    return {
      theme: pick(raw.theme, ['system', 'light', 'dark', 'evening'] as const, 'system'),
      accent: pick(raw.accent, Object.keys(ACCENTS) as Accent[], 'rose'),
      motion: pick(raw.motion, ['full', 'reduced'] as const, 'full'),
      seenVersion: typeof raw.seenVersion === 'string' ? raw.seenVersion : null,
      lastCats: Array.isArray(raw.lastCats) ? normalizeCats(raw.lastCats) : null,
      awake: raw.awake !== false,
      units: pick(raw.units, ['asis', 'us', 'metric'] as const, 'asis'),
      awakeTip: raw.awakeTip === true,
      outfits: raw.outfits !== false,
      stickersSeen: Array.isArray(raw.stickersSeen) ? raw.stickersSeen.filter((x): x is string => typeof x === 'string').slice(0, 100) : [],
      room: {
        wall: pick(raw.room?.wall, WALLS.map((w) => w.id), 'rose'),
        floor: pick(raw.room?.floor, FLOORS.map((f) => f.id), 'wood'),
        rug: pick(raw.room?.rug, SOFT_IDS, 'pink'),
        cushion: pick(raw.room?.cushion, SOFT_IDS, 'pink'),
        view: pick(raw.room?.view, VIEWS.map((v) => v.id), 'season'),
        seats: raw.room?.seats && typeof raw.room.seats === 'object'
          ? Object.fromEntries(Object.entries(raw.room.seats).filter(([k, v]) => typeof v === 'string' && k.length <= 40).slice(0, 6))
          : {},
        away: strings(raw.room?.away, 40),
        seen: strings(raw.room?.seen, 40),
      },
      homeSeenAt: typeof raw.homeSeenAt === 'string' ? raw.homeSeenAt : null,
      reacted: Array.isArray(raw.reacted) ? raw.reacted.filter((x): x is string => typeof x === 'string').slice(-200) : [],
    };
  } catch {
    return DEFAULTS;
  }
}

let prefs = load();
const listeners = new Set<() => void>();
const darkQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
const motionQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

export const getPrefs = () => prefs;

export function setPrefs(patch: Partial<Prefs>) {
  prefs = { ...prefs, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* private mode: the setting lasts until the app closes */
  }
  applyPrefs();
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, getPrefs);
}

// About when the sun sets and rises in each month, January first, in clock hours (summer time
// included), for the middle of the US. Close enough to go dark around dinner time without asking
// for the phone's location.
const SUNSET = [17.1, 17.7, 19.1, 19.6, 20.1, 20.5, 20.5, 20.0, 19.3, 18.5, 16.9, 16.7];
const SUNRISE = [7.3, 7.0, 7.2, 6.6, 6.0, 5.7, 5.9, 6.3, 6.8, 7.3, 6.9, 7.2];

/** Between about sunset and sunrise. */
export function isEvening(d: Date = new Date()): boolean {
  const h = d.getHours() + d.getMinutes() / 60;
  const m = d.getMonth();
  return h >= SUNSET[m]! || h < SUNRISE[m]!;
}

export function isDark(p: Prefs = prefs): boolean {
  return p.theme === 'dark' || (p.theme === 'evening' && isEvening()) || (p.theme === 'system' && !!darkQuery?.matches);
}

/** True when animations should be skipped, by this phone's setting or the system's. */
export function wantsReducedMotion(p: Prefs = prefs): boolean {
  return p.motion === 'reduced' || !!motionQuery?.matches;
}

/** Puts the settings on the page: theme and motion as attributes, accent as colour variables. */
export function applyPrefs() {
  const root = document.documentElement;
  if (prefs.theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = prefs.theme === 'evening' ? (isEvening() ? 'dark' : 'light') : prefs.theme;
  if (prefs.motion === 'reduced') root.dataset.motion = 'reduce';
  else delete root.dataset.motion;

  const dark = isDark();
  const tone = ACCENTS[prefs.accent][dark ? 'dark' : 'light'];
  if (prefs.accent === 'rose') {
    root.style.removeProperty('--accent');
    root.style.removeProperty('--seal');
  } else {
    root.style.setProperty('--accent', tone.accent);
    root.style.setProperty('--seal', tone.seal);
  }

  // The phone's status bar colour follows the chosen theme.
  const bars = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
  bars.forEach((m) => {
    if (!m.dataset.original) m.dataset.original = m.content;
    m.content = prefs.theme === 'system' ? m.dataset.original : dark ? '#241917' : '#F6EADF';
  });
}

darkQuery?.addEventListener?.('change', applyPrefs);

// "Evenings": check the clock every minute, and when the app comes back to the front.
let wasEvening = isEvening();
function checkEvening() {
  const now = isEvening();
  if (now === wasEvening) return;
  wasEvening = now;
  if (prefs.theme !== 'evening') return;
  prefs = { ...prefs }; // a new object, so screens that read isDark() draw again
  applyPrefs();
  listeners.forEach((fn) => fn());
}
if (typeof window !== 'undefined') {
  window.setInterval(checkEvening, 60_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkEvening(); });
}
