// 0.10.0: scaling recipes, your store's aisle order, "What can we make?", menus, stickers,
// the cats' seasonal outfits and the cattery.
import { describe, expect, it } from 'vitest';
import { buildBook } from './book';
import { catSpots, nextUnlock, progressOf, roomItems, unlockedItems } from './cattery';
import { ALL_AISLES, cleanAisleOrder, scaleIngredient } from './grocery';
import { whatCanWeMake } from './makeable';
import { cleanMenu } from './rules';
import { earnedStickers, seasonOutfit } from './stickers';
import type { Entry, RecipeCard, SavedRecipe } from './types';

let n = 0;
const entry = (over: Partial<Entry> = {}): Entry => ({
  id: `e${++n}`, cuisine: 'Thai', recipe: 'Curry', chef: 'a', picker: 'b', wild: false, lifeline: null, link: '', card: null,
  cookedAt: '2026-06-01T18:00:00.000Z', photoPath: null, rating: null, note: '', ...over,
});
const card = (ingredients: string[]): RecipeCard => ({ title: '', ingredients, steps: [], serves: null, time: null } as unknown as RecipeCard);
const saved = (recipe: string, ingredients: string[]): SavedRecipe => ({
  id: `s-${recipe}`, recipe, cuisine: 'Home', link: '', card: card(ingredients), note: '', addedBy: 'a', savedAt: '2026-11-02T00:00:00.000Z',
});

describe('scaling a recipe line', () => {
  it('scales measures and keeps the rest of the line', () => {
    expect(scaleIngredient('3 lb chicken thighs, diced', 2)).toBe('6 lb chicken thighs, diced');
    expect(scaleIngredient('1 cup rice', 0.5)).toBe('½ cup rice');
  });
  it('keeps a can size in front of the unit', () => {
    expect(scaleIngredient('2 (14 oz) cans coconut milk', 0.5)).toMatch(/^1 \(14 oz\) can coconut milk$/);
  });
  it('fixes the number on counted things', () => {
    expect(scaleIngredient('1 avocado', 2)).toBe('2 avocados');
    expect(scaleIngredient('2 eggs', 0.5)).toBe('1 egg');
  });
  it('rounds grams to something you can weigh', () => {
    expect(scaleIngredient('100 g pasta', 1.5)).toBe('150 g pasta');
  });
  it('leaves lines with no amount alone', () => {
    expect(scaleIngredient('Salt to taste', 3)).toBe('Salt to taste');
  });
});

describe('aisle order', () => {
  it('keeps known aisles once and adds missing ones at the end', () => {
    const o = cleanAisleOrder([ALL_AISLES[2], 'Nope', ALL_AISLES[2], ALL_AISLES[0]]);
    expect(o.slice(0, 2)).toEqual([ALL_AISLES[2], ALL_AISLES[0]]);
    expect([...o].sort()).toEqual([...ALL_AISLES].sort());
  });
  it('falls back to the usual order', () => {
    expect(cleanAisleOrder(null)).toEqual(ALL_AISLES);
  });
});

describe('what can we make', () => {
  const book = buildBook([], [
    saved('Lemon chicken', ['2 lb chicken thighs', '1 lemon', '2 tbsp olive oil', 'Salt']),
    saved('Fried rice', ['2 cups rice', '2 eggs', '1 cup peas', '1 lb chicken breast']),
    saved('Pancakes', ['1 cup flour', '1 egg', '1 cup milk']),
  ]);
  it('ranks by how much it uses, then by how little else it needs', () => {
    const r = whatCanWeMake(book, ['chicken', 'lemon'], ['olive oil', 'salt']);
    expect(r.map((x) => x.item.recipe)).toEqual(['Lemon chicken', 'Fried rice']);
    expect(r[0]!.needs).toEqual([]);
  });
  it('leaves out dishes that use none of it', () => {
    expect(whatCanWeMake(book, ['tofu'])).toEqual([]);
    expect(whatCanWeMake(book, [])).toEqual([]);
  });
});

describe('menus', () => {
  const item = { recipe: 'Tiramisu', cuisine: 'Italian', course: 'dessert' as const };
  it('needs a name and a dish', () => {
    expect(() => cleanMenu({ name: ' ', items: [item] })).toThrow(/name/);
    expect(() => cleanMenu({ name: 'Date night', items: [] })).toThrow(/dish/);
  });
  it('keeps how many it is for between 1 and 50', () => {
    expect(cleanMenu({ name: 'Feast', items: [item], serves: 500 }).serves).toBe(50);
    expect(cleanMenu({ name: 'Feast', items: [item] }).serves).toBe(4);
    expect(cleanMenu({ name: 'Feast', items: [item], day: 'not a day' }).day).toBeNull();
  });
});

describe('stickers', () => {
  it('earns stickers from the passport', () => {
    expect(earnedStickers([])).toEqual([]);
    const es = ['Thai', 'Mexican', 'Greek', 'Korean', 'Indian'].map((c) => entry({ cuisine: c }));
    expect(earnedStickers(es)).toEqual(expect.arrayContaining(['first', 'five-flags']));
    expect(earnedStickers(es)).not.toContain('ten');
    expect(earnedStickers([entry({ rating: 5 })])).toContain('five-paws');
  });
});

describe('seasonal outfits', () => {
  it('wears a Santa hat in December and a scarf in the fall', () => {
    expect(seasonOutfit(new Date(2026, 11, 3))).toBe('santa');
    expect(seasonOutfit(new Date(2026, 9, 15))).toBe('scarf');
    expect(seasonOutfit(new Date(2026, 8, 25))).toBe('scarf');
    expect(seasonOutfit(new Date(2026, 8, 10))).toBeNull();
    expect(seasonOutfit(new Date(2026, 5, 1))).toBeNull();
  });
});

describe('the cattery', () => {
  it('starts with a cushion and yarn, and grows as you cook', () => {
    expect(unlockedItems(progressOf([]))).toEqual(['cushion', 'yarn']);
    const four = [entry(), entry({ cuisine: 'Greek' }), entry({ cuisine: 'Korean' }), entry()];
    expect(unlockedItems(progressOf(four))).toEqual(expect.arrayContaining(['mouse', 'post', 'rug', 'tower']));
    expect(nextUnlock(progressOf(four))?.id).toBe('feather');
  });
  it('puts the castle out instead of the tower, and leaves put-away things out', () => {
    const lots = Array.from({ length: 25 }, () => entry());
    const out = roomItems(progressOf(lots), ['yarn']);
    expect(out.has('castle')).toBe(true);
    expect(out.has('tower')).toBe(false);
    expect(out.has('yarn')).toBe(false);
  });
  it('gives the cats the best spots first', () => {
    expect(catSpots(new Set(['cushion', 'tower']), 3)).toEqual(['tower', 'cushion', 'floor-a']);
    expect(catSpots(new Set(), 2)).toEqual(['floor-a', 'floor-b']);
  });
});

describe('cat seats and wardrobe', () => {
  it('gives a cat its favourite spot when it is out, and the rest the best left', () => {
    const items = new Set(['cushion', 'tower', 'box'] as const);
    expect(catSpots(new Set(items), 3, ['box', undefined, 'shelf'])).toEqual(['box', 'tower', 'cushion']);
    expect(catSpots(new Set(items), 2, ['box', 'box'])).toEqual(['box', 'tower']);
  });
  it('keeps hats and charms only when they are real and set', async () => {
    const { cleanCat } = await import('./cats');
    expect(cleanCat({ name: 'Tofu', hat: 'crown', charm: 'bell' }, 0)).toMatchObject({ hat: 'crown', charm: 'bell' });
    const plain = cleanCat({ name: 'Tofu', hat: 'tophat', charm: 'tag' }, 0)!;
    expect('hat' in plain || 'charm' in plain).toBe(false);
  });
  it('swaps the cushion for the bed', () => {
    const p = { stamps: 1, cuisines: 1, stickers: ['kind-words'] };
    const out = roomItems(p, []);
    expect(out.has('bed')).toBe(true);
    expect(out.has('cushion')).toBe(false);
  });
});
