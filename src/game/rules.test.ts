import { describe, expect, it } from 'vitest';
import {
  RuleError, addCustomCuisine, afterStampRemoved, cancelRound, removeCustomCuisine, setNextPicker, allCuisines, callLifeline, emptyGame, finishRound, initials,
  isOffMenu, monthKey, normalizeEntry, normalizeGame, cleanReview, shoppingOpens, shoppingOpen, openRound, renameCooks, rollPool, sealRound, setCats, wildAvailable, weekStreak, neverBeen, cleanRecipe, cleanSaved, normalizeSaved,
} from './rules';
import { catForRole, DEFAULT_CATS, MAX_CATS, normalizeCats } from './cats';
import type { Entry, GameState, SealFields } from './types';

const NOV = new Date(2026, 10, 28, 18, 0);
const DEC = new Date(2026, 11, 5, 18, 0);
const fields = (recipe = 'Pad see ew'): SealFields => ({ recipe, link: '', playlist: '', drinks: '', table: '', card: null, shareList: false });
const start = (): GameState => emptyGame({ a: 'Sam', b: 'Alex' }, 'a');

describe('setup', () => {
  it('starts with no envelope and the chosen picker', () => {
    const g = emptyGame({ a: '  Sam ', b: 'Alex' }, 'b');
    expect(g.names).toEqual({ a: 'Sam', b: 'Alex' });
    expect(g.nextPicker).toBe('b');
    expect(g.round).toBeNull();
  });

  it('reads damaged stored data without crashing', () => {
    const g = normalizeGame({ names: { a: 3 }, nextPicker: 'z', customCuisines: ['Filipino', 4, ''], round: { picker: 'a', cook: 'a' } });
    expect(g.names).toEqual({ a: 'Cook 1', b: 'Cook 2' });
    expect(g.nextPicker).toBe('a');
    expect(g.customCuisines).toEqual(['Filipino']);
    expect(g.round).toBeNull();
    expect(normalizeGame(null).round).toBeNull();
  });

  it('round-trips a sealed game through normalize', () => {
    const g = sealRound(start(), 'a', { cuisine: 'Thai', wild: false }, fields(), NOV, 'r1');
    expect(normalizeGame(JSON.parse(JSON.stringify(g)))).toEqual(g);
  });

  it('renames cooks but needs both names', () => {
    expect(renameCooks(start(), { a: 'Jo', b: 'Pat' }).names).toEqual({ a: 'Jo', b: 'Pat' });
    expect(() => renameCooks(start(), { a: 'Jo', b: ' ' })).toThrow(RuleError);
  });
});

describe('cuisines', () => {
  it('adds your own cuisine once, ignoring capitalisation', () => {
    const { game, chosen } = addCustomCuisine(start(), '  filipino  ');
    expect(chosen).toBe('filipino');
    expect(allCuisines(game)).toContain('filipino');
    const again = addCustomCuisine(game, 'FILIPINO');
    expect(again.chosen).toBe('filipino');
    expect(again.game).toBe(game);
  });

  it('matches a built-in cuisine instead of duplicating it', () => {
    const { game, chosen } = addCustomCuisine(start(), 'thai');
    expect(chosen).toBe('Thai');
    expect(game.customCuisines).toEqual([]);
  });

  it("puts last time's cuisine off the menu and out of the dice", () => {
    const g = { ...start(), lastCuisine: 'Thai' };
    expect(isOffMenu(g, 'thai')).toBe(true);
    expect(rollPool(g)).not.toContain('Thai');
    expect(() => sealRound(g, 'a', { cuisine: 'Thai', wild: false }, fields(), NOV, 'r1')).toThrow(/last time/);
  });
});

describe('a full weekend', () => {
  it('seals, opens, calls the lifeline, and stamps the passport', () => {
    let g = sealRound(start(), 'a', { cuisine: 'Thai', wild: false }, { ...fields(), playlist: 'Bossa nova' }, NOV, 'r1');
    expect(g.round).toMatchObject({ picker: 'a', cook: 'b', status: 'sealed', playlist: 'Bossa nova' });

    expect(() => openRound(g, 'a', NOV)).toThrow(/No peeking/);
    g = openRound(g, 'b', NOV);
    expect(g.round?.status).toBe('opened');

    expect(() => callLifeline(g, 'a', 'Chopping', NOV)).toThrow(/Only the cook/);
    g = callLifeline(g, 'b', 'Chopping', NOV);
    expect(g.round?.lifeline?.task).toBe('Chopping');
    expect(() => callLifeline(g, 'b', 'Plating', NOV)).toThrow(/already used/);

    const { game, entry } = finishRound(g);
    expect(game.round).toBeNull();
    expect(game.lastCuisine).toBe('Thai');
    expect(game.nextPicker).toBe('b'); // the cook picks next
    expect(entry).toEqual({ cuisine: 'Thai', recipe: 'Pad see ew', chef: 'b', picker: 'a', wild: false, lifeline: 'Chopping', link: '', card: null });
  });

  it('only the picker can seal, once, with a recipe', () => {
    expect(() => sealRound(start(), 'b', { cuisine: 'Thai', wild: false }, fields(), NOV, 'r1')).toThrow(/turn to pick/);
    expect(() => sealRound(start(), 'a', { cuisine: 'Thai', wild: false }, fields('  '), NOV, 'r1')).toThrow(/recipe name/);
    expect(() => sealRound(start(), 'a', { cuisine: null, wild: false }, fields(), NOV, 'r1')).toThrow(/cuisine/);
    const g = sealRound(start(), 'a', { cuisine: 'Thai', wild: false }, fields(), NOV, 'r1');
    expect(() => sealRound(g, 'a', { cuisine: 'Greek', wild: false }, fields(), NOV, 'r2')).toThrow(/already sealed/);
  });

  it("can't stamp before the envelope is opened", () => {
    const g = sealRound(start(), 'a', { cuisine: 'Thai', wild: false }, fields(), NOV, 'r1');
    expect(() => finishRound(g)).toThrow(RuleError);
  });

  it('keeps recipe notes on separate lines', () => {
    const g = sealRound(start(), 'a', { cuisine: 'Thai', wild: false }, { ...fields(), link: 'Step 1\r\nStep 2' }, NOV, 'r1');
    expect(g.round?.link).toBe('Step 1\nStep 2');
  });
});

describe('wild card', () => {
  it('is one per calendar month', () => {
    const g = sealRound(start(), 'a', { cuisine: 'Greek', wild: true }, fields(), NOV, 'r1');
    expect(g.wildMonth).toBe(monthKey(NOV));
    expect(wildAvailable(g, NOV)).toBe(false);
    expect(wildAvailable(g, DEC)).toBe(true);

    const next = finishRound(openRound(g, 'b', NOV)).game;
    expect(() => sealRound(next, 'b', { cuisine: 'Thai', wild: true }, fields(), NOV, 'r2')).toThrow(/wild card/);
    expect(sealRound(next, 'b', { cuisine: 'Thai', wild: true }, fields(), DEC, 'r2').round?.wild).toBe(true);
  });
});

describe('initials', () => {
  it('makes passport stamp letters', () => {
    expect(initials('Middle Eastern')).toBe('ME');
    expect(initials('thai')).toBe('Th');
    expect(initials('')).toBe('?');
  });
});

describe('house cats', () => {
  it('keeps the original three for kitchens made before cats were customisable', () => {
    expect(normalizeGame({ names: { a: 'Sam', b: 'Alex' } }).cats.map((c) => c.name)).toEqual(['Cleo', 'Nellie', 'Maple']);
  });

  it('gives new kitchens the starter cats', () => {
    expect(start().cats).toEqual(DEFAULT_CATS);
  });

  it('reads a damaged lineup safely', () => {
    const cats = normalizeCats([{ name: '  Tofu ', coat: 'plaid', eyes: 'blue' }, { name: '' }, 7, ...DEFAULT_CATS]);
    expect(cats).toHaveLength(MAX_CATS);
    expect(cats[0]).toMatchObject({ name: 'Tofu', coat: 'orange-tabby', eyes: 'blue', collar: 'none' });
    expect(normalizeCats([])).toEqual(DEFAULT_CATS);
  });

  it('needs one to three named cats', () => {
    const one = setCats(start(), [{ id: 'x', name: 'Tofu', coat: 'black', eyes: 'amber', collar: 'pink' }]);
    expect(one.cats).toHaveLength(1);
    expect(() => setCats(start(), [])).toThrow(/at least one/);
    expect(() => setCats(start(), [...DEFAULT_CATS, DEFAULT_CATS[0]!])).toThrow(/room for/);
    expect(() => setCats(start(), [{ ...DEFAULT_CATS[0]!, name: ' ' }])).toThrow(/name/);
  });

  it('shares the jobs when there are fewer than three cats', () => {
    const [a, b] = DEFAULT_CATS;
    expect(catForRole([a!], 'guard')).toBe(a);
    expect(catForRole([a!, b!], 'guard')).toBe(a);
    expect(catForRole([a!, b!], 'dice')).toBe(b);
    expect(catForRole(DEFAULT_CATS, 'guard')).toBe(DEFAULT_CATS[2]);
  });

  it('keeps cat ids unique', () => {
    const g = setCats(start(), [DEFAULT_CATS[0]!, DEFAULT_CATS[0]!]);
    expect(new Set(g.cats.map((c) => c.id)).size).toBe(2);
  });
});

describe('cleaning up', () => {
  const entry = (cuisine: string, cookedAt: string): Entry => ({
    id: cuisine, cuisine, recipe: '', chef: 'a', picker: 'b', cookedAt, wild: false, lifeline: null, photoPath: null,
    link: '', card: null, rating: null, note: '',
  });

  it('removes your own cuisine but not built-in ones', () => {
    const g = addCustomCuisine(start(), 'Test food').game;
    expect(removeCustomCuisine(g, 'test FOOD').customCuisines).toEqual([]);
    expect(removeCustomCuisine(g, 'Thai')).toBe(g);
  });

  it("puts a removed latest stamp's cuisine back on the menu", () => {
    const g = { ...start(), lastCuisine: 'Thai' };
    const thai = entry('Thai', '2026-11-28T20:00:00Z');
    const greek = entry('Greek', '2026-11-21T20:00:00Z');
    expect(afterStampRemoved(g, thai, [greek]).lastCuisine).toBe('Greek');
    expect(afterStampRemoved(g, thai, []).lastCuisine).toBeNull();
    // An older stamp doesn't change what's off the menu.
    expect(afterStampRemoved({ ...g, lastCuisine: 'Greek' }, greek, [thai]).lastCuisine).toBe('Greek');
  });

  it('calls off an envelope, giving back the turn and the wild card', () => {
    const sealed = sealRound(start(), 'a', { cuisine: 'Greek', wild: true }, fields(), NOV, 'r1');
    const g = cancelRound(sealed);
    expect(g.round).toBeNull();
    expect(g.nextPicker).toBe('a');
    expect(g.wildMonth).toBeNull();
  });

  it('sets whose turn it is, only between envelopes', () => {
    expect(setNextPicker(start(), 'b').nextPicker).toBe('b');
    const sealed = sealRound(start(), 'a', { cuisine: 'Thai', wild: false }, fields(), NOV, 'r1');
    expect(() => setNextPicker(sealed, 'b')).toThrow(RuleError);
  });
});

describe('streaks and the passport', () => {
  const at = (y: number, m: number, d: number) => new Date(y, m, d, 19, 0).toISOString();
  it('counts weekends in a row, starting this week or last', () => {
    const sat = new Date(2026, 10, 28, 12); // Saturday 28 Nov
    expect(weekStreak([], sat)).toBe(0);
    expect(weekStreak([at(2026, 10, 28), at(2026, 10, 21), at(2026, 10, 14)], sat)).toBe(3);
    // Not stamped yet this week: last week's run still counts.
    expect(weekStreak([at(2026, 10, 21), at(2026, 10, 14)], sat)).toBe(2);
    // A missed week breaks it.
    expect(weekStreak([at(2026, 10, 28), at(2026, 10, 14)], sat)).toBe(1);
    expect(weekStreak([at(2026, 10, 7)], sat)).toBe(0);
  });
  it('treats Sunday as the same weekend as Saturday', () => {
    const mon = new Date(2026, 10, 30, 9); // Monday after
    expect(weekStreak([at(2026, 10, 29), at(2026, 10, 21)], mon)).toBe(2);
  });
  it('lists cuisines not stamped yet', () => {
    const left = neverBeen(['mexican', 'Thai ']);
    expect(left).not.toContain('Mexican');
    expect(left).not.toContain('Thai');
    expect(left[0]).toBe('Japanese');
  });
});

describe('cooking it again, reviews and the shopping list', () => {
  const card = { ingredients: ['2 eggs', '1 cup rice'], steps: ['Fry.'], minutes: 20, serves: '2', site: 'example.com' };
  const sealed = (shareList: boolean, when = NOV) =>
    sealRound(start(), 'a', { cuisine: 'Thai', wild: false }, { ...fields('Fried rice'), link: 'https://example.com/r', card, shareList }, when, 'r1');

  it('stamps keep the link and recipe card', () => {
    const g = openRound(sealed(false), 'b', NOV);
    const { entry } = finishRound(g);
    expect(entry.link).toBe('https://example.com/r');
    expect(entry.card?.ingredients).toEqual(['2 eggs', '1 cup rice']);
  });

  it('shares the shopping list only when there are ingredients', () => {
    expect(sealed(true).round!.shareList).toBe(true);
    expect(sealed(false).round!.shareList).toBe(false);
    const noCard = sealRound(start(), 'a', { cuisine: 'Thai', wild: false }, { ...fields(), shareList: true }, NOV, 'r2');
    expect(noCard.round!.shareList).toBe(false);
    expect(normalizeGame(JSON.parse(JSON.stringify(sealed(true)))).round!.shareList).toBe(true);
  });

  it('opens the shopping list on Friday, or straight away at the weekend', () => {
    const tue = new Date(2026, 11, 1, 9, 30); // Tuesday 1 Dec
    expect(shoppingOpens(tue.toISOString()).getTime()).toBe(new Date(2026, 11, 4).getTime());
    const sat = new Date(2026, 11, 5, 10, 0);
    expect(shoppingOpens(sat.toISOString()).getTime()).toBe(sat.getTime());
    const sun = new Date(2026, 11, 6, 10, 0);
    expect(shoppingOpens(sun.toISOString()).getTime()).toBe(sun.getTime());
    const r = sealed(true, tue).round!;
    expect(shoppingOpen(r, new Date(2026, 11, 3, 23, 59))).toBe(false);
    expect(shoppingOpen(r, new Date(2026, 11, 4, 0, 1))).toBe(true);
    expect(shoppingOpen({ ...r, shareList: false }, new Date(2026, 11, 4, 12))).toBe(false);
  });

  it('checks reviews', () => {
    expect(cleanReview(5, '  So   good ')).toEqual({ rating: 5, note: 'So good' });
    expect(() => cleanReview(0, '')).toThrow(RuleError);
    expect(() => cleanReview(3.5, '')).toThrow(RuleError);
  });

  it('reads old stamps without a recipe or review', () => {
    const old = { id: 'x', cuisine: 'Thai', recipe: 'Curry', chef: 'a', picker: 'b', cookedAt: '2026-01-01', wild: false, lifeline: null, photoPath: null } as unknown as Entry;
    expect(normalizeEntry(old)).toMatchObject({ link: '', card: null, rating: null, note: '' });
  });
});

describe('bringing a recipe into a stamp', () => {
  it('keeps a cleaned card and link, and refuses an empty one', () => {
    const r = cleanRecipe(' https://example.com/x ', { ingredients: ['2 eggs', ''], steps: ['Whisk'], minutes: 10, serves: '2', site: 'example.com' });
    expect(r.link).toBe('https://example.com/x');
    expect(r.card.ingredients).toEqual(['2 eggs']);
    expect(() => cleanRecipe('', { ingredients: [], steps: [] })).toThrow(/no ingredients/);
    expect(() => cleanRecipe('', null)).toThrow();
  });
});

describe('saving a recipe to try', () => {
  it('needs a name and a cuisine, and cleans the rest', () => {
    const r = cleanSaved({ recipe: '  Chicken tagine ', cuisine: 'Moroccan', link: ' https://example.com/t ', card: null, note: ' looks cosy ' });
    expect(r).toEqual({ recipe: 'Chicken tagine', cuisine: 'Moroccan', link: 'https://example.com/t', card: null, note: 'looks cosy' });
    expect(() => cleanSaved({ recipe: '', cuisine: 'Thai' })).toThrow(/name/);
    expect(() => cleanSaved({ recipe: 'Curry', cuisine: ' ' })).toThrow(/cuisine/);
  });

  it('reads saved recipes back, dropping broken ones', () => {
    expect(normalizeSaved({ id: 'x', recipe: 'Curry', cuisine: 'Thai', addedBy: 'b', savedAt: '2026-01-01T00:00:00.000Z' })?.addedBy).toBe('b');
    expect(normalizeSaved({ id: 'x', recipe: '', cuisine: 'Thai' })).toBeNull();
    expect(normalizeSaved({ recipe: 'Curry', cuisine: 'Thai' })).toBeNull();
  });
});
