// Sorts a pasted social post caption (Instagram, TikTok, YouTube...) into a recipe card.
// Captions are free text, so this looks for the usual shapes: an "Ingredients" heading,
// a "Method" or "How to" heading, bullets and numbered lines. Runs on the phone; no server.
import { LIMITS } from './rules';
import type { RecipeCard } from './types';

export interface SortedCaption {
  title: string;
  card: RecipeCard;
}

export const CAPTION_MAX = 5000;

// Leading emoji, bullets and dashes: "👉 ", "• ", "- ", "✅ ".
const LEAD = /^[\s\p{Extended_Pictographic}️‍•·▪▫◦►▶→\-*–—~>]+/u;
const NUMBERED = /^(?:step\s*)?\d{1,2}\s*[.):\-]\s*|^step\s*\d{1,2}\s*/i;
const ING_HEAD = /^(?:ingredients?|you(?:'|’)?ll need|you will need|what you(?:'|’)?ll need|what you need|shopping list)$/i;
const STEP_HEAD = /^(?:method|instructions?|directions?|steps?|preparation|prep|how to(?: make(?: it)?)?|to make|recipe)$/i;
const PROMO = /\b(?:follow|save this|save it|link in (?:my )?bio|tag a friend|share this|comment ["“']?|subscribe|turn on notifications)\b/i;
const QUANTITY = /^(?:\d|[½¼¾⅓⅔⅛]|a (?:pinch|handful|dash|splash|cup|can|few)|pinch|handful|dash|splash|salt|pepper)/i;

function bare(line: string): string {
  return line
    .replace(/(?:^|\s)[#@][\p{L}\p{N}_.]+/gu, ' ') // hashtags and @mentions
    .replace(LEAD, '')
    .replace(/[\s\p{Extended_Pictographic}️‍]+$/u, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** "Ingredients:", "INGREDIENTS 👇", "📝 Method" → the heading word, or "" if the line isn't a heading. */
function headingOf(line: string): 'ing' | 'steps' | '' {
  const w = bare(line).replace(/[:.\-–—!]+$/, '').trim();
  if (ING_HEAD.test(w)) return 'ing';
  if (STEP_HEAD.test(w)) return 'steps';
  return '';
}

const cap = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/** The recipe in a caption, or null if there's no sign of ingredients or steps. */
export function sortCaption(text: string, link = ''): SortedCaption | null {
  const lines = text.slice(0, CAPTION_MAX).split(/\r?\n/);
  const intro: string[] = [];
  const ingredients: string[] = [];
  const steps: string[] = [];
  let mode: 'intro' | 'ing' | 'steps' = 'intro';
  let sawHeading = false;

  for (const raw of lines) {
    if (!raw.trim()) continue;
    const head = headingOf(raw);
    if (head) {
      mode = head;
      sawHeading = true;
      continue;
    }
    if (PROMO.test(raw)) continue;
    if (/^\s*(?:https?:\/\/|www\.)\S+\s*$/i.test(raw)) continue; // a link on its own line is the post, not a step
    const numbered = NUMBERED.test(bare(raw));
    const line = bare(raw).replace(NUMBERED, '').trim();
    if (!line) continue;
    if (mode === 'ing') {
      // "For the sauce:" is a sub-heading; keep it so the cook knows which bowl.
      ingredients.push(line);
    } else if (mode === 'steps') {
      steps.push(line);
    } else if (!sawHeading && numbered) {
      steps.push(line); // no headings: numbered lines are steps...
    } else if (!sawHeading && QUANTITY.test(line) && intro.length) {
      ingredients.push(line); // ...and lines starting with an amount are ingredients
    } else {
      intro.push(line);
    }
  }

  if (!ingredients.length && !steps.length) return null;

  const first = intro[0] ?? '';
  const title = cap(first.split(/\s*[|!]\s*|\s+[-–—]\s+|\s*\p{Extended_Pictographic}/u)[0]?.replace(/[.,:;]+$/, '').trim() ?? '', LIMITS.recipe);
  const all = intro.join(' ');
  const mins = /(\d{1,3})\s*(?:-|to)?\s*(?:min|mins|minutes)\b/i.exec(all);
  const hours = /(\d)\s*(?:h|hr|hrs|hours?)\b/i.exec(all);
  const serves = /\b(?:serves|servings?|feeds)\s*:?\s*(\d{1,2}(?:\s*[-–]\s*\d{1,2})?)/i.exec(text);
  let site = '';
  try {
    site = link ? new URL(link).hostname.replace(/^www\.|^m\./, '') : '';
  } catch {
    site = '';
  }

  return {
    title,
    card: {
      ingredients: ingredients.slice(0, LIMITS.cardItems).map((s) => cap(s, LIMITS.ingredient)),
      steps: steps.slice(0, LIMITS.cardItems).map((s) => cap(s, LIMITS.step)),
      minutes: mins ? Number(mins[1]) || null : hours ? Number(hours[1]) * 60 : null,
      serves: serves ? serves[1]!.replace(/\s+/g, '') : '',
      site: cap(site, LIMITS.site),
    },
  };
}

/** Links to video posts get "Watch the video" instead of "Open the recipe". */
export function isVideoLink(link: string): boolean {
  try {
    const h = new URL(link).hostname.toLowerCase();
    return /(^|\.)(instagram\.com|tiktok\.com|youtube\.com|youtu\.be|facebook\.com|fb\.watch|threads\.net)$/.test(h);
  } catch {
    return false;
  }
}

/** Instagram posts and reels, and TikTok videos: the reader can bring their caption in from just the link. */
export function readsCaption(link: string): boolean {
  try {
    const u = new URL(link.trim());
    const parts = u.pathname.split('/').filter(Boolean);
    if (/^(?:vm|vt)\.tiktok\.com$/i.test(u.hostname)) return /^[A-Za-z0-9_-]{5,20}$/.test(parts[0] ?? '');
    if (/^(?:www\.|m\.)?tiktok\.com$/i.test(u.hostname)) {
      if (parts[0] === 't') return /^[A-Za-z0-9_-]{5,20}$/.test(parts[1] ?? '');
      const at = parts.indexOf('video');
      return at >= 0 && /^\d{8,25}$/.test(parts[at + 1] ?? '');
    }
    if (!/^(?:www\.|m\.)?instagram\.com$/i.test(u.hostname)) return false;
    const at = parts.findIndex((p) => ['p', 'reel', 'reels', 'tv'].includes(p));
    return at >= 0 && /^[A-Za-z0-9_-]{5,40}$/.test(parts[at + 1] ?? '');
  } catch {
    return false;
  }
}

/** The reader brought a post's caption in, but there were no ingredients or steps in it to sort. */
export class CaptionOnly extends Error {
  readonly caption: string;
  constructor(caption: string) {
    super("Here's the post's caption, but it doesn't list ingredients or steps. Add what's missing, or write the recipe in the notes.");
    this.caption = caption;
  }
}
