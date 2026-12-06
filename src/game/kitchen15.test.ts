// 0.15: moving a line to the other list, sorting a kept caption again, and ingredient group names.
import { describe, expect, it } from 'vitest';
import { sortCaption } from './caption';
import { buildList, ingredientCount, isGroupLine } from './grocery';
import { cleanCard } from './rules';
import { moveLine, patchCard } from './tidy';
import { sameRecipe, sortAgain } from '../resort';
import type { Duo } from '../backend/types';

describe('moving a line between the lists', () => {
  const lists = { ingredients: ['2 eggs', 'Soak the noodles first'], steps: ['Fry the eggs.'] };
  it('sends a step found in the ingredients to the top of the steps', () => {
    expect(moveLine(lists, 'ingredients', 'Soak the noodles first', ['2 eggs'])).toEqual({ ingredients: ['2 eggs'], steps: ['Soak the noodles first', 'Fry the eggs.'] });
  });
  it('sends an ingredient found in the steps to the end of the ingredients', () => {
    expect(moveLine(lists, 'steps', 'Fry the eggs.', [])).toEqual({ ingredients: ['2 eggs', 'Soak the noodles first', 'Fry the eggs.'], steps: [] });
  });
});

describe('the caption kept with a recipe', () => {
  const caption = 'Garlic noodles\nIngredients:\n200g noodles\n4 cloves garlic\nMethod:\nBoil the noodles.\nFry the garlic.';
  it('survives saving and hand edits, with its line breaks', () => {
    const card = cleanCard(sortCaption(caption)!.card)!;
    expect(card.source).toBe(caption);
    expect(patchCard(card, { steps: ['Boil.'] })!.source).toBe(caption);
  });
  it('is sorted again without fetching the post, keeping your notes', async () => {
    const card = { ...cleanCard(sortCaption(caption)!.card)!, steps: ['Boil the noodles. Fry the garlic.'], notes: ['Less garlic'] };
    const duo = { importRecipe: () => Promise.reject(new Error('should not fetch')) } as unknown as Duo;
    const next = (await sortAgain(duo, 'https://www.instagram.com/p/abc/', card))!;
    expect(next.steps).toEqual(['Boil the noodles.', 'Fry the garlic.']);
    expect(next.notes).toEqual(['Less garlic']);
    expect(sameRecipe(card, next)).toBe(false);
    expect(sameRecipe(next, { ...next })).toBe(true);
  });
});

describe('ingredient group names', () => {
  it('are not things to buy or tick', () => {
    expect(isGroupLine('For the sauce:')).toBe(true);
    expect(isGroupLine('Sauce:')).toBe(true);
    expect(isGroupLine('Salt: 1 tsp')).toBe(false);
    expect(isGroupLine('2 eggs')).toBe(false);
    expect(ingredientCount(['For the sauce:', '2 tbsp soy', '1 tbsp honey'])).toBe(2);
    const l = buildList([{ id: 'bao', title: 'Bao', ingredients: ['Dough:', '2 cups flour'], makes: null, servings: 2 }]);
    expect(l.aisles.flatMap((a) => a.lines.map((x) => x.text))).toEqual(['2 cups flour']);
  });
});
