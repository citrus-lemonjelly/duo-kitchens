// Which ingredients does each step use? Recipes only say it in words ("add the onion"), so this
// looks for each ingredient's name in the step: the longest names first ("tomato paste" before
// "tomato"), then the word that matters most ("onion" for "1 yellow onion, diced"). When a step
// names nothing we can place, it gets no ingredients rather than a wrong guess.
import { aisleOf, parseIngredient, singular } from './grocery';

export interface StepIngredient {
  /** Where it is in the recipe's ingredient list. */
  i: number;
  /** The first step that uses it, counting from 0. */
  first: number;
  /** The next step after this one that uses it again, or null. */
  next: number | null;
}

const DESCRIPTORS = new Set(
  ('red yellow green white black brown dark light ground dried dry unsalted salted kosher sea all purpose plain self raising low sodium fat free full ' +
   'reduced virgin toasted roasted baby sweet hot cold warm cool room temperature soft softened melted firm good quality lean organic italian ' +
   'greek english of and or the a an for with to more plus bone in skin on long short thick thin day old store bought homemade favorite favourite').split(' '),
);
/** "Chicken broth" isn't chicken: for these, the words in front don't stand for it on their own. */
const OWN_THING = new Set(
  'broth stock paste sauce powder oil vinegar juice zest seed flake butter milk cream sugar flour noodle starch cornstarch puree bouillon cube syrup extract wine water seasoning mix dressing chip crumb breadcrumb salt'.split(' '),
);
/** Too vague to point at one ingredient on their own. */
const VAGUE = new Set('sauce seasoning mix powder seed flake piece clove leaf leave juice zest cube slice dressing half sprig stalk stick head bunch can jar packet'.split(' '));
/** A word in front that means something else by itself ("cream the butter" isn't cream cheese). */
const NOT_ALONE = new Set('cream hot egg coconut peanut soy fish bell ice corn'.split(' '));

/** "Cook the pasta" means the rigatoni. Only used when no ingredient has the word itself. */
const FAMILIES: Array<[string[], RegExp]> = [
  [['pasta'], /\b(?:pasta|spaghetti|penne|linguine|fettuccine|rigatoni|macaroni|orzo|ziti|farfalle|fusilli|tagliatelle|bucatini|lasagn[ae]|gnocchi|tortellini|ravioli|shell|cavatappi)\b/],
  [['noodle'], /\b(?:noodle|udon|ramen|soba|vermicelli|spaghetti|linguine)\b/],
  [['cheese'], /\b(?:cheese|mozzarella|parmesan|parmigiano|cheddar|ricotta|feta|gruyere|provolone|pecorino|monterey jack|gouda|fontina|cotija)\b/],
  [['meat'], /\b(?:beef|pork|lamb|turkey|sausage|chorizo|steak|mince|veal)\b/],
  [['fish'], /\b(?:salmon|cod|tilapia|halibut|trout|tuna|snapper|haddock|sea bass)\b/],
  [['herb'], /\b(?:parsley|basil|cilantro|mint|dill|thyme|rosemary|sage|chive|tarragon|oregano)\b/],
  [['scallion'], /\b(?:green onion|spring onion)\b/],
];

const plainText = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}+/gu, '');
const words = (s: string) => (plainText(s).replace(/['’]s\b/g, '').match(/[\p{L}]+/gu) ?? []).map(singular);

interface Name { i: number; words: string[]; key: string }

/** The names to look for. "Salt and black pepper" is two names on one line. A heading ("For the sauce:") has none. */
function namesOf(line: string, i: number): Name[] {
  if (/:\s*$/.test(line)) return [];
  const { name } = parseIngredient(line);
  const parts = /half[ -]and[ -]half/i.test(name) ? [name] : name.split(/\s+(?:and|or|&)\s+|\s*[&/+]\s*/i);
  return parts
    .map((p) => parseIngredient(p).key)
    .map((key) => ({ i, key: plainText(key), words: words(key) }))
    .filter((n) => n.words.length > 0);
}

function find(tokens: Array<string | null>, phrase: string[]): number[] {
  const at: number[] = [];
  for (let s = 0; s + phrase.length <= tokens.length; s++) if (phrase.every((w, k) => tokens[s + k] === w)) at.push(s);
  return at;
}

const BLACK_PEPPER = (n: Name) => n.words.includes('pepper') && !/bell|jalapeno|chil|flake|poblano|serrano|\b(?:red|green|yellow|orange|sweet) pepper/.test(n.key);

function stepUses(step: string, names: Name[]): Set<number> {
  const used = new Set<number>();
  // Punctuation is a break: in "add the onion, flour and milk" the onion isn't onion flour.
  const tokens: Array<string | null> = step.split(/[,.;:()]+/).flatMap((c) => [...words(c), null]);
  const take = (at: number, len: number) => { for (let k = 0; k < len; k++) tokens[at + k] = null; };

  // "Salt and pepper" is the seasoning, never a bell pepper.
  for (const at of find(tokens, ['salt', 'and', 'pepper'])) {
    const got = names.filter((n) => n.words[n.words.length - 1] === 'salt' || BLACK_PEPPER(n));
    got.forEach((n) => used.add(n.i));
    take(at, 3);
  }

  // Whole names, longest first, and then the name without words like "yellow" or "dried".
  const phrases = names
    .flatMap((n) => {
      const short = n.words.filter((w) => !DESCRIPTORS.has(w));
      return short.length > 1 && short.length < n.words.length ? [{ n, p: n.words }, { n, p: short }] : [{ n, p: n.words }];
    })
    .filter((x) => x.p.length > 1)
    .sort((a, b) => b.p.length - a.p.length);
  for (const p of new Set(phrases.map((x) => x.p.join(' ')))) {
    const hits = phrases.filter((x) => x.p.join(' ') === p);
    for (const at of find(tokens, hits[0]!.p)) {
      hits.forEach((x) => used.add(x.n.i));
      take(at, hits[0]!.p.length);
    }
  }

  // Then single words: the main word of a name ("onion"), or failing that a telling word ("ricotta").
  tokens.forEach((t, at) => {
    if (!t) return;
    const before = tokens[at - 1];
    const heads = VAGUE.has(t) ? [] : names.filter((n) => n.words[n.words.length - 1] === t);
    // "Garlic powder" in the step isn't the garlic, and "tomato sauce" isn't the tomatoes.
    const after = tokens[at + 1];
    if (after && OWN_THING.has(after) && !heads.some((n) => n.words.length === 1 && OWN_THING.has(n.words[0]!))) {
      if (!['salt', 'water', 'mix', 'oil', 'butter'].includes(after)) return;
    }
    let got = heads;
    if (t === 'pepper' && before !== 'bell' && heads.length > 1 && /(?:^|\b)season/.test(plainText(step))) got = heads.filter(BLACK_PEPPER);
    if (!got.length && !DESCRIPTORS.has(t) && !VAGUE.has(t) && !NOT_ALONE.has(t)) {
      got = names.filter((n) => n.words.includes(t) && !OWN_THING.has(n.words[n.words.length - 1]!));
    }
    if (!got.length || (t === 'cheese' && before === 'the')) {
      const fam = FAMILIES.find(([w]) => w.includes(t));
      if (fam && !(t === 'cheese' && before === 'cream')) got = [...got, ...names.filter((n) => fam[1].test(n.words.join(' ')))];
    }
    got.forEach((n) => used.add(n.i));
  });

  if (/\b(?:spices|seasonings)\b/i.test(step)) names.filter((n) => aisleOf(n.key) === 'Spices').forEach((n) => used.add(n.i));
  return used;
}

/** For every step, the ingredients it uses: the ones appearing for the first time, then ones already in the pan. `fixed` steps are yours. */
export function stepIngredients(steps: string[], ingredients: string[], fixed: Record<string, number[]> = {}): StepIngredient[][] {
  const names = ingredients.flatMap(namesOf);
  const real = [...new Set(names.map((n) => n.i))];
  const seen = new Set<number>();
  const sets = steps.map((s, n) => {
    const own = fixed[n];
    if (own) {
      const mine = new Set(own.filter((i) => i >= 0 && i < ingredients.length));
      mine.forEach((i) => seen.add(i));
      return mine;
    }
    const used = stepUses(s, names);
    if (/\ball (?:of )?(?:the )?(?:\w+ )?ingredients\b|^\s*(?:mix|combine|whisk|blend) everything\b/i.test(s)) real.forEach((i) => used.add(i));
    if (/\b(?:remaining|rest of the|other) (?:\w+ )?ingredients\b/i.test(s)) real.filter((i) => !seen.has(i)).forEach((i) => used.add(i));
    used.forEach((i) => seen.add(i));
    return used;
  });
  return sets.map((set, n) =>
    [...set]
      .map((i) => {
        const later = sets.findIndex((x, k) => k > n && x.has(i));
        return { i, first: sets.findIndex((x) => x.has(i)), next: later < 0 ? null : later };
      })
      .sort((a, b) => Number(a.first < n) - Number(b.first < n) || a.i - b.i),
  );
}
