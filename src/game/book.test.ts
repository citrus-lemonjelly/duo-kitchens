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

describe('the Want to try shelf', () => {
  const saved = (recipe: string, cuisine: string, day: number, more = {}) => ({
    id: `s${n++}`, recipe, cuisine, link: '', card: null, note: '', addedBy: 'b' as const, savedAt: new Date(2026, 1, day).toISOString(), ...more,
  });
  const entries = [e('Thai', 'Pad See Ew', 3, { rating: 4 })];
  const book = buildBook(entries, [
    saved('Chicken tagine', 'Moroccan', 2, { note: 'Saw it on TV', card: card(['preserved lemon']) }),
    saved('pad see ew', 'thai', 1, { card: card(['gai lan']) }),
  ]);

  it('gives saved recipes their own page, and joins one already cooked to its dish', () => {
    expect(book).toHaveLength(2);
    const tagine = book.find((b) => b.recipe === 'Chicken tagine')!;
    expect(tagine.times).toBe(0);
    expect(tagine.saved?.note).toBe('Saw it on TV');
    expect(tagine.last).toBe(new Date(2026, 1, 2).toISOString());
    const pse = book.find((b) => b.cuisine === 'Thai')!;
    expect(pse.times).toBe(1);
    expect(pse.saved).not.toBeNull();
    expect(pse.card?.ingredients).toEqual(['gai lan']); // the stamp had none, so the save's recipe fills in
  });

  it('filters by shelf, and paws only count cooked dishes', () => {
    const names = (q: Partial<typeof ALL_RECIPES>) => filterBook(book, { ...ALL_RECIPES, ...q }).map((b) => b.recipe);
    expect(names({ shelf: 'try' })).toEqual(['Chicken tagine']);
    expect(names({ shelf: 'cooked' })).toEqual(['Pad See Ew']);
    expect(names({ paws: 'unrated' })).toEqual([]);
    expect(names({ shelf: 'try', paws: '5' })).toEqual(['Chicken tagine']); // paws don't apply to the shelf
    expect(names({ text: 'preserved' })).toEqual(['Chicken tagine']);
    expect(names({ text: 'tv' })).toEqual(['Chicken tagine']);
  });
});
