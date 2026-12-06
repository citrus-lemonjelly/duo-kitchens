// Tidying a recipe: takes out the chatter that comes along with captions and web pages ("follow me
// for more", hashtags, discount codes) and leaves the cooking. It only drops a line or a sentence
// it's sure about: "follow the package directions" and "save the pasta water" stay.
import { cleanCard } from './rules';
import type { RecipeCard } from './types';

const CHATTER: RegExp[] = [
  /\bfollow (?:me|us|along|for|@|my|our)/i,
  /^follow\b(?!.*\b(?:package|packet|box|directions|instructions|recipe|steps?)\b)/i,
  /\bsave (?:this|it) (?:recipe|post|video|reel|one|for later|for (?:your|when))/i,
  /^save (?:this|it)[.!]*$/i,
  /\blink (?:is )?in (?:my |the |our )?(?:bio|profile|comments?)\b/i,
  /\btag (?:a|your|someone|me|us|that)\b/i,
  /\bshare (?:this|it) (?:recipe|post|video|reel|with (?:a friend|your friends?|someone|friends|family))/i,
  /\bcomment ["“'‘]|\b(?:comment|let me know|drop .{0,20}) (?:down )?(?:below|in the comments)|\bin the comments\b/i,
  /\bsubscribe\b|\bturn on (?:post )?notifications\b|\blike and (?:share|save|follow)\b/i,
  /\b(?:use|with) (?:my )?(?:discount |promo )?code\b|\bdiscount code\b|\b\d+% off\b|\baffiliate\b|\bsponsored\b|\bpaid partnership\b|#ad\b|\bgifted by\b/i,
  /\b(?:full|printable) recipe (?:on|at|in|is|below|here|link)\b|\brecipe (?:below|in (?:the )?(?:caption|description))\b/i,
  /\bDM me\b|\bmy (?:new )?(?:cookbook|e-?book|newsletter)\b|\bwatch (?:the )?(?:full )?(?:video|reel) (?:above|below|for|until)\b/i,
  /^(?:calories|macros?|nutrition(?:al)?(?: (?:info(?:rmation)?|facts))?|per serving)\b/i,
  /^\d+\s*(?:calories|kcal|cals?)\b/i,
];

/** A line or sentence that isn't part of the cooking. */
export function isChatter(line: string): boolean {
  const t = line.trim();
  return CHATTER.some((re) => re.test(t));
}

const EDGE = /^[\s\p{Extended_Pictographic}️‍•·▪▫◦►▶→▢☐✓✔\-*–—~>]+|[\s\p{Extended_Pictographic}️‍👇]+$/gu;

/** One line without its bullets, emoji, hashtags and mentions. */
function plain(line: string): string {
  return line
    .replace(/(?:^|\s)[#@][\p{L}\p{N}_.]*\p{L}[\p{L}\p{N}_.]*/gu, ' ')
    .replace(/\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*/gu, (m) => (/[\d©®™]/.test(m) ? m : ' '))
    .replace(EDGE, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

function tidyStep(step: string): string {
  const s = plain(step).replace(/^(?:step\s*)?\d{1,2}\s*[.):]\s+(?=\D)/i, '');
  const sentences = s.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)|[^.!?]+[.!?]+/g) ?? [s];
  const kept = sentences.filter((x) => !isChatter(x));
  if (kept.length === sentences.length) return s;
  return kept.join('').replace(/\s+/g, ' ').trim();
}

/** "1. Boil the pasta. 2. Drain it." on one line becomes two steps. */
function splitNumbered(step: string): string[] {
  const marks = [...step.matchAll(/(?:^|\s)(\d{1,2})[.)]\s+(?=[A-Z])/g)];
  if (marks.length < 2 || marks.some((m, i) => Number(m[1]) !== Number(marks[0]![1]) + i)) return [step];
  const starts = marks.map((m) => m.index);
  const parts = starts.map((at, i) => step.slice(at, starts[i + 1] ?? step.length));
  const before = step.slice(0, starts[0]).trim();
  return [...(before ? [before] : []), ...parts];
}

const once = (list: string[]) => list.filter((x, i) => x && x.toLowerCase() !== list[i - 1]?.toLowerCase());

/** A list without its chatter. `gone` has the lines that go completely; `removed` also counts sentences cut from a line. */
export function tidyLines(lines: string[], kind: 'ingredients' | 'steps'): { lines: string[]; gone: number[]; removed: number } {
  const gone: number[] = [];
  let removed = 0;
  const kept = lines.flatMap((line, i) => {
    const parts = kind === 'steps' ? splitNumbered(line) : [line];
    const out = parts.map((l) => {
      const p = kind === 'steps' ? tidyStep(l) : plain(l);
      if (!p || isChatter(p)) {
        removed++;
        return '';
      }
      if (p.length < plain(l).length - 6) removed++;
      return p;
    }).filter(Boolean);
    if (!out.length) gone.push(i);
    return out;
  });
  return { lines: once(kept), gone, removed };
}

/** The recipe without the chatter. */
export function tidyCard(card: RecipeCard): { card: RecipeCard; removed: number } {
  const ing = tidyLines(card.ingredients, 'ingredients');
  const st = tidyLines(card.steps, 'steps');
  const next: RecipeCard = { ...card, ingredients: ing.lines, steps: st.lines };
  return { card: carryUses(card, next), removed: ing.removed + st.removed };
}

/** Pasted text as lines. */
export const linesOf = (text: string) => text.split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);

export type CardPatch = Partial<{ ingredients: string[]; steps: string[]; notes: string[]; serves: string; minutes: string }>;

/** A recipe with part of it changed, keeping each step's hand-picked ingredients where they still apply. Null with nothing to cook. */
export function patchCard(old: RecipeCard | null, patch: CardPatch): RecipeCard | null {
  const next = cleanCard({ ingredients: [], steps: [], minutes: null, serves: '', site: '', ...old, ...patch, uses: undefined });
  return next && old ? carryUses(old, next) : next;
}

/**
 * A recipe brought in again from its link: the fresh ingredients and steps, your own notes kept (plus any new
 * tips), and a step's hand-picked ingredients kept only where both lines are still word for word the same.
 */
export function reimportCard(old: RecipeCard, fresh: RecipeCard): RecipeCard | null {
  const mine = old.notes ?? [];
  const notes = [...mine, ...(fresh.notes ?? []).filter((n) => !mine.some((o) => o.toLowerCase() === n.toLowerCase()))];
  const next = cleanCard({
    ...fresh,
    minutes: fresh.minutes ?? old.minutes,
    serves: fresh.serves || old.serves,
    site: fresh.site || old.site,
    source: fresh.source || old.source,
    notes,
    uses: undefined,
  });
  if (!next || !old.uses) return next;
  const uses: Record<string, number[]> = {};
  for (const [k, list] of Object.entries(old.uses)) {
    const at = next.steps.indexOf(old.steps[Number(k)] ?? '\u0000');
    const picks = list.map((i) => next.ingredients.indexOf(old.ingredients[i] ?? '\u0000')).filter((i) => i >= 0);
    if (at >= 0 && picks.length) uses[at] = picks;
  }
  return Object.keys(uses).length ? { ...next, uses } : next;
}

export type ListKind = 'ingredients' | 'steps';
export interface Lists { ingredients: string[]; steps: string[] }

/**
 * A line moved to the other list: a step that landed in the ingredients goes to the top of the steps (it's
 * usually the first thing to do), and an ingredient found among the steps goes to the end of the ingredients.
 * `rest` is the list it came from, without it.
 */
export function moveLine(lists: Lists, from: ListKind, line: string, rest: string[]): Lists {
  return from === 'ingredients'
    ? { ingredients: rest, steps: [line, ...lists.steps] }
    : { ingredients: [...lists.ingredients, line], steps: rest };
}

/** Moves the step fixes onto a changed recipe: a fix stays with its step, and follows its ingredients. */
export function carryUses(old: RecipeCard, next: RecipeCard): RecipeCard {
  const { uses: _drop, ...rest } = next;
  if (!old.uses) return rest;
  // Same number of lines means the words changed, not the order, unless the exact line is elsewhere.
  const move = (from: string[], to: string[]) => from.map((line, i) => {
    const exact = to.indexOf(line);
    return exact >= 0 ? exact : from.length === to.length ? i : -1;
  });
  const ing = move(old.ingredients, next.ingredients);
  const st = move(old.steps, next.steps);
  const uses: Record<string, number[]> = {};
  for (const [k, list] of Object.entries(old.uses)) {
    const at = st[Number(k)] ?? -1;
    if (at >= 0) uses[at] = list.map((i) => ing[i] ?? -1).filter((i) => i >= 0);
  }
  return Object.keys(uses).length ? { ...rest, uses } : rest;
}
