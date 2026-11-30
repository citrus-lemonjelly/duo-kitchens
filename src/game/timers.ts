// Spots cooking times in a recipe step ("Simmer for 20-25 minutes", "bake 1 hour") so the
// cook can start a timer with one tap. A range uses the shorter time, so you check early.

export interface StepTimer {
  /** What the button says, like "25 min" or "1 hr 30 min". */
  label: string;
  seconds: number;
}

const UNIT = String.raw`(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b`;
const NUM = String.raw`(\d+(?:[.,]\d+)?|½|an?|one|two|three|four|five|ten|fifteen|twenty|thirty|forty-five)`;
// "1 hour 30 minutes", "1 1/2 hours", "20-25 minutes", "20 to 25 min", "45 seconds".
const TIME = new RegExp(
  String.raw`\b${NUM}(?:\s+(?:and\s+)?(?:a\s+)?(half|1/2|½))?(?:\s*(?:-|–|to)\s*\d+(?:[.,]\d+)?)?\s*${UNIT}(?:\s*(?:and\s*)?(\d+)\s*(minutes?|mins?|m)\b)?`,
  'gi',
);

const WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30, 'forty-five': 45, '½': 0.5,
};

function amount(s: string): number {
  const w = WORDS[s.toLowerCase()];
  if (w !== undefined) return w;
  return Number(s.replace(',', '.'));
}

/** "1 hr 30 min", "25 min", "45 sec". */
export function timerLabel(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h && m) return `${h} hr ${m} min`;
  if (h) return `${h} hr`;
  if (m && s) return `${m} min ${s} sec`;
  if (m) return `${m} min`;
  return `${s} sec`;
}

/** "12:05" or "1:02:05", for a running timer. */
export function clock(seconds: number): string {
  const t = Math.max(0, Math.ceil(seconds));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** The cooking times in one step, in order, without repeats. At most three. */
export function timersIn(step: string): StepTimer[] {
  const out: StepTimer[] = [];
  for (const m of step.matchAll(TIME)) {
    const [, num, half, unit, extraNum] = m;
    if (!num || !unit) continue;
    const u = unit.toLowerCase();
    // A lone "m" or "s" is too easy to misread ("2 s" in "2 slices" won't match, but "350 F 2 m" might).
    if ((u === 'm' || u === 's' || u === 'h') && !/^\d/.test(num)) continue;
    let n = amount(num);
    if (half) n += 0.5;
    if (!Number.isFinite(n) || n <= 0) continue;
    const per = u.startsWith('h') ? 3600 : u.startsWith('m') ? 60 : 1;
    let seconds = Math.round(n * per);
    if (extraNum && per === 3600) seconds += Number(extraNum) * 60;
    if (seconds < 10 || seconds > 24 * 3600) continue;
    if (out.some((t) => t.seconds === seconds)) continue;
    out.push({ label: timerLabel(seconds), seconds });
    if (out.length === 3) break;
  }
  return out;
}
