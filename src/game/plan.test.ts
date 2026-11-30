// Planning weeknight dinners: which nights can be planned, and what a plan must say.
import { describe, expect, it } from 'vitest';
import { cleanPlan, isEnvelopeNight, normalizePlan, parseDay } from './rules';

const today = '2026-11-30'; // a Monday
const plan = { day: '2026-12-02', recipe: '  Chicken  tacos ', cuisine: 'Mexican', link: '', card: null, cook: 'a' as const, note: '' };

describe('planning a dinner', () => {
  it('reads days', () => {
    expect(parseDay('2026-12-02')!.getDate()).toBe(2);
    expect(parseDay('2026-02-30')).toBeNull();
    expect(parseDay('tomorrow')).toBeNull();
    expect(isEnvelopeNight(parseDay('2026-12-05')!)).toBe(true); // Saturday
    expect(isEnvelopeNight(parseDay('2026-12-06')!)).toBe(true); // Sunday
    expect(isEnvelopeNight(parseDay('2026-12-04')!)).toBe(false); // Friday
  });

  it('plans tonight or a later weeknight, by either cook', () => {
    expect(cleanPlan(plan, today)).toMatchObject({ day: '2026-12-02', recipe: 'Chicken tacos', cook: 'a' });
    expect(cleanPlan({ ...plan, day: today, cook: 'both' }, today).cook).toBe('both');
    expect(cleanPlan({ ...plan, cook: 'b' }, today).cook).toBe('b');
  });

  it('keeps weekends for the envelope and says what is missing', () => {
    expect(() => cleanPlan({ ...plan, day: '2026-12-05' }, today)).toThrow(/envelope/);
    expect(() => cleanPlan({ ...plan, day: '2026-11-27' }, today)).toThrow(/passed/);
    expect(() => cleanPlan({ ...plan, day: '2027-06-01' }, today)).toThrow(/too far/);
    expect(() => cleanPlan({ ...plan, recipe: ' ' }, today)).toThrow(/name/);
    expect(() => cleanPlan({ ...plan, cook: undefined }, today)).toThrow(/cooking/);
    expect(() => cleanPlan({ ...plan, day: 'soon' }, today)).toThrow(/night/);
  });

  it('reads plans back, past ones included', () => {
    expect(normalizePlan({ ...plan, id: 'p1', day: '2025-01-06', addedBy: 'b', addedAt: 'x' })).toMatchObject({ id: 'p1', addedBy: 'b', recipe: 'Chicken tacos' });
    expect(normalizePlan({ ...plan, id: 'p1', day: 'nope' })).toBeNull();
  });
});
