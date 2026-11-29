// Each kitchen has 1-3 house cats, shared by both cooks. They're built from presets
// (coat, eyes, collar) and each has a job: head chef, dice roller, envelope guard.
import type { HouseCat } from './types';

export const COAT_IDS = [
  'calico', 'tortie', 'brown-tabby', 'light-tabby', 'orange-tabby', 'gray-tabby',
  'black', 'gray', 'white', 'cream', 'tuxedo', 'siamese',
] as const;
export const EYE_IDS = ['gold', 'green', 'sage', 'amber', 'copper', 'blue'] as const;
export const COLLAR_IDS = ['none', 'pink', 'berry', 'sky', 'lavender'] as const;

export type CoatId = (typeof COAT_IDS)[number];
export type EyeId = (typeof EYE_IDS)[number];
export type CollarId = (typeof COLLAR_IDS)[number];

export const MAX_CATS = 3;
export const CAT_NAME_MAX = 16;

export type Role = 'chef' | 'dice' | 'guard';
export const ROLES: Role[] = ['chef', 'dice', 'guard'];
export const ROLE_LABEL: Record<Role, string> = { chef: 'Head chef', dice: 'Dice roller', guard: 'Envelope guard' };

/** Kitchens made before cats were customisable keep the original three. */
export const LEGACY_CATS: HouseCat[] = [
  { id: 'cleo', name: 'Cleo', coat: 'calico', eyes: 'gold', collar: 'pink' },
  { id: 'nellie', name: 'Nellie', coat: 'brown-tabby', eyes: 'green', collar: 'none' },
  { id: 'maple', name: 'Maple', coat: 'light-tabby', eyes: 'sage', collar: 'none' },
];

/** New kitchens start with these until you make them look like your own. */
export const DEFAULT_CATS: HouseCat[] = [
  { id: 'biscuit', name: 'Biscuit', coat: 'orange-tabby', eyes: 'amber', collar: 'sky' },
  { id: 'pepper', name: 'Pepper', coat: 'tuxedo', eyes: 'gold', collar: 'berry' },
  { id: 'mochi', name: 'Mochi', coat: 'gray-tabby', eyes: 'copper', collar: 'none' },
];

const oneOf = <T extends string>(list: readonly T[], v: unknown, fallback: T): T =>
  list.includes(v as T) ? (v as T) : fallback;

/** Who does which job. With fewer than three cats, they share the jobs. */
export function catForRole(cats: HouseCat[], role: Role): HouseCat {
  const list = cats.length ? cats : DEFAULT_CATS;
  return list[ROLES.indexOf(role) % list.length]!;
}

export function cleanCat(raw: unknown, i: number): HouseCat | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  const name = String(c.name ?? '').replace(/\s+/g, ' ').trim().slice(0, CAT_NAME_MAX);
  if (!name) return null;
  return {
    id: typeof c.id === 'string' && c.id ? c.id.slice(0, 40) : `cat${i}`,
    name,
    coat: oneOf(COAT_IDS, c.coat, 'orange-tabby'),
    eyes: oneOf(EYE_IDS, c.eyes, 'gold'),
    collar: oneOf(COLLAR_IDS, c.collar, 'none'),
  };
}

/** Reads a stored lineup. A missing lineup means a kitchen from before cats were customisable. */
export function normalizeCats(raw: unknown): HouseCat[] {
  if (!Array.isArray(raw)) return LEGACY_CATS;
  const out = raw.map(cleanCat).filter((c): c is HouseCat => !!c).slice(0, MAX_CATS);
  return out.length ? out : DEFAULT_CATS;
}
