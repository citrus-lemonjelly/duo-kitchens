// The game's rules as pure functions: each takes the current state and returns the next one,
// or throws a RuleError with a sentence that can be shown to the player as-is.
import type { DraftPick, GameState, NewEntry, Round, SealFields, Slot } from './types';

export const BASE_CUISINES = [
  'Mexican', 'Thai', 'Japanese', 'Indian', 'Greek', 'French', 'Korean', 'Moroccan',
  'Italian', 'Vietnamese', 'Chinese', 'Spanish', 'Ethiopian', 'Cajun', 'Middle Eastern', 'Southern BBQ',
] as const;

export const TASKS = ['Chopping', 'Stirring', 'Plating', 'Taste test'] as const;

export const LIMITS = { name: 24, cuisine: 30, recipe: 120, link: 600, scene: 120, customCount: 60 } as const;

export class RuleError extends Error {}

export const other = (s: Slot): Slot => (s === 'a' ? 'b' : 'a');

export function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const same = (x: string, y: string) => x.trim().toLowerCase() === y.trim().toLowerCase();

/** One line of text: collapses whitespace, trims, caps length. */
export function cleanLine(s: unknown, max: number): string {
  return String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Multi-line text (recipe notes): keeps line breaks. */
function cleanBlock(s: unknown, max: number): string {
  return String(s ?? '').replace(/\r\n?/g, '\n').trim().slice(0, max);
}

export function emptyGame(names: Record<Slot, string>, firstPicker: Slot): GameState {
  return {
    names: { a: cleanLine(names.a, LIMITS.name) || 'Cook 1', b: cleanLine(names.b, LIMITS.name) || 'Cook 2' },
    nextPicker: firstPicker,
    lastCuisine: null,
    customCuisines: [],
    wildMonth: null,
    round: null,
  };
}

const isSlot = (v: unknown): v is Slot => v === 'a' || v === 'b';
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);

function normalizeRound(raw: unknown): Round | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!isSlot(r.picker) || !isSlot(r.cook) || r.picker === r.cook) return null;
  if (r.status !== 'sealed' && r.status !== 'opened') return null;
  const cuisine = str(r.cuisine);
  if (!cuisine) return null;
  const life = r.lifeline as Record<string, unknown> | null | undefined;
  return {
    id: str(r.id) || 'round',
    picker: r.picker,
    cook: r.cook,
    cuisine,
    wild: r.wild === true,
    recipe: str(r.recipe),
    link: str(r.link),
    playlist: str(r.playlist),
    drinks: str(r.drinks),
    table: str(r.table),
    status: r.status,
    sealedAt: str(r.sealedAt),
    openedAt: strOrNull(r.openedAt),
    lifeline: life && typeof life === 'object' && str(life.task) ? { task: str(life.task), at: str(life.at) } : null,
  };
}

/** Reads a stored game defensively: anything missing or malformed falls back to a safe default. */
export function normalizeGame(raw: unknown): GameState {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const names = (g.names && typeof g.names === 'object' ? g.names : {}) as Record<string, unknown>;
  const custom = Array.isArray(g.customCuisines) ? g.customCuisines : [];
  return {
    names: { a: str(names.a) || 'Cook 1', b: str(names.b) || 'Cook 2' },
    nextPicker: isSlot(g.nextPicker) ? g.nextPicker : 'a',
    lastCuisine: strOrNull(g.lastCuisine),
    customCuisines: custom.filter((c): c is string => typeof c === 'string' && c.length > 0).slice(-LIMITS.customCount),
    wildMonth: strOrNull(g.wildMonth),
    round: normalizeRound(g.round),
  };
}

/** The built-in cuisines plus your own, without duplicates. */
export function allCuisines(g: GameState): string[] {
  const out: string[] = [...BASE_CUISINES];
  for (const c of g.customCuisines) if (!out.some((b) => same(b, c))) out.push(c);
  return out;
}

/** Last time's cuisine can't be picked again. */
export function isOffMenu(g: GameState, cuisine: string): boolean {
  return !!g.lastCuisine && same(g.lastCuisine, cuisine);
}

export function wildAvailable(g: GameState, now: Date): boolean {
  return g.wildMonth !== monthKey(now);
}

/** What the wild card can land on. */
export function rollPool(g: GameState): string[] {
  return allCuisines(g).filter((c) => !isOffMenu(g, c));
}

/**
 * Adds your own cuisine. If it's already on the list (any capitalisation), the game is unchanged
 * and `chosen` is the existing spelling.
 */
export function addCustomCuisine(g: GameState, name: string): { game: GameState; chosen: string | null } {
  const clean = cleanLine(name, LIMITS.cuisine);
  if (!clean) return { game: g, chosen: null };
  const existing = allCuisines(g).find((c) => same(c, clean));
  if (existing) return { game: g, chosen: existing };
  return { game: { ...g, customCuisines: [...g.customCuisines, clean].slice(-LIMITS.customCount) }, chosen: clean };
}

export function renameCooks(g: GameState, names: Record<Slot, string>): GameState {
  const a = cleanLine(names.a, LIMITS.name);
  const b = cleanLine(names.b, LIMITS.name);
  if (!a || !b) throw new RuleError('Add both names.');
  return { ...g, names: { a, b } };
}

/** The picker seals this weekend's envelope for the other person to cook. */
export function sealRound(g: GameState, me: Slot, draft: DraftPick, fields: SealFields, now: Date, id: string): GameState {
  if (g.round) throw new RuleError("This weekend's envelope is already sealed.");
  if (g.nextPicker !== me) throw new RuleError(`It's ${g.names[other(me)]}'s turn to pick.`);
  const cuisine = cleanLine(draft.cuisine, LIMITS.cuisine + 10);
  if (!cuisine) throw new RuleError('Pick a cuisine first.');
  if (isOffMenu(g, cuisine)) throw new RuleError(`${cuisine} was last time's cuisine. Pick something new.`);
  if (draft.wild && !wildAvailable(g, now)) throw new RuleError('The wild card is already used this month.');
  const recipe = cleanLine(fields.recipe, LIMITS.recipe);
  if (!recipe) throw new RuleError('Add the recipe name so they know what to make.');

  const round: Round = {
    id,
    picker: me,
    cook: other(me),
    cuisine,
    wild: draft.wild,
    recipe,
    link: cleanBlock(fields.link, LIMITS.link),
    playlist: cleanLine(fields.playlist, LIMITS.scene),
    drinks: cleanLine(fields.drinks, LIMITS.scene),
    table: cleanLine(fields.table, LIMITS.scene),
    status: 'sealed',
    sealedAt: now.toISOString(),
    openedAt: null,
    lifeline: null,
  };
  return { ...g, round, wildMonth: draft.wild ? monthKey(now) : g.wildMonth };
}

/** Only the cook opens the envelope. */
export function openRound(g: GameState, me: Slot, now: Date): GameState {
  const r = g.round;
  if (!r) throw new RuleError('There is no envelope right now.');
  if (r.cook !== me) throw new RuleError('This envelope is for the cook. No peeking.');
  if (r.status === 'opened') return g;
  return { ...g, round: { ...r, status: 'opened', openedAt: now.toISOString() } };
}

/** The cook calls the picker in for one task, once per dinner. */
export function callLifeline(g: GameState, me: Slot, task: string, now: Date): GameState {
  const r = g.round;
  if (!r || r.status !== 'opened') throw new RuleError('Open the envelope first.');
  if (r.cook !== me) throw new RuleError('Only the cook can call the lifeline.');
  if (r.lifeline) throw new RuleError('The lifeline is already used tonight.');
  const t = cleanLine(task, 30);
  if (!t) throw new RuleError('Choose a task.');
  return { ...g, round: { ...r, lifeline: { task: t, at: now.toISOString() } } };
}

/**
 * Dinner's done: the cuisine goes off the menu for next time, and the cook picks next.
 * Returns the passport entry to stamp alongside the new state.
 */
export function finishRound(g: GameState): { game: GameState; entry: NewEntry } {
  const r = g.round;
  if (!r || r.status !== 'opened') throw new RuleError('Open the envelope before stamping the passport.');
  return {
    game: { ...g, round: null, lastCuisine: r.cuisine, nextPicker: r.cook },
    entry: {
      cuisine: r.cuisine,
      recipe: r.recipe,
      chef: r.cook,
      picker: r.picker,
      wild: r.wild,
      lifeline: r.lifeline?.task ?? null,
    },
  };
}

export function initials(s: string): string {
  const w = s.trim().split(/\s+/).filter(Boolean);
  if (w.length > 1) return ((w[0]?.[0] ?? '') + (w[1]?.[0] ?? '')).toUpperCase();
  const one = w[0] ?? '?';
  return one.slice(0, 2).replace(/^./, (c) => c.toUpperCase());
}
