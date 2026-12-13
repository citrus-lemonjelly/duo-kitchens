// The game's rules as pure functions: each takes the current state and returns the next one,
// or throws a RuleError with a sentence that can be shown to the player as-is.
import { cleanCat, DEFAULT_CATS, MAX_CATS, normalizeCats } from './cats';
import { cleanRoom, type SharedRoom } from './cattery';
import { isCourse } from './courses';
import { isDishKind, type DishKind } from './dishArt';
import type { DraftPick, Entry, GameState, GroceryKind, GroceryPatch, GroceryRow, HouseCat, Menu, MenuItem, NewEntry, NewGrocery, NewMenu, NewPlan, NewSaved, Plan, RecipeCard, Round, SavedRecipe, SealFields, Slot } from './types';

export const BASE_CUISINES = [
  'Mexican', 'Thai', 'Japanese', 'Indian', 'Greek', 'French', 'Korean', 'Moroccan',
  'Italian', 'Vietnamese', 'Chinese', 'Spanish', 'Ethiopian', 'Cajun', 'Middle Eastern', 'Southern BBQ',
] as const;

export const TASKS = ['Chopping', 'Stirring', 'Plating', 'Taste test'] as const;

export const LIMITS = {
  name: 24, cuisine: 30, recipe: 120, link: 600, scene: 120, customCount: 60,
  cardItems: 40, ingredient: 200, step: 600, serves: 40, site: 80, note: 200, cardNotes: 12, source: 5000,
} as const;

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
    cats: DEFAULT_CATS,
  };
}

const isSlot = (v: unknown): v is Slot => v === 'a' || v === 'b';
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);

/** A recipe for the "Want to try" shelf: it needs a name and a cuisine; the rest is optional. */
export function cleanSaved(raw: Partial<NewSaved>): NewSaved {
  const recipe = cleanLine(raw.recipe, LIMITS.recipe);
  const cuisine = cleanLine(raw.cuisine, LIMITS.cuisine);
  if (!recipe) throw new RuleError('Give the recipe a name.');
  if (!cuisine) throw new RuleError('Pick a cuisine for it.');
  return {
    recipe,
    cuisine,
    link: str(raw.link).trim().slice(0, LIMITS.link),
    card: cleanCard(raw.card),
    note: cleanLine(raw.note, LIMITS.note),
  };
}

/** A saved recipe read back from storage. */
export function normalizeSaved(raw: Partial<SavedRecipe>): SavedRecipe | null {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string') return null;
  try {
    const c = cleanSaved(raw);
    return { ...c, id: raw.id, addedBy: raw.addedBy === 'b' ? 'b' : 'a', savedAt: str(raw.savedAt) || new Date(0).toISOString() };
  } catch {
    return null;
  }
}

/** An imported recipe, cleaned and capped. Null if there's nothing worth keeping. */
/** A recipe brought into a stamp after the fact: the link (or pasted notes) and the card. */
export function cleanRecipe(link: unknown, card: unknown): { link: string; card: RecipeCard } {
  const c = cleanCard(card);
  if (!c || (!c.ingredients.length && !c.steps.length)) throw new RuleError('That recipe has no ingredients or steps to save.');
  return { link: String(link ?? '').trim().slice(0, LIMITS.link), card: c };
}

export function cleanCard(raw: unknown): RecipeCard | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  const list = (v: unknown, max: number) =>
    (Array.isArray(v) ? v : []).map((x) => cleanLine(x, max)).filter(Boolean).slice(0, LIMITS.cardItems);
  const ingredients = list(c.ingredients, LIMITS.ingredient);
  const steps = list(c.steps, LIMITS.step);
  if (!ingredients.length && !steps.length) return null;
  const m = Number(c.minutes);
  const uses = cleanUses(c.uses, ingredients.length, steps.length);
  const notes = list(c.notes, LIMITS.note).slice(0, LIMITS.cardNotes);
  const source = cleanBlock(c.source, LIMITS.source);
  return {
    ingredients,
    steps,
    minutes: Number.isFinite(m) && m > 0 && m < 60 * 24 * 14 ? Math.round(m) : null,
    serves: cleanLine(c.serves, LIMITS.serves),
    site: cleanLine(c.site, LIMITS.site),
    ...(uses ? { uses } : {}),
    ...(notes.length ? { notes } : {}),
    ...(source ? { source } : {}),
  };
}

/** The hand-fixed step ingredients, with anything out of range dropped. Undefined when there are none. */
function cleanUses(raw: unknown, ingredients: number, steps: number): Record<string, number[]> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const n = Number(k);
    if (!/^\d{1,2}$/.test(k) || n >= steps || !Array.isArray(v)) continue;
    out[n] = [...new Set(v.filter((x): x is number => Number.isInteger(x) && x >= 0 && x < ingredients))].sort((a, b) => a - b);
  }
  return Object.keys(out).length ? out : undefined;
}

/** Cook night: fixes which ingredients a step uses, on the recipe in the opened envelope. */
export function setRoundUses(g: GameState, roundId: string, uses: RecipeCard['uses']): GameState {
  const r = g.round;
  if (!r || r.id !== roundId || r.status !== 'opened' || !r.card) throw new RuleError('That dinner is already stamped.');
  return { ...g, round: { ...r, card: cleanCard({ ...r.card, uses }) } };
}

function normalizeRound(raw: unknown): Round | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!isSlot(r.picker) || !isSlot(r.cook) || r.picker === r.cook) return null;
  if (r.status !== 'sealed' && r.status !== 'opened') return null;
  const cuisine = str(r.cuisine);
  if (!cuisine) return null;
  const life = r.lifeline as Record<string, unknown> | null | undefined;
  const card = cleanCard(r.card);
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
    card,
    shareList: r.shareList === true && !!card?.ingredients.length,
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
    cats: normalizeCats(g.cats),
    ...(cleanRoom(g.room) ? { room: cleanRoom(g.room) } : {}),
    ...(cleanCovers(g.covers) ? { covers: cleanCovers(g.covers) } : {}),
  };
}

const MAX_COVERS = 400;

/** Hand-picked cover drawings, with anything unknown dropped. Undefined when there are none. */
function cleanCovers(raw: unknown): Record<string, DishKind> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out = Object.entries(raw as Record<string, unknown>)
    .filter(([k, v]) => k.length >= 2 && k.length <= 220 && isDishKind(v))
    .slice(-MAX_COVERS);
  return out.length ? (Object.fromEntries(out) as Record<string, DishKind>) : undefined;
}

/** Picks a dish's cover drawing, or (null) lets its name choose again. */
export function setCover(g: GameState, key: string, kind: DishKind | null): GameState {
  const { [key]: _old, ...rest } = g.covers ?? {};
  const covers = kind ? { ...rest, [key]: kind } : rest;
  const { covers: _drop, ...base } = g;
  return Object.keys(covers).length ? { ...base, covers: cleanCovers(covers) } : base;
}

/** Redecorates the shared Cattery. */
export function setRoom(g: GameState, room: SharedRoom): GameState {
  return { ...g, room: cleanRoom(room) };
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

/** Takes one of your own cuisines off the list. Built-in cuisines stay. */
export function removeCustomCuisine(g: GameState, name: string): GameState {
  const next = g.customCuisines.filter((c) => !same(c, name));
  return next.length === g.customCuisines.length ? g : { ...g, customCuisines: next };
}

/** Sets whose turn it is to pick. Only between envelopes. */
export function setNextPicker(g: GameState, picker: Slot): GameState {
  if (g.round) throw new RuleError("Finish or call off this weekend's envelope first.");
  return g.nextPicker === picker ? g : { ...g, nextPicker: picker };
}

/**
 * Calls off this weekend's envelope, for a test or a change of plans. The picker keeps their turn,
 * and a wild card spent on it comes back.
 */
export function cancelRound(g: GameState): GameState {
  const r = g.round;
  if (!r) return g;
  const sealedMonth = r.sealedAt ? monthKey(new Date(r.sealedAt)) : null;
  const refund = r.wild && g.wildMonth !== null && g.wildMonth === sealedMonth;
  return { ...g, round: null, nextPicker: r.picker, wildMonth: refund ? null : g.wildMonth };
}

/**
 * After a stamp is removed from the passport: if it was the latest dinner, last time's
 * cuisine becomes whatever was cooked before it, so the removed one is back on the menu.
 */
export function afterStampRemoved(g: GameState, removed: Entry, remaining: Entry[]): GameState {
  if (!g.lastCuisine || !same(g.lastCuisine, removed.cuisine)) return g;
  if (remaining.some((e) => e.cookedAt > removed.cookedAt)) return g;
  const newest = [...remaining].sort((x, y) => (x.cookedAt < y.cookedAt ? 1 : -1))[0];
  return { ...g, lastCuisine: newest?.cuisine ?? null };
}

export function renameCooks(g: GameState, names: Record<Slot, string>): GameState {
  const a = cleanLine(names.a, LIMITS.name);
  const b = cleanLine(names.b, LIMITS.name);
  if (!a || !b) throw new RuleError('Add both names.');
  return { ...g, names: { a, b } };
}

/** Replaces the kitchen's cats. Needs one to three, each with a name. */
export function setCats(g: GameState, cats: HouseCat[]): GameState {
  if (cats.length < 1) throw new RuleError('Keep at least one cat in the kitchen.');
  if (cats.length > MAX_CATS) throw new RuleError(`A kitchen has room for ${MAX_CATS} cats.`);
  const clean = cats.map(cleanCat);
  if (clean.some((c) => !c)) throw new RuleError('Give every cat a name.');
  const ids = new Set<string>();
  const out = (clean as HouseCat[]).map((c, i) => {
    const id = ids.has(c.id) ? `${c.id}-${i}` : c.id;
    ids.add(id);
    return { ...c, id };
  });
  return { ...g, cats: out };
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
  const card = cleanCard(fields.card);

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
    card,
    shareList: fields.shareList === true && !!card?.ingredients.length,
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
      link: r.link,
      card: r.card,
    },
  };
}

/** The picker's review of a dinner: 1 to 5 paws and an optional note. */
export function cleanReview(rating: number, note: string): { rating: number; note: string } {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new RuleError('Choose 1 to 5 paws.');
  return { rating, note: cleanLine(note, LIMITS.note) };
}

/**
 * When a shared shopping list opens for the cook: Friday at midnight in the week (Monday to Sunday)
 * the envelope was sealed, or straight away if it was sealed on Friday or the weekend.
 */
export function shoppingOpens(sealedAt: string): Date {
  const sealed = new Date(sealedAt);
  if (Number.isNaN(sealed.getTime())) return new Date(0);
  const day = sealed.getDay(); // Sunday is 0, Friday is 5
  if (day === 0 || day >= 5) return sealed;
  return new Date(sealed.getFullYear(), sealed.getMonth(), sealed.getDate() + (5 - day));
}

/** True when the cook can see this envelope's shopping list. */
export function shoppingOpen(r: Round, now: Date): boolean {
  return r.shareList && !!r.card?.ingredients.length && now >= shoppingOpens(r.sealedAt);
}

/** A passport entry read defensively (older stamps have no recipe or review). */
export function normalizeEntry(raw: Entry): Entry {
  const rating = Number(raw.rating);
  return {
    ...raw,
    link: str(raw.link),
    card: cleanCard(raw.card),
    rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : null,
    note: str(raw.note),
  };
}

export function initials(s: string): string {
  const w = s.trim().split(/\s+/).filter(Boolean);
  if (w.length > 1) return ((w[0]?.[0] ?? '') + (w[1]?.[0] ?? '')).toUpperCase();
  const one = w[0] ?? '?';
  return one.slice(0, 2).replace(/^./, (c) => c.toUpperCase());
}

/** Monday-to-Sunday week number in local time, for counting weekends in a row. */
export function weekNo(d: Date): number {
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
  return Math.floor((day + 3) / 7); // 1 Jan 1970 was a Thursday
}

/** Weekends in a row with a passport stamp, counting back from this week (or last week, if this one isn't stamped yet). */
export function weekStreak(cookedAt: string[], now: Date): number {
  const weeks = new Set<number>();
  for (const iso of cookedAt) {
    const d = new Date(iso);
    if (!Number.isNaN(d.getTime())) weeks.add(weekNo(d));
  }
  let w = weekNo(now);
  if (!weeks.has(w)) w -= 1;
  let n = 0;
  while (weeks.has(w)) {
    n += 1;
    w -= 1;
  }
  return n;
}

/** Base cuisines you haven't stamped yet, in menu order. */
export function neverBeen(stamped: string[]): string[] {
  const done = new Set(stamped.map((c) => c.trim().toLowerCase()));
  return BASE_CUISINES.filter((c) => !done.has(c.toLowerCase()));
}

const GROCERY_KINDS: GroceryKind[] = ['recipe', 'extra', 'staple', 'got', 'have', 'need'];
const count = (v: unknown, fallback: number | null): number | null => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 1 && n <= 50 ? n : fallback;
};

/** A grocery row before it's saved: the kind, its text, and for a recipe its ingredients and servings. */
export function cleanGrocery(raw: Partial<NewGrocery>): Required<NewGrocery> {
  const kind = GROCERY_KINDS.includes(raw.kind as GroceryKind) ? (raw.kind as GroceryKind) : null;
  if (!kind) throw new RuleError('That is not something the list can hold.');
  const text = cleanLine(raw.text, kind === 'recipe' ? LIMITS.recipe : 240);
  if (!text) throw new RuleError(kind === 'extra' || kind === 'staple' ? 'Type what to add.' : 'That item has no name.');
  const recipe = kind === 'recipe';
  const ingredients = recipe
    ? (Array.isArray(raw.ingredients) ? raw.ingredients : []).map((x) => cleanLine(x, LIMITS.ingredient)).filter(Boolean).slice(0, LIMITS.cardItems)
    : [];
  if (recipe && !ingredients.length) throw new RuleError('That recipe has no ingredients to shop for.');
  return {
    kind,
    text,
    cuisine: recipe ? cleanLine(raw.cuisine, LIMITS.cuisine) : '',
    ingredients,
    makes: recipe ? count(raw.makes, null) : null,
    servings: recipe ? count(raw.servings, 2)! : 1,
  };
}

export function cleanGroceryPatch(raw: GroceryPatch): GroceryPatch {
  const out: GroceryPatch = {};
  if ('makes' in raw) out.makes = count(raw.makes, null);
  if (raw.servings !== undefined) {
    const s = count(raw.servings, null);
    if (s == null) throw new RuleError('Cook for 1 to 50.');
    out.servings = s;
  }
  if (raw.done !== undefined) out.done = !!raw.done;
  return out;
}

/** A grocery row read back from storage. */
export function normalizeGrocery(raw: Partial<GroceryRow>): GroceryRow | null {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string') return null;
  try {
    const c = cleanGrocery(raw);
    return { ...c, id: raw.id, done: !!raw.done, addedBy: raw.addedBy === 'b' ? 'b' : 'a', addedAt: str(raw.addedAt) || new Date(0).toISOString() };
  } catch {
    return null;
  }
}

/** "2026-12-02" → that date at local midnight, or null if it isn't a real day. */
export function parseDay(day: unknown): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day ?? ''));
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]) ? d : null;
}

/** Saturday and Sunday belong to the envelope. */
export const isEnvelopeNight = (d: Date) => d.getDay() === 0 || d.getDay() === 6;

/** Friday can go either way: a planned dinner, or saved for the envelope with this plan. */
export const ENVELOPE_PLAN = 'Envelope night';
export const isFriday = (d: Date) => d.getDay() === 5;
export const isEnvelopePlan = (p: { recipe: string }) => p.recipe.trim().toLowerCase() === ENVELOPE_PLAN.toLowerCase();

/** How far ahead a dinner can be planned. */
export const PLAN_AHEAD_DAYS = 120;

/**
 * A planned dinner before it's saved. `today` is the phone's own date ("2026-11-30"): plans are
 * for tonight or later, on a weeknight, no more than four months out.
 */
export function cleanPlan(raw: Partial<NewPlan>, today: string): NewPlan {
  const d = parseDay(raw.day);
  const t = parseDay(today);
  if (!d || !t) throw new RuleError('Pick a night on the calendar.');
  if (d < t) throw new RuleError('That night has passed.');
  if (isEnvelopeNight(d)) throw new RuleError('Weekends are for the envelope. Pick a weeknight.');
  if (d.getTime() - t.getTime() > PLAN_AHEAD_DAYS * 86400000) throw new RuleError('That’s too far ahead. Plan up to four months out.');
  const recipe = cleanLine(raw.recipe, LIMITS.recipe);
  if (!recipe) throw new RuleError('What’s for dinner? Give it a name.');
  if (isEnvelopePlan({ recipe })) {
    if (!isFriday(d)) throw new RuleError('Only a Friday can be saved for the envelope. Weekends already are.');
    return { day: String(raw.day), recipe: ENVELOPE_PLAN, cuisine: '', link: '', card: null, cook: 'both', note: '' };
  }
  const cook = raw.cook === 'a' || raw.cook === 'b' || raw.cook === 'both' ? raw.cook : null;
  if (!cook) throw new RuleError('Say who’s cooking.');
  return {
    day: String(raw.day),
    recipe,
    cuisine: cleanLine(raw.cuisine, LIMITS.cuisine),
    link: str(raw.link).trim().slice(0, LIMITS.link),
    card: cleanCard(raw.card),
    cook,
    note: cleanLine(raw.note, LIMITS.note),
  };
}

/** A planned dinner read back from storage. Past nights are fine here; they stay on the calendar. */
export function normalizePlan(raw: Partial<Plan>): Plan | null {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !parseDay(raw.day)) return null;
  const recipe = cleanLine(raw.recipe, LIMITS.recipe);
  if (!recipe) return null;
  return {
    id: raw.id,
    day: String(raw.day),
    recipe,
    cuisine: cleanLine(raw.cuisine, LIMITS.cuisine),
    link: str(raw.link).trim().slice(0, LIMITS.link),
    card: cleanCard(raw.card),
    cook: raw.cook === 'a' || raw.cook === 'b' ? raw.cook : 'both',
    note: cleanLine(raw.note, LIMITS.note),
    addedBy: raw.addedBy === 'b' ? 'b' : 'a',
    addedAt: str(raw.addedAt) || new Date(0).toISOString(),
  };
}

// ---------- Dinner party menus ----------
export const MENU_MAX_ITEMS = 20;

function cleanMenuItems(v: unknown): MenuItem[] {
  const out: MenuItem[] = [];
  for (const x of Array.isArray(v) ? v : []) {
    if (!x || typeof x !== 'object') continue;
    const o = x as Record<string, unknown>;
    const recipe = cleanLine(o.recipe, LIMITS.recipe);
    if (!recipe) continue;
    const cuisine = cleanLine(o.cuisine, LIMITS.cuisine);
    if (out.some((i) => i.recipe.toLowerCase() === recipe.toLowerCase() && i.cuisine.toLowerCase() === cuisine.toLowerCase())) continue;
    out.push({ recipe, cuisine, course: isCourse(o.course) ? o.course : 'entree' });
    if (out.length >= MENU_MAX_ITEMS) break;
  }
  return out;
}

/** A menu before it's saved: a name, at least one dish, and how many it's for. */
export function cleanMenu(raw: Partial<NewMenu>): NewMenu {
  const name = cleanLine(raw.name, 60);
  if (!name) throw new RuleError('Give the menu a name, like "Date night" or "Friendsgiving".');
  const items = cleanMenuItems(raw.items);
  if (!items.length) throw new RuleError('Add at least one dish to the menu.');
  const day = raw.day && parseDay(raw.day) ? String(raw.day) : null;
  const n = Math.round(Number(raw.serves));
  return { name, day, serves: Number.isFinite(n) ? Math.min(50, Math.max(1, n)) : 4, items, note: cleanLine(raw.note, LIMITS.note) };
}

/** A menu read back from storage. */
export function normalizeMenu(raw: Partial<Menu>): Menu | null {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string') return null;
  try {
    const c = cleanMenu(raw);
    return { ...c, id: raw.id, addedBy: raw.addedBy === 'b' ? 'b' : 'a', addedAt: str(raw.addedAt) || new Date(0).toISOString() };
  } catch {
    return null;
  }
}
