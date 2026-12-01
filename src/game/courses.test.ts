// Course tags in the recipe book, and keeping non-dinners out of the envelope.
import { describe, expect, it } from 'vitest';
import { ALL_RECIPES, buildBook, dishKey, filterBook } from './book';
import { cleanCourses, coursesOf, isDinner } from './courses';
import type { Entry, SavedRecipe } from './types';

const entry = (recipe: string, cuisine: string): Entry => ({
  id: recipe, cuisine, recipe, chef: 'a', picker: 'b', wild: false, lifeline: null, link: '', card: null,
  cookedAt: '2026-11-01T00:00:00.000Z', photoPath: null, rating: null, note: '',
});
const saved = (recipe: string, cuisine: string): SavedRecipe => ({
  id: `s-${recipe}`, recipe, cuisine, link: '', card: null, note: '', addedBy: 'a', savedAt: '2026-11-02T00:00:00.000Z',
});

describe('course tags', () => {
  it('keeps known courses only, once each, in menu order', () => {
    expect(cleanCourses(['dessert', 'nope', 'appetizer', 'dessert'])).toEqual(['appetizer', 'dessert']);
    expect(cleanCourses('dessert')).toEqual([]);
  });

  it('counts a stamped dinner as an entrée until it is tagged', () => {
    expect(coursesOf({}, 'k', true)).toEqual(['entree']);
    expect(coursesOf({}, 'k', false)).toEqual([]);
    expect(coursesOf({ k: [] }, 'k', true)).toEqual([]);
    expect(coursesOf({ k: ['dessert'] }, 'k', true)).toEqual(['dessert']);
  });

  it('keeps appetizers, sides, desserts and drinks out of the envelope', () => {
    expect(isDinner([])).toBe(true);
    expect(isDinner(['entree', 'side'])).toBe(true);
    expect(isDinner(['dessert'])).toBe(false);
    expect(isDinner(['appetizer', 'drink'])).toBe(false);
  });

  it('filters the book by course', () => {
    const tags = { [dishKey('Italian', 'Tiramisu')]: ['dessert' as const] };
    const book = buildBook([entry('Lasagna', 'Italian')], [saved('Tiramisu', 'Italian'), saved('Bruschetta', 'Italian')], tags);
    const names = (course: '' | 'entree' | 'dessert') => filterBook(book, { ...ALL_RECIPES, course }).map((b) => b.recipe).sort();
    expect(names('dessert')).toEqual(['Tiramisu']);
    expect(names('entree')).toEqual(['Lasagna']);
    expect(names('')).toEqual(['Bruschetta', 'Lasagna', 'Tiramisu']);
  });
});
