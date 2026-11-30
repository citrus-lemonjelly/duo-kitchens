// The dinner calendar: days, the month grid, the month summary and "On this day".
import { describe, expect, it } from 'vitest';
import { byDay, dayKey, monthGrid, monthSummary, onThisDay, plansAhead } from './calendar';
import type { Entry } from './types';

// Local noon, so the day never shifts with the test machine's time zone.
const at = (y: number, m: number, d: number) => new Date(y, m, d, 12).toISOString();
const entry = (id: string, cuisine: string, recipe: string, cookedAt: string, over: Partial<Entry> = {}): Entry => ({
  id, cuisine, recipe, cookedAt, chef: 'a', picker: 'b', wild: false, lifeline: null, photoPath: null, link: '', card: null, rating: null, note: '', ...over,
});

describe('the dinner calendar', () => {
  it('lays a month out in Sunday-first weeks', () => {
    const g = monthGrid(2026, 10); // November 2026 starts on a Sunday
    expect(g[0]![0]).toEqual({ key: '2026-11-01', day: 1, inMonth: true });
    expect(g).toHaveLength(5);
    expect(g[4]![6]).toEqual({ key: '2026-12-05', day: 5, inMonth: false });
    const feb = monthGrid(2026, 1); // February 2026 starts on a Sunday too, and fills four weeks
    expect(feb).toHaveLength(4);
    expect(monthGrid(2026, 7)[0]![0]!.key).toBe('2026-07-26'); // August starts on a Saturday
  });

  it('groups stamps by day', () => {
    const m = byDay([entry('1', 'Thai', 'Pad thai', at(2026, 10, 7)), entry('2', 'Greek', 'Gyros', at(2026, 10, 7)), entry('3', 'Thai', 'Curry', at(2026, 10, 14))]);
    expect(m.get('2026-11-07')!.map((e) => e.id)).toHaveLength(2);
    expect(m.get(dayKey(new Date(2026, 10, 14)))![0]!.id).toBe('3');
  });

  it('adds up a month', () => {
    const all = [
      entry('0', 'Thai', 'Pad thai', at(2026, 9, 3)),
      entry('1', 'Thai', 'Pad thai', at(2026, 10, 1), { rating: 4 }),
      entry('2', 'Greek', 'Gyros', at(2026, 10, 8), { rating: 5, chef: 'b' }),
      entry('3', 'Thai', 'Green curry', at(2026, 10, 15), { rating: 5 }),
      entry('4', 'Peruvian', 'Lomo saltado', at(2026, 10, 22)),
    ];
    const s = monthSummary(all, 2026, 10);
    expect(s.dinners).toBe(4);
    expect(s.newCuisines).toEqual(['Greek', 'Peruvian']);
    expect(s.paws).toBe(4.7);
    expect(s.top!.id).toBe('3');
    expect(s.cooked).toEqual({ a: 3, b: 1 });
    expect(s.firsts).toEqual(['Gyros', 'Green curry', 'Lomo saltado']);
    expect(monthSummary(all, 2026, 11)).toMatchObject({ dinners: 0, paws: null, top: null, firsts: [] });
  });

  it('finds the plans for the week ahead', () => {
    const plans = [{ day: '2026-12-07' }, { day: '2026-11-30' }, { day: '2026-11-27' }, { day: '2026-12-04' }];
    expect(plansAhead(plans, new Date(2026, 10, 30, 20), 7).map((p) => p.day)).toEqual(['2026-11-30', '2026-12-04']);
  });

  it('finds dinners on this day in earlier years', () => {
    const all = [entry('1', 'Thai', 'Pad thai', at(2025, 10, 30)), entry('2', 'Greek', 'Gyros', at(2026, 10, 30)), entry('3', 'Thai', 'Curry', at(2024, 10, 30)), entry('4', 'X', 'Y', at(2025, 10, 29))];
    expect(onThisDay(all, new Date(2026, 10, 30, 9)).map((e) => e.id)).toEqual(['1', '3']);
  });
});
