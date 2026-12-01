// 0.12.0: partner news, grocery ticks without signal, planning the week, and the shared Cattery.
import { describe, expect, it } from 'vitest';
import { buildBook } from './book';
import { cleanRoom, DEFAULT_ROOM } from './cattery';
import { newsLine, partnerSince } from './news';
import { applyQueue, isNetworkError, localMarkId, parseQueue, queueOp, type QueuedOp } from './offline';
import { normalizeGame, setRoom } from './rules';
import type { GroceryRow, Menu, Plan, RecipeCard, SavedRecipe } from './types';
import { openNights, weekIdeas, weekNights, weekShopping } from './week';

const card = (ingredients: string[], serves = ''): RecipeCard => ({ ingredients, steps: [], minutes: null, serves, site: '' });
const row = (over: Partial<GroceryRow>): GroceryRow => ({
  id: 'g1', kind: 'extra', text: 'Milk', cuisine: '', ingredients: [], makes: null, servings: 2, done: false, addedBy: 'b', addedAt: '2026-12-01T10:00:00Z', ...over,
});
const plan = (over: Partial<Plan>): Plan => ({
  id: 'p1', day: '2026-12-01', cuisine: 'Mexican', recipe: 'Tacos', link: '', card: null, cook: 'a', note: '', addedBy: 'b', addedAt: '2026-12-01T10:00:00Z', ...over,
});

describe('since you last looked', () => {
  const empty = { groceries: [], saved: [], menus: [], plans: [], entries: [] };

  it('counts only what your partner did after you last looked', () => {
    const since = '2026-12-01T09:00:00Z';
    const n = partnerSince('b', since, {
      ...empty,
      groceries: [row({}), row({ id: 'g2', addedAt: '2026-11-30T10:00:00Z' }), row({ id: 'g3', addedBy: 'a' }), row({ id: 'g4', kind: 'got' })],
      plans: [plan({}), plan({ id: 'p2', addedBy: 'a' })],
    });
    expect(n).toEqual({ groceries: 1, recipes: 0, menus: 0, plans: 1, dinners: 0 });
    expect(newsLine('Sam', n!)).toBe('Sam added something to the groceries and planned a dinner.');
  });

  it('says nothing the first time, or when nothing happened', () => {
    expect(partnerSince('b', null, { ...empty, groceries: [row({})] })).toBeNull();
    expect(partnerSince('b', 'not a date', { ...empty, groceries: [row({})] })).toBeNull();
    expect(partnerSince('b', '2026-12-02T00:00:00Z', { ...empty, groceries: [row({})] })).toBeNull();
  });

  it('lists several things with commas and an and', () => {
    expect(newsLine('Sam', { groceries: 3, recipes: 1, menus: 2, plans: 0, dinners: 1 }))
      .toBe('Sam stamped a dinner, added 3 things to the groceries, saved a recipe and made 2 menus.');
  });
});

describe('grocery ticks without signal', () => {
  it('keeps one op per line, the latest winning, and merges edits', () => {
    let q: QueuedOp[] = [];
    q = queueOp(q, { t: 'mark', kind: 'got', key: 'eggs', on: true });
    q = queueOp(q, { t: 'update', id: 'g1', patch: { done: true } });
    q = queueOp(q, { t: 'mark', kind: 'got', key: 'eggs', on: false });
    q = queueOp(q, { t: 'update', id: 'g1', patch: { servings: 4 } });
    expect(q).toEqual([
      { t: 'mark', kind: 'got', key: 'eggs', on: false },
      { t: 'update', id: 'g1', patch: { done: true, servings: 4 } },
    ]);
  });

  it('shows queued ticks on the phone straight away', () => {
    const rows = [row({}), row({ id: 'm1', kind: 'got', text: 'flour' })];
    const out = applyQueue(rows, [
      { t: 'update', id: 'g1', patch: { done: true } },
      { t: 'mark', kind: 'got', key: 'eggs', on: true },
      { t: 'mark', kind: 'got', key: 'flour', on: false },
    ], 'a', '2026-12-01T12:00:00Z');
    expect(out.find((g) => g.id === 'g1')!.done).toBe(true);
    expect(out.find((g) => g.id === localMarkId('got', 'eggs'))).toMatchObject({ kind: 'got', text: 'eggs', addedBy: 'a' });
    expect(out.some((g) => g.text === 'flour')).toBe(false);
    // Ticking a line that's already ticked doesn't double it.
    expect(applyQueue(rows, [{ t: 'mark', kind: 'got', key: 'flour', on: true }], 'a', 'x')).toHaveLength(2);
  });

  it('tells no signal from the kitchen saying no', () => {
    expect(isNetworkError({ message: 'TypeError: Failed to fetch' })).toBe(true);
    expect(isNetworkError({ message: 'TypeError: Load failed' })).toBe(true);
    expect(isNetworkError(new Error('anything'), false)).toBe(true);
    expect(isNetworkError({ message: 'new row violates row-level security policy' })).toBe(false);
  });

  it('reads back a saved queue for this kitchen only', () => {
    const ops = [{ t: 'mark', kind: 'got', key: 'eggs', on: true }, { t: 'update', id: 'g1', patch: { done: true } }, { t: 'drop', id: 1 }, null];
    expect(parseQueue({ kitchen: 'k1', ops }, 'k1')).toHaveLength(2);
    expect(parseQueue({ kitchen: 'k2', ops }, 'k1')).toEqual([]);
    expect(parseQueue('nonsense', 'k1')).toEqual([]);
  });
});

describe('planning the week', () => {
  const tue = new Date(2026, 11, 1); // Tuesday 1 December 2026

  it('lists the weeknights in the next seven days with their plans', () => {
    const nights = weekNights(tue, [plan({ day: '2026-12-02' }), plan({ id: 'p2', day: '2026-12-04', recipe: 'Envelope night' })]);
    expect(nights.map((n) => n.day)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07']);
    expect(nights[1]!.plan!.recipe).toBe('Tacos');
    expect(nights[3]!.envelope).toBe(true);
    expect(openNights(nights).map((n) => n.day)).toEqual(['2026-12-01', '2026-12-03', '2026-12-07']);
  });

  const saved = (id: string, recipe: string, c: RecipeCard | null): SavedRecipe =>
    ({ id, recipe, cuisine: 'Italian', link: '', card: c, note: '', addedBy: 'a', savedAt: '2026-11-01T00:00:00Z' }) as SavedRecipe;

  it('suggests dishes with a recipe and ones to try first, skipping what is planned', () => {
    const book = buildBook([], [saved('s1', 'Lasagne', card(['pasta'])), saved('s2', 'Risotto', null), saved('s3', 'Tacos', card(['tortillas']))]);
    const ideas = weekIdeas(book, ['tacos'], tue);
    expect(ideas.map((i) => i.recipe)).toEqual(['Lasagne', 'Risotto']);
  });

  it('gathers what planned dinners and this week’s menus still need', () => {
    const book = buildBook([], [saved('s1', 'Lasagne', card(['pasta', 'cheese'], 'Serves 6'))]);
    const nights = weekNights(tue, [
      plan({ day: '2026-12-02', recipe: 'Tacos', card: card(['tortillas'], '4') }),
      plan({ id: 'p2', day: '2026-12-03', recipe: 'Lasagne', cuisine: 'Italian' }),
      plan({ id: 'p3', day: '2026-12-07', recipe: 'Soup' }),
    ]);
    const menu = { id: 'm1', name: 'Friends over', day: '2026-12-05', serves: 6, items: [{ recipe: 'Lasagne', cuisine: 'Italian' }], note: '', addedBy: 'a', addedAt: '' } as unknown as Menu;
    const later = { ...menu, id: 'm2', day: '2026-12-20', items: [{ recipe: 'Lasagne', cuisine: 'Italian' }] } as unknown as Menu;
    const picks = weekShopping(nights, [menu, later], book, [row({ kind: 'recipe', text: 'tacos' })], tue);
    // Tacos is already on the list, Soup has no recipe, and Lasagne only counts once.
    expect(picks).toHaveLength(1);
    expect(picks[0]).toMatchObject({ title: 'Lasagne', makes: 6, servings: 2, ingredients: ['pasta', 'cheese'] });
  });
});

describe('the shared Cattery', () => {
  it('reads a stored room defensively and leaves older kitchens without one', () => {
    expect(cleanRoom(undefined)).toBeUndefined();
    expect(cleanRoom({ wall: 'neon', floor: 'tiles', seats: { c1: 'box', c2: 5 }, away: ['yarn', 3] })).toEqual({
      ...DEFAULT_ROOM, floor: 'tiles', seats: { c1: 'box' }, away: ['yarn'],
    });
    expect('room' in normalizeGame({})).toBe(false);
  });

  it('keeps the room in the kitchen once someone decorates', () => {
    const g = setRoom(normalizeGame({}), { ...DEFAULT_ROOM, view: 'snow' });
    expect(normalizeGame(JSON.parse(JSON.stringify(g))).room!.view).toBe('snow');
  });
});
