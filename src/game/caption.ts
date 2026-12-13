// Sorts a social post caption (Instagram, TikTok, YouTube...) into a recipe card.
// Captions are free text, so this reads them the way a person would: headings like "Ingredients"
// or "How to make it 👇" (with emoji, extra words or the list on the same line), amounts and
// units for ingredients, cooking words and numbers for steps, and tips or stories for the notes.
// Runs on the phone; no server.
import { LIMITS } from './rules';
import { isChatter, tidyCard } from './tidy';
import type { RecipeCard } from './types';

export interface SortedCaption {
  title: string;
  card: RecipeCard;
  /** Some lines were placed by how they read, with no heading to go by: worth a look. */
  unsure: boolean;
}

export const CAPTION_MAX = 5000;

// ---------- reading a line ----------

// Leading emoji, bullets and dashes: "👉 ", "• ", "- ", "✅ ", "▪️ ".
const LEAD = /^[\s\p{Extended_Pictographic}\p{So}️‍•·▪▫◦●○►▶→⇒➜➔➡\-*–—~>+»✓✔☐▢]+/u;
const EMOJI_RUN = '(?:\\p{Extended_Pictographic}[\\uFE0F\\u200D\\p{Extended_Pictographic}]*[ \\t]*)+';
// "1.", "2)", "3 -", "Step 4:", "(5)". Not "1.5 cups" or "2-3 cloves".
const NUMBERED = /^(?:step\s*\d{1,2}\b\s*[.):\-–]?|\(\d{1,2}\)|\d{1,2}\s*(?:[.)](?!\d)|[:\-–](?!\s*\d)))\s*/i;

const FRAC = '½¼¾⅓⅔⅛⅜⅝⅞';
const UNITS =
  'g|gr|grams?|kg|mg|ml|mls|cl|dl|l|lt|lit(?:er|re)s?|millilit(?:er|re)s?|oz|ounces?|lbs?|pounds?|cups?|c|tbsps?|tbs|tbl|tablespoons?|tsps?|teaspoons?|' +
  'cloves?|cans?|tins?|jars?|packs?|packets?|pkgs?|bags?|sticks?|slices?|pieces?|pcs|bunch(?:es)?|handfuls?|pinch(?:es)?|dash(?:es)?|sprigs?|stalks?|' +
  'heads?|knobs?|sheets?|fillets?|breasts?|thighs?|large|medium|small|big|whole|x';
// The start of an ingredient: "2 eggs", "½ cup", "a pinch of", "Handful spinach", "Salt & pepper", "Juice of 1 lemon".
const AMOUNT = new RegExp(
  `^(?:[\\d${FRAC}]|(?:a|an|one|two|three|four|five|six|half|some|a few|few|a couple(?: of)?)\\s+(?:${UNITS}|bit|little|of)\\b|` +
    '(?:a\\s+)?(?:pinch|handful|dash|splash|drizzle|knob|sprinkle|squeeze|bunch|glug)\\b|(?:juice|zest) of\\b|salt\\b|pepper\\b|(?:olive |vegetable |sesame )?oil\\b)',
  'i',
);
// Numbers that aren't amounts: "5 minute dinner", "3 ingredient cookies", "400 calories".
const NOT_AMOUNT = /^(?:about |around |~)?\d+(?:\s*(?:-|to)\s*\d+)?\s*-?\s*(?:min(?:ute)?s?|hours?|hrs?|h|seconds?|secs?|days?|ingredients?|calories|cals?|kcal|people|persons|servings?|portions?|ways?|steps?|recipes?|times?)\b/i;
const UNIT_IN = new RegExp(`\\d\\s*(?:${UNITS})\\b|[${FRAC}]`, 'i');
const TO_TASTE = /\b(?:to taste|to serve|for serving|for garnish|to garnish|for frying|for drizzling|for dusting|for topping)\b/i;
// How steps start: "Add", "Preheat", "Once it's boiling", "In a bowl".
const VERB =
  /^(?:add|air[ -]?fry|allow|arrange|assemble|bake|baste|beat|blanch|blend|blitz|boil|braise|bring|broil|brush|char|check|chill|chop|coat|combine|cook|cool|cover|crack|crush|cut|deglaze|dice|dip|divide|drain|drizzle|drop|dust|fill|finish|flip|fold|form|fry|garnish|grab|grate|grease|grill|heat|keep|knead|layer|leave|let|line|load|lower|make|marinate|mash|massage|melt|microwave|mince|mix|move|pat|peel|pierce|place|plate|poach|pop|pour|preheat|prep|prepare|press|pulse|pur[eé]e|put|reduce|refrigerate|reheat|remove|repeat|rest|return|rinse|roast|roll|rub|saut[eé]|scatter|scoop|scrape|scramble|sear|season|serve|set|shake|shape|shred|sift|simmer|skewer|slice|slide|smash|soak|spoon|spray|spread|sprinkle|squeeze|start|steam|stir|strain|stuff|swirl|take|taste|thread|throw|toast|top|toss|transfer|turn|use|whisk|wipe|wrap|once|meanwhile|next|then|now|finally|after|before|while|when|lastly|first|in a|in the|into|using|you can|carefully|gently|slowly)\b/i;
// Serving and timing lines: "Serves 2 | Prep 5 min", "Cook time: 20 mins", "⏱ 30 minutes".
const META = /^(?:serves|servings?|serving size|makes|yields?|portions?|prep(?:aration)?(?: time)?|cook(?:ing)?(?: time)?|bak(?:e|ing) time|total(?: time)?|time|ready in|active time)\s*[:\-–=]?\s*(?:about |approx\.? |~|under |less than )?\d/i;
const TIME_ONLY = /^(?:about |~)?\d+(?:\s*(?:-|to)\s*\d+)?\s*(?:mins?|minutes?|hrs?|hours?)\b[^.]{0,20}$/i;
// "Note: you can use tofu", "Tip - freeze the rest", "PS ..."
const NOTE_LINE = /^(?:notes?|tips?|pro tip|top tip|chef(?:'|’)?s tip|p\.?\s?s\.?|storage|to store|leftovers|make ahead|swaps?|substitutions?)\s*[:\-–]\s*(.+)$/i;
// Sign-offs after the recipe: "Enjoy! 💛", "Let me know if you try it".
const SIGNOFF = /^(?:enjoy|bon app[eé]tit|happy (?:cooking|baking|eating)|hope you (?:love|enjoy|like)|you(?:'|’)?ll (?:love|thank)|so (?:good|yummy|easy|delicious|tasty)|yum+|(?:and )?that(?:'|’)?s it|done|voil[aà]|xx+|love,?|let me know|trust me|thank me later|you need to try)\b/i;
// "Recipe by @someone", "🎥: @someone", "Inspired by @someone".
const CREDIT = /^(?:(?:full |original )?recipe|video|credits?|cr|photo(?:graphy)?|filmed|edited|inspo|inspired|via|by|from|thanks|shout ?out|music|song|audio)\b.{0,25}$|^[:\-–]*$/i;
// Prep words that belong to the ingredient before them: "1 onion, diced".
const PREP = /^(?:finely |roughly |thinly |freshly |lightly )?(?:chopped|diced|minced|sliced|grated|melted|softened|peeled|crushed|cubed|halved|quartered|drained|rinsed|beaten|shredded|torn|juiced|zested|divided|optional|to taste|to serve|room temp(?:erature)?|at room temp(?:erature)?|plus (?:extra|more)|or (?:more|less|to taste)|cooked|uncooked|deseeded|trimmed|packed|sifted|cut into|cold|warm|hot|boiling|dried|ground|drained and rinsed)\b/i;

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** One line without its bullets, emoji, hashtags and mentions. */
function bare(line: string): string {
  return line
    .replace(/(?:^|\s)[#@][\p{L}\p{N}_.]+/gu, ' ')
    .replace(LEAD, '')
    .replace(/[\s\p{Extended_Pictographic}️‍*_~]+$/u, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function ingLike(l: string): boolean {
  if (NOT_AMOUNT.test(l)) return false;
  return AMOUNT.test(l) || (!VERB.test(l) && (TO_TASTE.test(l) || (words(l) <= 7 && UNIT_IN.test(l))));
}

/** A line that reads as a cooking step even inside an ingredient list. */
function stepLike(l: string): boolean {
  if (AMOUNT.test(l)) return false;
  return (VERB.test(l) && words(l) >= 3) || (words(l) >= 12 && /[.!]$/.test(l)) || (l.match(/[.!](?:\s|$)/g)?.length ?? 0) >= 2;
}

const weakIng = (l: string) => words(l) <= 6 && !/[.!?]$/.test(l) && !VERB.test(l);

/** "For the sauce:", "Sauce:", "For serving" — a group name inside the ingredients. */
const isSubhead = (l: string) => !/\d/.test(l) && words(l) <= 5 && !VERB.test(l) && !/[.!?]$/.test(l) && (/:$/.test(l) || /^for (?:the |your |a )?\p{L}/iu.test(l));
const label = (l: string) => `${l[0]!.toUpperCase()}${l.slice(1).replace(/\s*:?\s*$/, '')}:`;

// ---------- headings ----------

const ING_KEY = /\b(?:ingredients?|ingredientes|you(?:'|’)?ll need|you will need|what you need|you need|shopping list|grocery list)\b/i;
const STEP_KEY = /\b(?:method|instructions?|directions?|steps?|preparation|procedure|assembly|how to make(?: it| them| this)?|how to|how i made (?:it|this|them)|let(?:'|’)?s make (?:it|them)|let(?:'|’)?s cook|to make)\b/i;
const NOTE_HEAD = /^(?:notes?|tips?(?: (?:&|and) tricks)?|pro tips?|top tips?|chef(?:'|’)?s (?:tips?|notes?)|recipe notes?|storage|storing|to store|leftovers|make ahead|substitutions?|swaps?|serving suggestions?|variations?)$/i;
const RECIPE_HEAD = /^(?:the )?(?:full )?recipe(?: below| here)?$/i;
const FILLER = /\b(?:the|here(?:'|’)?s|heres|here|are|is|below|it|this|these|them|to|make|making|list|needed|need|you(?:'|’)?ll|you|what|following|full|simple|easy|all|of|and|i|used|we|my|our)\b/gi;

interface Heading {
  kind: 'ing' | 'steps' | 'notes' | 'recipe';
  /** What came after the colon: "Ingredients: 2 eggs, 1 cup flour". */
  rest: string;
  /** A group name: "Sauce ingredients" → "For the sauce:". */
  sub: string;
}

/** "Ingredients:", "INGREDIENTS (serves 2) 👇", "Sauce ingredients", "How to make it:", "Tips" — or null. */
function headingOf(b: string): Heading | null {
  if (!b || NUMBERED.test(b) || META.test(b)) return null;
  const m = /^([^:：]{1,45})[:：]\s*(.*)$/.exec(b);
  const head = (m ? m[1]! : b).replace(/\([^)]*\)/g, ' ').replace(/[.\-–—!]+$/, '').replace(/\s+/g, ' ').trim();
  const rest = m ? m[2]!.trim() : '';
  if (!head || head.length > 45 || words(head) > 7) return null;
  if (!m && b.length > 50) return null;
  if (NOTE_HEAD.test(head)) return { kind: 'notes', rest, sub: '' };
  if (RECIPE_HEAD.test(head)) return { kind: 'recipe', rest, sub: '' };
  if (/^prep$/i.test(head)) return { kind: 'steps', rest, sub: '' };
  if (VERB.test(head)) return null; // "Mix the dry ingredients: ..." is a step
  const key = ING_KEY.exec(head) ?? STEP_KEY.exec(head);
  if (!key) return null;
  const kind = ING_KEY.test(key[0]) ? 'ing' : 'steps';
  const atStart = key.index === 0;
  const atEnd = key.index + key[0].length === head.length;
  if (!atStart && !atEnd) return null;
  const left = (head.slice(0, key.index) + ' ' + head.slice(key.index + key[0].length)).replace(/\s+/g, ' ').trim();
  const core = left.replace(FILLER, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (!core) return { kind, rest, sub: '' };
  // "Ingredients for 4", "Ingredients for 2 people": servings, not a group.
  if (/\d/.test(left)) return /^for\b/i.test(left) ? { kind, rest, sub: '' } : null;
  if (/^for\b/i.test(left) && words(left) <= 5) return { kind, rest, sub: label(left) };
  if (atEnd && !atStart && words(left) <= 2) return { kind, rest, sub: `For the ${left.toLowerCase()}:` };
  return null; // "How to make crispy tofu" is a title
}

// ---------- splitting ----------

/** "1 banana, 2 eggs, 1 onion, diced" → each ingredient on its own. "1,5 kg" stays whole. */
function listOf(text: string, always: boolean): string[] {
  const parts = text.split(/\s*(?:;|,(?!\d)|\s[•|]\s)\s*/).map((p) => p.trim()).filter(Boolean);
  if (!always && parts.filter((p) => AMOUNT.test(p)).length < 2) return [text];
  const out: string[] = [];
  for (const p of parts) {
    if (out.length && PREP.test(p)) out[out.length - 1] += `, ${p}`;
    else out.push(p);
  }
  return out.map((p) => p.replace(/\.$/, ''));
}

const ABBR = /\b(?:approx|tsp|tbsp|tbs|oz|lbs?|e\.g|i\.e|vs|no|pkg|qt|pt|fl)\.$/i;

/** Sentences, with very short ones ("Set aside.") kept with the one before. */
function sentencesOf(text: string): string[] {
  const out: string[] = [];
  for (const p of text.split(/(?<=[.!?])\s+(?=[\p{L}\d“"(])/u)) {
    const prev = out[out.length - 1];
    if (prev && (ABBR.test(prev) || p.length < 18)) out[out.length - 1] = `${prev} ${p}`;
    else out.push(p);
  }
  return out;
}

/** A long paragraph of method becomes a few steps of two or three sentences each. */
export function splitLongStep(step: string): string[] {
  const s = step.trim();
  if (s.length <= 240) return [s];
  const marked = s.split(/\s+(?=step\s*\d{1,2}\b)/i);
  if (marked.length >= 2) return marked;
  const parts = sentencesOf(s);
  if (parts.length < 3) return [s];
  const out: string[] = [];
  let cur = '';
  for (const p of parts) {
    cur = cur ? `${cur} ${p}` : p;
    if (cur.length >= 140) {
      out.push(cur);
      cur = '';
    }
  }
  if (cur) {
    if (out.length && cur.length < 40) out[out.length - 1] += ` ${cur}`;
    else out.push(cur);
  }
  return out;
}

// After a sentence or an emoji, any case will do: "one pan gnocchi!! ingredients: ..."
const INLINE_HEAD_ANY = /([.!?)\]\p{Extended_Pictographic}️])[ \t]+(?=(?:ingredients?|method|instructions|directions|steps|how to make(?: it)?|you(?:'|’)?ll need)[ \t]*[:：])/giu;
const INLINE_HEAD = /([^\s])[ \t]+(?=(?:Ingredients?|INGREDIENTS?|Method|METHOD|Instructions|INSTRUCTIONS|Directions|DIRECTIONS|Steps|STEPS|How to make(?: it)?|HOW TO MAKE(?: IT)?|You(?:'|’)?ll need|YOU(?:'|’)?LL NEED)[ \t]*[:：])/gu;

/** The caption as lines, with the things that hide lines (spacers, fancy fonts, run-on text) sorted out. */
function linesOfCaption(text: string): string[] {
  const t = text
    .slice(0, CAPTION_MAX)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u{1D400}-\u{1D7FF}]/gu, (c) => c.normalize('NFKC')) // 𝗜𝗡𝗚𝗥𝗘𝗗𝗜𝗘𝗡𝗧𝗦
    .replace(/[​‌⁠﻿­]/g, '')
    .replace(/[ ⠀ㅤᅟᅠ -   　]/g, ' ') // blank-line tricks
    .replace(/🔟/gu, '10⃣')
    .replace(/((?:\d️?⃣)+)[ \t]*(?=\p{L})/gu, (_, k: string) => `${k.replace(/[️⃣]/g, '')}. `) // 1️⃣ Boil
    .replace(/(\d)️?⃣/g, '$1')
    .replace(INLINE_HEAD, '$1\n')
    .replace(INLINE_HEAD_ANY, '$1\n');
  const out: string[] = [];
  for (const line of t.split('\n')) {
    let l = line;
    // "🍗 150g chicken 🧀 30g cheese" or "• salt • pepper": one item each.
    if ((l.match(new RegExp(`${EMOJI_RUN}(?=[\\d${FRAC}])`, 'gu'))?.length ?? 0) >= 2) {
      l = l.replace(new RegExp(`[ \\t]*(${EMOJI_RUN})(?=[\\p{L}\\d${FRAC}])`, 'gu'), '\n$1');
    } else if ((l.match(/[•▪◦●✔✅☑]/gu)?.length ?? 0) >= 2) {
      l = l.replace(/[ \t]*([•▪◦●✔✅☑])/gu, '\n$1');
    }
    // "1. Toast the tortilla 2. Fill and roll": one step each.
    for (const part of l.split('\n')) {
      const marks = [...part.matchAll(/(?:^|\s)(\d{1,2})[.)]\s+(?=[A-Z])/g)];
      if (marks.length >= 2 && marks.every((m, i) => Number(m[1]) === Number(marks[0]![1]) + i)) {
        const at = marks.map((m) => m.index! + (m[0].startsWith(' ') || m[0].startsWith('\t') ? 1 : 0));
        if (at[0]! > 0) out.push(part.slice(0, at[0]));
        at.forEach((a, i) => out.push(part.slice(a, at[i + 1] ?? part.length)));
      } else out.push(part);
    }
  }
  return out;
}

// ---------- the title, times and servings ----------

const tidyTitle = (s: string) => {
  const t = s
    .replace(/\s*(?:https?:\/\/|www\.)\S+/gi, '') // a link shared along with the caption
    .replace(/^(?:day|episode|ep|part|no\.?|#)\s*\d+\s*(?:of [^:|\-–—]{1,30})?\s*[:\-–—|]\s*/i, '')
    .replace(/^(?:pov|new recipe|recipe|easy recipe|dinner idea|recipe of the day)\s*[:\-–—]\s*/i, '')
    .replace(/\s+recipe$/i, '')
    .replace(/[.,:;!]+$/, '')
    .trim();
  if (/[A-Z]/.test(t) && !/[a-z]/.test(t) && t.length > 3) return t.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, a: string, c: string) => a + c.toUpperCase());
  return t.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
};

/** The dish's name: the first short piece of the opening lines that isn't a question. */
function titleOf(intro: string[]): string {
  for (const line of intro.slice(0, 3)) {
    for (const frag of line.split(/\s*(?:\||\s[-–—]\s|\p{Extended_Pictographic}[️‍\p{Extended_Pictographic}]*)\s*/u)) {
      for (const sentence of frag.split(/(?<=[!?.])\s+/)) {
        const t = tidyTitle(sentence);
        if (t.length >= 2 && !/\?\s*$/.test(sentence) && words(t) <= 10) return t;
      }
    }
  }
  return tidyTitle((intro[0] ?? '').split(/\s*[|!]\s*|\s+[-–—]\s+|\s*\p{Extended_Pictographic}/u)[0] ?? '');
}

function minutesIn(s: string): number | null {
  const m = /(\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?)\b(?:\s*(?:and\s*)?(\d{1,2})\s*(?:m|mins?|minutes?)\b)?|(\d{1,3})\s*(?:(?:-|to)\s*\d{1,3}\s*)?(?:m|mins?|minutes?)\b/i.exec(s);
  if (!m) return null;
  return m[3] ? Number(m[3]) || null : Math.round(Number(m[1]) * 60 + Number(m[2] ?? 0)) || null;
}

function minutesOf(lines: string[]): number | null {
  const all = lines.join(' | ');
  const part = (re: RegExp) => {
    const m = re.exec(all);
    return m ? minutesIn(m[1]!) : null;
  };
  const total = part(/\b(?:total(?: time)?|ready in)\s*[:\-–]?\s*([^|•,]{1,24})/i);
  if (total) return total;
  const prep = part(/\bprep(?:aration)?(?: time)?\s*[:\-–]?\s*([^|•,]{1,24})/i);
  const cook = part(/\b(?:cook(?:ing)?|bak(?:e|ing))(?: time)?\s*[:\-–]?\s*([^|•,]{1,24})/i);
  if (prep || cook) return (prep ?? 0) + (cook ?? 0);
  return minutesIn(all);
}

function servesOf(text: string): string {
  const m =
    /\b(?:serves|servings?|feeds|portions?)\s*[:\-–]?\s*(\d{1,2}(?:\s*[-–]\s*\d{1,2})?)/i.exec(text) ??
    /\b(\d{1,2})\s*(?:servings|portions)\b/i.exec(text) ??
    /\bfor (\d{1,2}) (?:people|persons|servings)\b/i.exec(text);
  return m ? m[1]!.replace(/\s+/g, '') : '';
}

const cap = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

// ---------- sorting ----------

/** The recipe in a caption, or null if there's no sign of ingredients or steps. */
export function sortCaption(text: string, link = ''): SortedCaption | null {
  const rows = linesOfCaption(text).map((raw) => ({ raw, b: bare(raw) }));
  const blank = (b: string) => !b || /^[\s.\-_·•~=*+|,:;!]*$/.test(b);
  const heads = rows.map((r) => (blank(r.b) ? null : headingOf(r.b)));
  const hasIng = heads.some((h) => h?.kind === 'ing');
  const hasSteps = heads.some((h) => h?.kind === 'steps');

  const intro: string[] = [];
  const meta: string[] = [];
  const ingredients: string[] = [];
  const steps: string[] = [];
  const notes: string[] = [];
  let mode: 'intro' | 'auto' | 'ing' | 'steps' | 'notes' = 'intro';
  let last: 'ing' | 'steps' | '' = '';
  let gap = false;
  let numberedSteps = 0;
  let numberedIng = 0;
  let guessed = 0;
  const addIng = (s: string) => {
    ingredients.push(s);
    last = 'ing';
  };
  const addStep = (s: string, numbered = false) => {
    steps.push(s.replace(/^\p{Ll}/u, (c) => c.toUpperCase()));
    last = 'steps';
    if (numbered) numberedSteps++;
  };
  const skip = (raw: string, b: string) =>
    isChatter(b) ||
    isChatter(raw.trim()) ||
    /^\s*(?:https?:\/\/|www\.)\S+\s*$/i.test(raw) || // a link on its own line is the post, not a step
    (/@[\w.]|\bcredit/i.test(raw) && CREDIT.test(b));
  /** The next line with something in it, to see whether a group name has ingredients under it. */
  const nextLine = (i: number) => {
    for (let j = i + 1; j < rows.length; j++) {
      const { raw, b } = rows[j]!;
      if (blank(b) || skip(raw, b)) continue;
      return heads[j] ? '' : b.replace(NUMBERED, '').trim();
    }
    return '';
  };

  rows.forEach(({ raw, b }, i) => {
    if (blank(b)) {
      gap = true;
      return;
    }
    const h = heads[i];
    if (h) {
      gap = false;
      if (h.kind === 'notes') {
        mode = 'notes';
        if (h.rest) notes.push(h.rest);
      } else if (h.kind === 'recipe') {
        if (mode === 'intro') mode = 'auto';
        if (h.rest && !intro.length) intro.push(h.rest);
      } else if (h.kind === 'ing') {
        mode = 'ing';
        if (h.sub) addIng(h.sub);
        if (h.rest) listOf(h.rest, true).forEach(addIng);
      } else {
        mode = 'steps';
        if (h.rest) sentencesOf(h.rest).forEach((s) => addStep(s));
      }
      return;
    }
    if (skip(raw, b)) return;
    const numbered = NUMBERED.test(b);
    const line = b.replace(NUMBERED, '').trim();
    if (!line) return;
    const afterGap = gap;
    gap = false;
    const any = ingredients.length + steps.length > 0;

    if (mode === 'intro' && !intro.length && !numbered) return void intro.push(line); // the title
    const note = NOTE_LINE.exec(line);
    if (note) return void notes.push(note[1]!);
    if (META.test(line) || TIME_ONLY.test(line)) return void meta.push(line);
    if (any && words(line) <= 10 && SIGNOFF.test(line)) return;
    if (mode !== 'notes' && isSubhead(line) && ingLike(nextLine(i))) {
      mode = 'ing';
      return addIng(label(line));
    }

    if (mode === 'notes') return void notes.push(line);
    if (mode === 'ing') {
      // The list ends where the cooking starts, heading or not. With a Method heading still to come,
      // a stray instruction ("Soak the noodles first") is a step, and the list carries on.
      if (ingredients.length && ((numbered && !numberedIng && !ingLike(line)) || stepLike(line))) {
        if (!heads.slice(i + 1).some((h) => h?.kind === 'steps')) mode = 'steps';
        if (!numbered) guessed++;
        return addStep(line, numbered);
      }
      if (numbered) numberedIng++;
      return listOf(line, false).forEach(addIng);
    }
    if (mode === 'steps') {
      const prev = steps[steps.length - 1];
      // "1. Boil the pasta in salted water" / "until al dente." is one step.
      if (prev && !numbered && !afterGap && numberedSteps && last === 'steps' && /^[a-z(]/.test(line) && !/[.!?:]$/.test(prev)) {
        steps[steps.length - 1] = `${prev} ${line}`;
        return;
      }
      // After numbered steps, a paragraph that isn't one is a note ("This was my nonna's favourite...").
      if (afterGap && numberedSteps >= 2 && !numbered && !VERB.test(line)) return void notes.push(line);
      return addStep(line, numbered);
    }
    // No heading yet (or just "Recipe 👇"): go by how the line reads.
    const guessIng = mode === 'auto' || !hasIng;
    const guessSteps = mode === 'auto' || (!hasIng && !hasSteps);
    if (numbered && guessSteps) return ingLike(line) && !VERB.test(line) ? addIng(line) : addStep(line, true);
    if (guessIng && ingLike(line)) return listOf(line, false).forEach(addIng);
    if (guessSteps && any && stepLike(line)) return void (guessed++, addStep(line));
    if (guessIng && last === 'ing' && !afterGap && weakIng(line)) return void (guessed++, addIng(line));
    if (guessSteps && last === 'steps' && words(line) >= 4) return void (guessed++, addStep(line));
    intro.push(line);
  });

  if (!ingredients.length && !steps.length) return null;

  let site = '';
  try {
    site = link ? new URL(link).hostname.replace(/^www\.|^m\./, '') : '';
  } catch {
    site = '';
  }
  const keptNotes = notes.filter((n) => !isChatter(n)).slice(0, LIMITS.cardNotes).map((n) => cap(n.replace(/^\p{Ll}/u, (c) => c.toUpperCase()), LIMITS.note));

  return {
    title: cap(titleOf(intro), LIMITS.recipe),
    card: tidyCard({
      ingredients: ingredients.slice(0, LIMITS.cardItems).map((s) => cap(s, LIMITS.ingredient)),
      // A method written as one paragraph: a step per sentence.
      steps: (steps.length <= 2 ? steps.flatMap((s) => (sentencesOf(s).length >= 3 ? sentencesOf(s) : [s])) : steps)
        .flatMap(splitLongStep).slice(0, LIMITS.cardItems).map((s) => cap(s, LIMITS.step)),
      minutes: minutesOf([...meta, ...intro]),
      serves: servesOf(text),
      site: cap(site, LIMITS.site),
      ...(keptNotes.length ? { notes: keptNotes } : {}),
      source: text.trim().slice(0, CAPTION_MAX),
    }).card,
    unsure: guessed > 0 || !ingredients.length || !steps.length,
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
