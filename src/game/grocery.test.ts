// Reading, scaling and adding up recipe ingredients for the grocery list.
import { describe, expect, it } from 'vitest';
import { aisleOf, buildList, masterList, ownAisle, fmtQty, guessServes, ingredientKey, noMarks, parseIngredient, parseServes, shareText, type ListRecipe } from './grocery';

describe('reading an ingredient line', () => {
  it('reads amounts, units and names', () => {
    expect(parseIngredient('1 1/2 lb chicken thighs, diced')).toMatchObject({ qty: 1.5, unit: 'lb', name: 'chicken thighs', key: 'chicken thigh' });
    expect(parseIngredient('½ cup soy sauce')).toMatchObject({ qty: 0.5, unit: 'cup', name: 'soy sauce' });
    expect(parseIngredient('2½ cups rice')).toMatchObject({ qty: 2.5, unit: 'cup' });
    expect(parseIngredient('3 cloves garlic, minced')).toMatchObject({ qty: 3, unit: 'clove', key: 'garlic' });
    expect(parseIngredient('1 (14 oz) can coconut milk')).toMatchObject({ qty: 1, unit: 'can', name: 'coconut milk' });
    expect(parseIngredient('2 large onions')).toMatchObject({ qty: 2, unit: null, key: 'onion' });
    expect(parseIngredient('Salt to taste')).toMatchObject({ qty: null, unit: null, key: 'salt' });
    expect(parseIngredient('a pinch of chilli flakes')).toMatchObject({ qty: 1, unit: 'pinch', name: 'chilli flakes' });
    expect(parseIngredient('2-3 tomatoes')).toMatchObject({ qty: 2, key: 'tomato' });
    expect(parseIngredient('200g spaghetti')).toMatchObject({ qty: 200, unit: 'g', key: 'spaghetti' });
  });

  it('matches the same ingredient however it is written', () => {
    expect(ingredientKey('Fresh limes')).toBe(ingredientKey('lime'));
    expect(ingredientKey('cilantro, chopped')).toBe('cilantro');
    expect(ingredientKey('large eggs')).toBe('egg');
  });

  it('reads servings and guesses them from the main ingredient', () => {
    expect(parseServes('4')).toBe(4);
    expect(parseServes('4-6')).toBe(4);
    expect(parseServes('')).toBeNull();
    expect(guessServes(['1 lb chicken thighs', '1 onion'])).toBe(2);
    expect(guessServes(['12 oz spaghetti'])).toBe(4);
    expect(guessServes(['1 onion'])).toBeNull();
  });

  it('sorts into aisles', () => {
    expect(aisleOf('lime')).toBe('Produce');
    expect(aisleOf('chicken thigh')).toBe('Meat and fish');
    expect(aisleOf('parmesan')).toBe('Dairy and eggs');
    expect(aisleOf('soy sauce')).toBe('Pantry');
    expect(aisleOf('ground cumin')).toBe('Spices');
    expect(aisleOf('frozen pea')).toBe('Frozen');
    expect(aisleOf('naan')).toBe('Bakery');
    expect(aisleOf('mystery thing')).toBe('Pantry');
  });

  it('writes amounts the way a recipe would', () => {
    expect(fmtQty(1.5)).toBe('1½');
    expect(fmtQty(0.25)).toBe('¼');
    expect(fmtQty(2)).toBe('2');
    expect(fmtQty(0.98)).toBe('1');
  });
});

describe('building the list', () => {
  const tacos: ListRecipe = { id: 't', title: 'Tacos', makes: 4, servings: 2, ingredients: ['1 lb chicken thighs', '2 limes', '1 tsp cumin', 'Salt', '1 can black beans'] };
  const curry: ListRecipe = { id: 'c', title: 'Curry', makes: 2, servings: 2, ingredients: ['1 lime', '1 lb chicken thighs, diced', '1 can coconut milk', '2 tbsp olive oil'] };

  it('scales, rounds whole things up and adds up matches', () => {
    const l = buildList([tacos, curry]);
    const all = l.aisles.flatMap((g) => g.lines);
    const chicken = all.find((x) => x.key.startsWith('chicken thigh'))!;
    expect(chicken.text).toBe('1½ lb chicken thighs');
    expect(chicken.from).toEqual(['Tacos', 'Curry']);
    expect(chicken.was).toBe('2 lb');
    expect(all.find((x) => x.key.startsWith('lime'))!.text).toBe('2 limes');
    // Half a can of beans is still a can.
    expect(all.find((x) => x.key.startsWith('black bean'))!.text).toBe('1 can black beans');
    // One avocado for four, cooked for eight, is two avocados.
    expect(buildList([{ ...tacos, ingredients: ['1 avocado', '1 tomato'], servings: 8 }]).aisles[0]!.lines.map((x) => x.text)).toEqual(['2 avocados', '2 tomatoes']);
    // Spices stay as an item, not an amount.
    expect(all.find((x) => x.key.startsWith('cumin'))!.text).toBe('cumin');
  });

  it('keeps staples and things you have out of the way, and counts ticks', () => {
    const staples = ['Salt', 'olive oil', 'black pepper'];
    const l = buildList([tacos, curry], { ...noMarks(), got: new Set(['lime|#']), have: new Set(['coconut milk|can']) }, staples);
    expect(l.staples.map((s) => s.key.split('|')[0])).toEqual(['salt', 'olive oil']);
    expect(l.have.map((s) => s.text)).toEqual(['1 can coconut milk']);
    expect(l.done).toBe(1);
    expect(l.count).toBe(l.aisles.reduce((n, g) => n + g.lines.length, 0));
    // Out of olive oil: it goes back on the list.
    const out = buildList([curry], { ...noMarks(), need: new Set(['olive oil|-']) }, staples);
    expect(out.staples).toHaveLength(0);
    expect(out.aisles.find((g) => g.aisle === 'Pantry')!.lines.map((x) => x.text)).toContain('olive oil');
  });

  it('shares as plain text with the chosen options', () => {
    const l = buildList([tacos], { ...noMarks(), got: new Set(['lime|#']) });
    const t = shareText('Groceries', l, [{ text: 'Cat food', done: false }], { ticked: false, from: true, aisles: true });
    expect(t).toContain('MEAT AND FISH');
    // The only produce is ticked, so its aisle is left out too.
    expect(t).not.toContain('PRODUCE');
    expect(t).not.toContain('lime');
    expect(t).toContain('☐ ½ lb chicken thighs (Tacos)');
    expect(t).toContain('☐ Cat food');
    const flat = shareText('Groceries', l, [], { ticked: true, from: false, aisles: false });
    expect(flat).not.toContain('PRODUCE');
    expect(flat).toContain('☑ 1 lime');
  });
});

describe('the master list', () => {
  it('puts your own items in their aisles with the recipes', () => {
    expect(ownAisle('2 avocados')).toBe('Produce');
    expect(ownAisle('Paper towels')).toBe('Everything else');
    const l = buildList([{ id: 'r', title: 'Tacos', ingredients: ['1 lime', '1 lb chicken thighs'], makes: 2, servings: 2 }]);
    const m = masterList(l, [{ id: 'x1', text: 'Avocados', done: false }, { id: 'x2', text: 'Paper towels', done: true }]);
    const produce = m.find((g) => g.aisle === 'Produce')!;
    expect(produce.lines.map((x) => x.text)).toEqual(['1 lime', 'Avocados']);
    expect(produce.lines[1]!.own).toBe('x1');
    expect(m[m.length - 1]).toMatchObject({ aisle: 'Everything else', lines: [{ text: 'Paper towels', done: true, own: 'x2' }] });
  });
});
