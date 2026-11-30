// The weekly reminder rules the `remind` function uses.
import { describe, expect, it } from 'vitest';
import { localTime, reminderFor } from '../supabase/functions/_shared/remind';

// Thursday 3 Dec 2026, 6:30pm in Los Angeles is Friday 02:30 UTC.
const THU_6PM_LA = new Date(Date.UTC(2026, 11, 4, 2, 30));
const FRI_9AM_LA = new Date(Date.UTC(2026, 11, 4, 17, 15));
const LA = 'America/Los_Angeles';
const names = { a: 'Sam', b: 'Alex' };

describe('weekly reminders', () => {
  it("reads the phone's own time", () => {
    expect(localTime(THU_6PM_LA, LA)).toEqual({ day: 4, hour: 18 });
    expect(localTime(THU_6PM_LA, 'Europe/London')).toEqual({ day: 5, hour: 2 });
    expect(localTime(THU_6PM_LA, 'Not/AZone')).toBeNull();
  });

  it('reminds the picker on Thursday evening when nothing is sealed', () => {
    const g = { names, nextPicker: 'a', round: null };
    expect(reminderFor(THU_6PM_LA, LA, g, 'a', true)?.title).toBe('Your turn to pick');
    expect(reminderFor(THU_6PM_LA, LA, g, 'a', true)?.body).toContain('Alex');
    expect(reminderFor(THU_6PM_LA, LA, g, 'b', true)).toBeNull(); // not their pick
    expect(reminderFor(THU_6PM_LA, LA, g, 'a', false)).toBeNull(); // partner hasn't joined
    expect(reminderFor(THU_6PM_LA, 'Europe/London', g, 'a', true)).toBeNull(); // 2am there
    const sealed = { ...g, round: { status: 'sealed', picker: 'a', cook: 'b' } };
    expect(reminderFor(THU_6PM_LA, LA, sealed, 'a', true)).toBeNull();
  });

  it('tells the cook on Friday morning when a shopping list is shared', () => {
    const card = { ingredients: ['2 eggs'], steps: [] };
    const g = { names, nextPicker: 'a', round: { status: 'sealed', picker: 'a', cook: 'b', cuisine: 'Thai', shareList: true, card } };
    expect(reminderFor(FRI_9AM_LA, LA, g, 'b', true)?.body).toBe('Sam shared the shopping list for Thai night. The recipe is still sealed.');
    expect(reminderFor(FRI_9AM_LA, LA, g, 'a', true)).toBeNull();
    expect(reminderFor(FRI_9AM_LA, LA, { ...g, round: { ...g.round, shareList: false } }, 'b', true)).toBeNull();
    expect(reminderFor(FRI_9AM_LA, LA, { ...g, round: { ...g.round, status: 'opened' } }, 'b', true)).toBeNull();
  });
});
