// The recipe book.
import { describe, expect, it } from 'vitest';
import { ALL_RECIPES, bookCuisines, buildBook, filterBook } from './book';
import type { Entry } from './types';

let n = 0;
const e = (cuisine: string, recipe: string, day: number, more: Partial<Entry> = {}): Entry => ({
  id: `e${n++}`, cuisine, recipe, chef: 'a', picker: 'b', cookedAt: new Date(2026, 0, day).toISOString(), wild: false,
  lifeline: null, photoPath: null, link: '', card: null, rating: null, note: '', ...more,
});
const card = (ingredients: string[]) => ({ ingredients, steps: ['Cook it'], minutes: null, serves: '', site: '' });

describe('recipe book', () => {
  const entries = [
    e('Thai', 'Pad See Ew', 3, { rating: 4, note: 'More chilli' }),
    e('Thai', ' pad see ew ', 24, { chef: 'b', picker: 'a', rating: 5, link: 'https://example.com/pse', card: card(['wide rice noodles', 'gai lan']) }),
    e('Korean', 'Bibimbap', 10, { rating: 3 }),
    e('Greek', 'Moussaka', 17),
    e('thai', 'Green curry', 31, { rating: 5, card: card(['coconut milk']) }),
  ];
  const book = buildBook(entries);

  it('keeps one page per dish, with the newest recipe and every note', () => {
    expect(book).toHaveLength(4);
    const pse = book.find((b) => b.recipe.toLowerCase() === 'pad see ew')!;
    expect(pse.times).toBe(2);
    expect(pse.rating).toBe(4.5);
    expect(pse.link).toBe('https://example.com/pse');
    expect(pse.card?.ingredients).toContain('gai lan');
    expect(pse.notes.map((x) => x.text)).toEqual(['More chilli']);
    expect(pse.chefs).toEqual(['b', 'a']);
    expect(pse.entries[0]!.cookedAt > pse.entries[1]!.cookedAt).toBe(true);
  });

  it('lists cuisines once, whatever their case', () => {
    expect(bookCuisines(book)).toEqual([
      { key: 'greek', label: 'Greek', count: 1 },
      { key: 'korean', label: 'Korean', count: 1 },
      { key: 'thai', label: 'thai', count: 2 },
    ]);
  });

  it('filters by cuisine, paws and words', () => {
    const names = (q: Partial<typeof ALL_RECIPES>) => filterBook(book, { ...ALL_RECIPES, ...q }).map((b) => b.recipe);
    expect(names({ cuisine: 'thai' })).toEqual(['Green curry', 'pad see ew']);
    expect(names({ paws: '5' })).toEqual(['Green curry', 'pad see ew']); // 4.5 shows as 5 paws
    expect(names({ paws: '4' })).toHaveLength(2);
    expect(names({ paws: '3' })).toHaveLength(3);
    expect(names({ paws: 'unrated' })).toEqual(['Moussaka']);
    expect(names({ text: 'noodles' })).toEqual(['pad see ew']);
    expect(names({ text: 'COCONUT thai' })).toEqual(['Green curry']);
    expect(names({ text: 'pizza' })).toEqual([]);
  });

  it('sorts four ways', () => {
    const names = (sort: typeof ALL_RECIPES.sort) => filterBook(book, { ...ALL_RECIPES, sort }).map((b) => b.recipe);
    expect(names('newest')).toEqual(['Green curry', 'pad see ew', 'Moussaka', 'Bibimbap']);
    expect(names('best')).toEqual(['Green curry', 'pad see ew', 'Bibimbap', 'Moussaka']);
    expect(names('most')[0]).toBe('pad see ew');
    expect(names('az')).toEqual(['Bibimbap', 'Green curry', 'Moussaka', 'pad see ew']);
  });
});
