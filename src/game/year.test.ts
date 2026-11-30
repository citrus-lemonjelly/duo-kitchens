// The year in the kitchen.
import { describe, expect, it } from 'vitest';
import type { Entry } from './types';
import { recapSeason, recapYear, yearInReview } from './year';

let n = 0;
const e = (cuisine: string, date: Date, more: Partial<Entry> = {}): Entry => ({
  id: `e${n++}`, cuisine, recipe: `${cuisine} dish`, chef: 'a', picker: 'b', cookedAt: date.toISOString(), wild: false,
  lifeline: null, photoPath: null, link: '', card: null, rating: null, note: '', ...more,
});

describe('year in the kitchen', () => {
  const entries = [
    e('Thai', new Date(2025, 5, 7)), // last year: not a first this year
    e('Thai', new Date(2026, 0, 10), { rating: 4 }),
    e('Korean', new Date(2026, 0, 17), { chef: 'b', wild: true, lifeline: 'Chopping', rating: 5 }),
    e('Greek', new Date(2026, 0, 24), { lifeline: 'Chopping', photoPath: 'x.jpg' }),
    e('Korean', new Date(2026, 2, 7), { chef: 'b', lifeline: 'Plating', rating: 5 }),
    e('Mexican', new Date(2027, 0, 2)), // next year
  ];
  const s = yearInReview(entries, 2026);

  it('counts the year', () => {
    expect(s.dinners).toBe(4);
    expect(s.cuisines).toBe(3);
    expect(s.firsts).toEqual(['Korean', 'Greek']);
    expect(s.favourite).toEqual({ cuisine: 'Korean', times: 2 });
    expect(s.byChef).toEqual({ a: 2, b: 2 });
    expect(s.wild).toBe(1);
    expect(s.lifelines).toBe(3);
    expect(s.topTask).toBe('Chopping');
    expect(s.photos).toBe(1);
    expect(s.months.slice(0, 3)).toEqual([3, 0, 1]);
  });

  it('finds the longest run of weekends and the best dinner', () => {
    expect(s.streak).toBe(3);
    expect(s.best?.cookedAt).toBe(new Date(2026, 2, 7).toISOString()); // a 5, the newer one
    expect(s.avgRating).toBe(4.7);
  });

  it('handles an empty year', () => {
    const z = yearInReview([], 2026);
    expect(z.dinners).toBe(0);
    expect(z.favourite).toBeNull();
    expect(z.best).toBeNull();
    expect(z.streak).toBe(0);
  });

  it('knows which year to show, and when', () => {
    expect(recapYear(new Date(2026, 11, 20))).toBe(2026);
    expect(recapYear(new Date(2027, 0, 5))).toBe(2026);
    expect(recapYear(new Date(2027, 0, 20))).toBe(2027);
    expect(recapSeason(new Date(2026, 11, 1))).toBe(true);
    expect(recapSeason(new Date(2026, 10, 29))).toBe(false);
  });
});
