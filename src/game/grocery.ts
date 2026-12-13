// The grocery list: reads recipe ingredient lines ("1 1/2 lb chicken thighs, diced"), scales them to
// how many you're cooking for, adds up the ones that match, and sorts them by aisle. Pure, so it
// runs the same on both phones and can be tested without a server.

export interface Parsed {
  qty: number | null;
  unit: string | null;
  /** The ingredient as written, without the amount or the prep notes after a comma. */
  name: string;
  /** For matching: lower case, no sizes or prep words, singular. */
  key: string;
}

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875 };
const FRAC = '[½¼¾⅓⅔⅛⅜⅝⅞]';

export const UNITS: Record<string, string> = {
  cup: 'cup', cups: 'cup', c: 'cup',
  tablespoon: 'tbsp', tablespoons: 'tbsp', tbsp: 'tbsp', tbs: 'tbsp', tbsps: 'tbsp',
  teaspoon: 'tsp', teaspoons: 'tsp', tsp: 'tsp', tsps: 'tsp',
  pound: 'lb', pounds: 'lb', lb: 'lb', lbs: 'lb',
  ounce: 'oz', ounces: 'oz', oz: 'oz',
  gram: 'g', grams: 'g', g: 'g', kilogram: 'kg', kilograms: 'kg', kg: 'kg',
  ml: 'ml', milliliter: 'ml', milliliters: 'ml', millilitre: 'ml', millilitres: 'ml',
  l: 'l', liter: 'l', liters: 'l', litre: 'l', litres: 'l',
  clove: 'clove', cloves: 'clove', can: 'can', cans: 'can', tin: 'can', tins: 'can', jar: 'jar', jars: 'jar',
  pinch: 'pinch', pinches: 'pinch', dash: 'dash', dashes: 'dash', handful: 'handful', handfuls: 'handful',
  bunch: 'bunch', bunches: 'bunch', pint: 'pint', pints: 'pint', quart: 'quart', quarts: 'quart',
  package: 'package', packages: 'package', pkg: 'package', packet: 'package', packets: 'package',
  slice: 'slice', slices: 'slice', stick: 'stick', sticks: 'stick', sprig: 'sprig', sprigs: 'sprig',
  head: 'head', heads: 'head', piece: 'piece', pieces: 'piece', fillet: 'fillet', fillets: 'fillet',
};
/** You buy a jar of it, so the list shows the item without an amount. */
const SPICE_UNITS = new Set(['tsp', 'tbsp', 'pinch', 'dash']);
/** Whole things: scaled amounts round up, since you can't buy half a can. */
const COUNT_UNITS = new Set(['clove', 'can', 'jar', 'package', 'bunch', 'head', 'piece', 'fillet', 'slice', 'stick', 'sprig', 'handful']);
const PLURAL: Record<string, string> = {
  cup: 'cups', clove: 'cloves', can: 'cans', jar: 'jars', package: 'packages', bunch: 'bunches', pint: 'pints', quart: 'quarts',
  slice: 'slices', stick: 'sticks', sprig: 'sprigs', head: 'heads', piece: 'pieces', fillet: 'fillets', handful: 'handfuls',
  pinch: 'pinches', dash: 'dashes',
};
const PREP = /\b(?:fresh(?:ly)?|large|small|medium|big|chopped|diced|minced|sliced|grated|shredded|crushed|finely|roughly|thinly|peeled|boneless|skinless|ripe|cooked|uncooked|raw|whole|halved|quartered|cubed|packed|heaping|level|about|approx(?:imately)?|optional|extra|plus more|to taste|for serving|for garnish)\b/g;

export function num(s: string): number {
  s = s.trim();
  const mixed = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const frac = s.match(/^(\d+)\/(\d+)$/);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  const uni = s.match(new RegExp(`^(\\d*)\\s*(${FRAC})$`));
  if (uni) return Number(uni[1] || 0) + FRACTIONS[uni[2]!]!;
  return Number(s);
}

export function singular(w: string): string {
  if (/(?:ss|us|is)$/.test(w)) return w;
  if (/ies$/.test(w)) return `${w.slice(0, -3)}y`;
  if (/(?:tomato|potato|mango)es$/.test(w)) return w.slice(0, -2);
  if (/(?:ch|sh|x)es$/.test(w)) return w.slice(0, -2);
  if (/s$/.test(w) && w.length > 3) return w.slice(0, -1);
  return w;
}

export function ingredientKey(name: string): string {
  const k = name
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .split(/,|;| - | – /)[0]!
    .replace(/[^\p{L}\p{N}' ]+/gu, ' ')
    .replace(PREP, ' ')
    .replace(/^\s*of\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
  const words = k.split(' ').filter(Boolean);
  if (!words.length) return name.trim().toLowerCase();
  words[words.length - 1] = singular(words[words.length - 1]!);
  return words.join(' ');
}

/** Reads "1 1/2 lb chicken thighs, diced" into an amount, a unit and the ingredient. */
export const QTY_RE = new RegExp(`^(\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+(?:\\.\\d+)?\\s*${FRAC}?|${FRAC})(?:\\s*(?:-|–|to)\\s*(?:\\d+(?:\\.\\d+)?(?:/\\d+)?|${FRAC}))?\\s*`);

/** A group's name in an ingredient list ("For the sauce:"), not something to buy. */
export const isGroupLine = (line: string) => /:\s*$/.test(line) && !/\d/.test(line) && line.split(/\s+/).length <= 7;

/** How many ingredients, leaving out the group names. */
export const ingredientCount = (lines: string[]) => lines.filter((l) => !isGroupLine(l)).length;

export function parseIngredient(line: string): Parsed {
  let s = line.replace(/\s+/g, ' ').trim();
  let qty: number | null = null;
  const q = s.match(QTY_RE);
  if (q) {
    qty = num(q[1]!);
    s = s.slice(q[0].length);
  } else {
    const a = s.match(/^(?:a|an|one)\s+/i);
    if (a) {
      qty = 1;
      s = s.slice(a[0].length);
    }
  }
  if (qty != null && !Number.isFinite(qty)) qty = null;
  // "1 (14 oz) can tomatoes": the size in brackets describes the can.
  s = s.replace(/^\([^)]*\)\s*/, '');
  let unit: string | null = null;
  const u = s.match(/^([A-Za-z]+)\.?(?:\s+|$)/);
  if (u && UNITS[u[1]!.toLowerCase()] && !(u[1] === 'c' && qty == null)) {
    unit = UNITS[u[1]!.toLowerCase()]!;
    s = s.slice(u[0].length).replace(/^of\s+/i, '');
  }
  const name = s.split(/,(?![^(]*\))/)[0]!.replace(/\s*\((?:optional|see note)[^)]*\)/gi, '').trim() || line.trim();
  return { qty, unit, name, key: ingredientKey(name) };
}

/** "Serves 4", "4-6 servings", "Makes 2" → 4, 4, 2. Null when it doesn't say. */
export function parseServes(s: string | null | undefined): number | null {
  const m = String(s ?? '').match(/\d+/);
  const n = m ? Number(m[0]) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= 50 ? n : null;
}

const MEAT = /\b(?:chicken|beef|pork|lamb|turkey|bacon|sausage|ham|salmon|tuna|shrimp|prawn|fish|cod|steak|mince|chorizo|prosciutto|scallop|crab|tilapia|duck|halibut|trout|thigh|breast|tofu)\b/;
const STARCH = /\b(?:pasta|spaghetti|penne|linguine|fettuccine|rigatoni|noodle|rice|orzo|macaroni|udon|ramen)\b/;

/** A rule-of-thumb guess at servings from the main ingredient: ½ lb of meat or fish, or 3 oz of dry pasta, a person. */
export function guessServes(ingredients: string[]): number | null {
  for (const line of ingredients) {
    const p = parseIngredient(line);
    if (p.qty == null || !p.unit) continue;
    const oz = p.unit === 'lb' ? p.qty * 16 : p.unit === 'oz' ? p.qty : p.unit === 'g' ? p.qty / 28.35 : p.unit === 'kg' ? p.qty * 35.27 : null;
    if (oz == null) continue;
    if (MEAT.test(p.key)) return Math.max(1, Math.round(oz / 8));
    if (STARCH.test(p.key)) return Math.max(1, Math.round(oz / 3));
  }
  return null;
}

export const AISLES = ['Produce', 'Meat and fish', 'Dairy and eggs', 'Bakery', 'Pantry', 'Spices', 'Frozen'] as const;
export type Aisle = (typeof AISLES)[number];

const AISLE_RULES: Array<[Aisle, RegExp]> = [
  ['Frozen', /\bfrozen\b/],
  ['Spices', /\b(?:salt|(?:black|white|ground) pepper|peppercorn|pepper flake|chil(?:i|li|e) (?:powder|flake)|red pepper flake|cumin|paprika|dried \w+|oregano|cinnamon|turmeric|garam masala|curry powder|nutmeg|cardamom|bay lea[fv]|ras el hanout|five spice|cayenne|ground \w+|sesame seed|za'?atar|sumac|seasoning|allspice|clove powder|\w+ powder|vanilla|saffron|fennel seed|mustard seed|coriander seed)\b|^pepper$/],
  ['Pantry', /\b(?:stock|broth|bouillon|sauce|paste|oil|vinegar|canned|tinned|flour|sugar|honey|syrup|noodle|pasta|spaghetti|penne|linguine|rice|orzo|lentil|chickpea|bean|coconut milk|coconut cream|peanut butter|breadcrumb|panko|cornstarch|cornflour|baking|yeast|oat|quinoa|couscous|olive|caper|tomato puree|tahini|mirin|sake|wine|gochujang|miso|ketchup|mayo|mayonnaise|mustard|jam|nut|almond|cashew|peanut|walnut|pecan|raisin|chocolate|cocoa|tortilla chip|stuffing)\b/],
  ['Meat and fish', MEAT],
  ['Dairy and eggs', /\b(?:milk|cream|butter|cheese|yogurt|yoghurt|egg|parmesan|parmigiano|mozzarella|ricotta|feta|cheddar|ghee|halloumi|cr[eè]me fra[iî]che|mascarpone|gruyere|paneer|burrata|buttermilk)\b/],
  ['Bakery', /\b(?:bread|pita|pitta|tortilla|bun|roll|baguette|naan|wrap|brioche|bagel|croissant|ciabatta|focaccia)\b/],
  ['Produce', /\b(?:onion|garlic|shallot|scallion|tomato|potato|carrot|celery|pepper|lettuce|spinach|kale|cabbage|cucumber|zucchini|courgette|eggplant|aubergine|mushroom|lemon|lime|orange|apple|banana|avocado|ginger|cilantro|coriander|parsley|basil|mint|dill|thyme|rosemary|sage|chil(?:i|li|e)|jalape(?:n|ñ)o|broccoli|cauliflower|corn|pea|sprout|bok choy|choy|gai lan|leek|squash|pumpkin|berr(?:y|ie)|pineapple|mango|herb|radish|beet|fennel|arugula|rocket|asparagus|lemongrass|chive|green bean|edamame|pear|grape|peach|plum|cherry|melon|watermelon|kiwi|date|fig|salad|greens)\b/],
];

export function aisleOf(key: string): Aisle {
  for (const [aisle, re] of AISLE_RULES) if (re.test(key)) return aisle;
  return 'Pantry';
}

/** Things you add yourself that aren't food we know (paper towels, cat litter) go last. */
export const OTHER_AISLE = 'Everything else';
export type MasterAisle = Aisle | typeof OTHER_AISLE;

/** Where something you added yourself goes: its aisle if it's food we know, else "Everything else". */
export function ownAisle(text: string): MasterAisle {
  const key = parseIngredient(text).key;
  for (const [aisle, re] of AISLE_RULES) if (re.test(key)) return aisle;
  return OTHER_AISLE;
}

/** One recipe on the list: its ingredients, how many it makes, and how many you're cooking for. */
export interface ListRecipe {
  id: string;
  title: string;
  ingredients: string[];
  makes: number | null;
  servings: number;
}

export interface ListLine {
  /** What a tick is saved against. */
  key: string;
  text: string;
  /** The recipe's own amount when scaling changed it, for checking. */
  was: string | null;
  from: string[];
  aisle: Aisle;
  done: boolean;
}

export interface GroceryList {
  aisles: Array<{ aisle: Aisle; lines: ListLine[] }>;
  /** Things you always have in, kept out of the way. */
  staples: ListLine[];
  /** Lines someone said are already in the kitchen. */
  have: ListLine[];
  count: number;
  done: number;
}

/** A line of the master list. `own` is the row id of something you added yourself. */
export type MasterLine = Omit<ListLine, 'aisle'> & { own?: string };

/** Every aisle in the order the list shows them, unless your store's order says otherwise. */
export const ALL_AISLES: MasterAisle[] = [...AISLES, OTHER_AISLE];

/** Your store's aisle order: known aisles only, each once, with any missing ones added at the end. */
export function cleanAisleOrder(v: unknown): MasterAisle[] {
  const arr = Array.isArray(v) ? v.filter((x): x is MasterAisle => ALL_AISLES.includes(x as MasterAisle)) : [];
  const seen = [...new Set(arr)];
  return [...seen, ...ALL_AISLES.filter((a) => !seen.includes(a))];
}

/** The one list you shop from: the recipes' lines and your own items, together by aisle. */
export function masterList(
  list: GroceryList,
  own: Array<{ id: string; text: string; done: boolean }>,
  order: MasterAisle[] = ALL_AISLES,
): Array<{ aisle: MasterAisle; lines: MasterLine[] }> {
  const by = new Map<MasterAisle, MasterLine[]>();
  for (const g of list.aisles) by.set(g.aisle, [...g.lines]);
  for (const x of own) {
    const a = ownAisle(x.text);
    by.set(a, [...(by.get(a) ?? []), { key: x.id, text: x.text, was: null, from: [], done: x.done, own: x.id }]);
  }
  return cleanAisleOrder(order).filter((a) => by.get(a)?.length).map((a) => ({ aisle: a, lines: by.get(a)! }));
}

/** The marks on list lines, by line key: in the basket, already at home, and staples you've run out of. */
export interface Marks {
  got: Set<string>;
  have: Set<string>;
  need: Set<string>;
}

export const noMarks = (): Marks => ({ got: new Set(), have: new Set(), need: new Set() });

const UNI: Array<[number, string]> = [[0, ''], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'], [1, '']];

/** 1.5 → "1½", 0.333 → "⅓", 2 → "2". */
export function fmtQty(n: number): string {
  let whole = Math.floor(n + 1e-9);
  const rest = n - whole;
  let best = UNI[0]!;
  for (const u of UNI) if (Math.abs(rest - u[0]) < Math.abs(rest - best[0])) best = u;
  if (best[0] === 1) whole += 1;
  const f = best[0] === 1 ? '' : best[1];
  return whole ? `${whole}${f}` : f || '0';
}

function amount(qty: number, unit: string | null): string {
  const u = !unit ? '' : qty > 1 && PLURAL[unit] ? PLURAL[unit]! : unit;
  return `${fmtQty(qty)}${u ? ` ${u}` : ''}`;
}

function pluralize(name: string): string {
  const m = name.match(/^(.*?)([A-Za-z]+)$/);
  if (!m || /s$/i.test(m[2]!)) return name;
  const w = m[2]!;
  if (/[^aeiou]y$/i.test(w)) return `${m[1]}${w.slice(0, -1)}ies`;
  if (/(?:ch|sh|x|tomato|potato|mango)$/i.test(w)) return `${m[1]}${w}es`;
  return `${m[1]}${w}s`;
}

const roundFor = (qty: number, unit: string | null) =>
  !unit || COUNT_UNITS.has(unit) ? Math.max(1, Math.ceil(qty - 1e-6)) : Math.max(0.25, Math.round(qty * 4) / 4);

/**
 * One ingredient line, scaled for cook night: "1 1/2 lb chicken thighs, diced" × 2 → "3 lb chicken thighs, diced".
 * Lines without an amount ("salt to taste") stay as they are.
 */
export function scaleIngredient(line: string, factor: number): string {
  if (!Number.isFinite(factor) || factor <= 0 || Math.abs(factor - 1) < 1e-9) return line;
  const s = line.replace(/\s+/g, ' ').trim();
  const q = s.match(QTY_RE);
  let qty: number | null = null;
  let rest = s;
  if (q) {
    qty = num(q[1]!);
    rest = s.slice(q[0].length);
  } else {
    const a = s.match(/^(?:a|an|one)\s+/i);
    if (!a) return line;
    qty = 1;
    rest = s.slice(a[0].length);
  }
  if (qty == null || !Number.isFinite(qty)) return line;
  const size = rest.match(/^\([^)]*\)\s*/)?.[0] ?? ''; // "1 (14 oz) can" keeps its size note
  rest = rest.slice(size.length);
  let unit: string | null = null;
  const u = rest.match(/^([A-Za-z]+)\.?(?:\s+|$)/);
  if (u && UNITS[u[1]!.toLowerCase()] && u[1] !== 'c') {
    unit = UNITS[u[1]!.toLowerCase()]!;
    rest = rest.slice(u[0].length);
  }
  const raw = qty * factor;
  // Cooking, not shopping: whole things to the nearest half, grams and millilitres to whole numbers
  // (fives once they're bigger), and cups and spoons to the nearest kitchen fraction.
  const metric = unit === 'g' || unit === 'ml';
  const scaled = !unit || COUNT_UNITS.has(unit)
    ? Math.max(0.5, Math.round(raw * 2) / 2)
    : metric ? Math.max(1, raw > 20 ? Math.round(raw / 5) * 5 : Math.round(raw)) : Math.max(0.25, raw);
  // Fix the name's number when it changes ("1 avocado" → "2 avocados", "2 eggs" → "1 egg") when there's no unit.
  if (!unit) {
    const [head, ...tail] = rest.split(',');
    const [, name = '', note = ''] = head!.trim().match(/^(.*?)(\s*\([^)]*\))?$/) ?? [];
    const fixed = scaled > 1 && qty <= 1 ? pluralize(name) : scaled <= 1 && qty > 1 ? name.replace(/([A-Za-z]+)$/, (w) => singular(w)) : name;
    rest = [fixed + note, ...tail].join(',');
  }
  const unitText = !unit ? '' : scaled > 1 && PLURAL[unit] ? PLURAL[unit]! : unit;
  return [fmtQty(scaled), size.trim(), unitText, rest].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

/** Offered in Settings as a start; nothing is a staple until someone adds it. */
export const SUGGESTED_STAPLES = ['salt', 'black pepper', 'olive oil', 'vegetable oil', 'butter', 'sugar', 'flour', 'soy sauce', 'garlic'];

export function isStaple(key: string, staples: string[]): boolean {
  return staples.some((s) => {
    const k = ingredientKey(s);
    return !!k && (key === k || new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(key));
  });
}

/** Builds the list from the recipes on it, the marks on its lines, and the kitchen's staples. */
export function buildList(recipes: ListRecipe[], marks: Marks = noMarks(), staples: string[] = []): GroceryList {
  interface Acc { key: string; unit: string | null; qty: number | null; was: number | null; scaled: boolean; names: Array<[string, number | null]>; from: string[] }
  const acc = new Map<string, Acc>();
  for (const r of recipes) {
    const factor = r.makes ? r.servings / r.makes : 1;
    for (const line of r.ingredients) {
      if (isGroupLine(line)) continue;
      const p = parseIngredient(line);
      if (!p.key || /^water$/.test(p.key)) continue;
      const spice = p.qty == null || (p.unit != null && SPICE_UNITS.has(p.unit));
      const unit = spice ? null : p.unit;
      const id = `${p.key}|${spice ? '-' : unit ?? '#'}`;
      let a = acc.get(id);
      if (!a) {
        a = { key: id, unit, qty: spice ? null : 0, was: spice ? null : 0, scaled: false, names: [], from: [] };
        acc.set(id, a);
      }
      if (!spice && p.qty != null) {
        a.qty! += p.qty * factor;
        a.was! += p.qty;
        if (factor !== 1) a.scaled = true;
      }
      a.names.push([p.name, p.qty]);
      if (!a.from.includes(r.title)) a.from.push(r.title);
    }
  }
  const lines: ListLine[] = [];
  for (const a of acc.values()) {
    const key = a.key.split('|')[0]!;
    // Say "lemons" when there's more than one, using a name as some recipe wrote it.
    const many = a.qty != null && roundFor(a.qty, a.unit) > 1;
    const plural = many ? a.names.find(([, q]) => q != null && q > 1)?.[0] : undefined;
    // "1 avocado" scaled up to two becomes "2 avocados"; with a unit ("2 cans beans") the name stays.
    // And "2 eggs" scaled down to one becomes "1 egg".
    const [first, firstQty] = a.names[0]!;
    const one = a.qty != null && !many && !a.unit && (firstQty ?? 0) > 1;
    const name = plural ?? (many && !a.unit ? pluralize(first) : one ? first.replace(/([A-Za-z]+)$/, (w) => singular(w)) : first);
    let text = name;
    let was: string | null = null;
    if (a.qty != null && a.qty > 0) {
      const q = roundFor(a.qty, a.unit);
      text = `${amount(q, a.unit)} ${name}`;
      if (a.scaled && a.was != null && Math.abs(roundFor(a.was, a.unit) - q) > 1e-6) was = amount(roundFor(a.was, a.unit), a.unit);
    }
    lines.push({ key: a.key, text, was, from: a.from, aisle: aisleOf(key), done: marks.got.has(a.key) });
  }
  const staple = lines.filter((l) => !marks.need.has(l.key) && isStaple(l.key.split('|')[0]!, staples));
  const have = lines.filter((l) => !staple.includes(l) && marks.have.has(l.key));
  const rest = lines.filter((l) => !staple.includes(l) && !have.includes(l));
  const aisles = AISLES.map((aisle) => ({ aisle, lines: rest.filter((l) => l.aisle === aisle) })).filter((g) => g.lines.length);
  return { aisles, staples: staple, have, count: rest.length, done: rest.filter((l) => l.done).length };
}

export interface ShareOptions {
  ticked: boolean;
  from: boolean;
  aisles: boolean;
}

/** The list as plain text for Notes, Reminders or a message. */
export function shareText(title: string, list: GroceryList, extras: Array<{ text: string; done: boolean }>, o: ShareOptions): string {
  const out: string[] = [title];
  const line = (text: string, done: boolean, from: string[]) => `${done ? '☑' : '☐'} ${text}${o.from && from.length ? ` (${from.join(', ')})` : ''}`;
  const own = extras.map((x, i) => ({ id: `own${i}`, text: x.text, done: x.done }));
  for (const g of masterList(list, own)) {
    const ls = g.lines.filter((l) => o.ticked || !l.done);
    if (!ls.length) continue;
    if (o.aisles) out.push('', g.aisle.toUpperCase());
    for (const l of ls) out.push(line(l.text, l.done, l.from));
  }
  if (out.length === 1) out.push('', 'Everything is ticked off.');
  return out.join('\n');
}
