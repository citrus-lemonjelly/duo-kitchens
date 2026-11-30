// Who gets a weekly reminder, and what it says. Pure, so it can be tested without a server.
//   Thursday 6pm (the phone's own time zone): it's your turn to pick and nothing is sealed yet.
//   Friday 9am: an envelope for you is sealed with a shared shopping list.

export type Slot = 'a' | 'b';

export interface Reminder {
  title: string;
  body: string;
  tag: string;
}

/** The weekday (0 = Sunday) and hour where the phone is, or null for a time zone we can't read. */
export function localTime(now: Date, tz: string): { day: number; hour: number } | null {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(now);
    const wd = parts.find((p) => p.type === 'weekday')?.value ?? '';
    const hour = Number(parts.find((p) => p.type === 'hour')?.value);
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(wd);
    return day < 0 || !Number.isFinite(hour) ? null : { day, hour };
  } catch {
    return null;
  }
}

const clip = (v: unknown, n: number) => String(v ?? '').slice(0, n);

/**
 * The reminder for one phone right now, or null. `game` is the kitchen's saved state, `slot` is the
 * phone owner's place in it, and `partnered` is false until both cooks have joined.
 */
// deno-lint-ignore no-explicit-any
export function reminderFor(now: Date, tz: string, game: any, slot: Slot, partnered: boolean): Reminder | null {
  const t = localTime(now, tz);
  if (!t || !partnered || !game || typeof game !== 'object') return null;
  const names = game.names ?? {};
  const partner = clip(names[slot === 'a' ? 'b' : 'a'] || 'Your partner', 24);
  const r = game.round ?? null;

  if (t.day === 4 && t.hour === 18 && !r && game.nextPicker === slot) {
    return { title: 'Your turn to pick', body: `${partner} is waiting to find out what they're cooking this weekend.`, tag: 'duo-remind' };
  }
  const shared = r && r.status === 'sealed' && r.cook === slot && r.shareList === true && Array.isArray(r.card?.ingredients) && r.card.ingredients.length > 0;
  if (t.day === 5 && t.hour === 9 && shared) {
    return { title: 'Your shopping list is here', body: `${partner} shared the shopping list for ${clip(r.cuisine, 40)} night. The recipe is still sealed.`, tag: 'duo-shop' };
  }
  return null;
}
