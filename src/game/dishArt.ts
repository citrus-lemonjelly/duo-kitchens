// Each recipe gets a little drawing of its dish on its cover, made in the app from its name: no
// pictures are fetched or stored, so it's instant, works offline and both phones draw the same one.
// "Chicken noodle soup" is a soup and "Pad Thai" is noodles: the dish word nearest the end of the
// name wins (that's where English puts the dish), and anything after "with" is a side, not the dish.
import type { Course } from './courses';

export type DishKind =
  | 'noodles' | 'pasta' | 'curry' | 'soup' | 'tacos' | 'pizza' | 'burger' | 'sandwich' | 'salad' | 'rice'
  | 'sushi' | 'dumplings' | 'roast' | 'fish' | 'pie' | 'cake' | 'cookies' | 'pancakes' | 'eggs' | 'bread'
  | 'drink' | 'icecream' | 'skewers' | 'casserole' | 'cloche';

/** Every drawing, with its name for the picker, in the order the picker shows them. */
export const DISHES: Array<[DishKind, string]> = [
  ['noodles', 'Noodles'], ['pasta', 'Pasta'], ['rice', 'Rice bowl'], ['curry', 'Curry'], ['soup', 'Soup or stew'],
  ['tacos', 'Tacos'], ['pizza', 'Pizza'], ['burger', 'Burger'], ['sandwich', 'Sandwich'], ['salad', 'Salad'],
  ['sushi', 'Sushi'], ['dumplings', 'Dumplings'], ['roast', 'Roast'], ['fish', 'Fish'], ['skewers', 'Skewers'],
  ['casserole', 'Casserole'], ['eggs', 'Eggs'], ['pancakes', 'Pancakes'], ['bread', 'Bread'], ['pie', 'Pie'],
  ['cake', 'Cake'], ['cookies', 'Cookies'], ['icecream', 'Ice cream'], ['drink', 'Drink'], ['cloche', 'Covered dish'],
];
export const isDishKind = (v: unknown): v is DishKind => DISHES.some(([k]) => k === v);

// Words that name the dish. Multi-word ones first within a kind doesn't matter: the match nearest the end wins.
const WORDS: Array<[DishKind, string[]]> = [
  ['noodles', ['noodles?', 'ramen', 'pho', 'pad thai', 'pad see ew', 'udon', 'soba', 'lo mein', 'chow mein', 'laksa', 'japchae', 'drunken noodles?', 'dan dan', 'yakisoba', 'vermicelli']],
  ['pasta', ['pasta', 'spaghetti', 'linguine', 'fettuccine', 'fettucine', 'penne', 'rigatoni', 'carbonara', 'bolognese', 'alfredo', 'mac (?:and|&|n) cheese', 'macaroni', 'gnocchi', 'orzo', 'ravioli', 'tortellini', 'pappardelle', 'cacio e pepe', 'ziti', 'orecchiette', 'bucatini', 'tagliatelle', 'aglio e olio', 'puttanesca']],
  ['curry', ['curry', 'curries', 'masala', 'korma', 'vindaloo', 'dal', 'dhal', 'daal', 'butter chicken', 'paneer', 'tagine', 'rogan josh', 'saag', 'palak', 'chana', 'makhani', 'jalfrezi', 'massaman', 'rendang']],
  ['soup', ['soup', 'stew', 'chili', 'chilli', 'chowder', 'bisque', 'broth', 'pozole', 'gumbo', 'minestrone', 'goulash', 'ragout', 'congee', 'tom yum', 'tom kha', 'borscht', 'gazpacho', 'pot roast', 'zuppa', 'ribollita', 'bourguignon', 'cassoulet']],
  ['tacos', ['tacos?', 'quesadillas?', 'enchiladas?', 'fajitas?', 'tostadas?', 'nachos', 'birria', 'carnitas', 'al pastor', 'chimichangas?', 'taquitos?', 'elote']],
  ['pizza', ['pizzas?', 'flatbreads?', 'calzones?', 'stromboli']],
  ['burger', ['burgers?', 'cheeseburgers?', 'sliders', 'sloppy joes?', 'smash ?burgers?']],
  ['sandwich', ['sandwich(?:es)?', 'subs?', 'paninis?', 'toasties?', 'grilled cheese', 'banh mi', 'wraps?', 'burritos?', 'gyros?', 'pitas?', 'hoagies?', 'po ?boys?', 'reubens?', 'blts?', 'cheesesteaks?', 'shawarma', 'falafel', 'croque']],
  ['salad', ['salads?', 'slaw', 'coleslaw', 'tabbouleh', 'caprese', 'nicoise', 'panzanella', 'fattoush', 'crudites', 'veggies', 'vegetables', 'greens', 'asparagus', 'broccoli', 'brussels sprouts', 'green beans']],
  ['rice', ['rice', 'risotto', 'paella', 'biryani', 'poke', 'bibimbap', 'donburi', 'jambalaya', 'pilaf', 'pilau', 'burrito bowl', 'grain bowl', 'buddha bowl', 'katsu', 'teriyaki', 'stir[- ]?fry', 'adobo', 'jollof', 'arroz']],
  ['sushi', ['sushi', 'maki', 'onigiri', 'temaki', 'sashimi', 'nigiri', 'kimbap', 'gimbap', 'california rolls?']],
  ['dumplings', ['dumplings?', 'gyoza', 'potstickers?', 'wontons?', 'bao', 'baos', 'momos?', 'pierogi', 'pierogies', 'empanadas?', 'samosas?', 'spring rolls?', 'egg rolls?', 'xiao long bao', 'shumai', 'siu mai', 'dim sum', 'pot ?stickers?']],
  ['roast', ['roast', 'roasted chicken', 'steaks?', 'pork chops?', 'chops', 'ribs', 'brisket', 'turkey', 'lamb', 'schnitzel', 'meatloaf', 'meatballs', 'pulled pork', 'tenderloin', 'wings', 'drumsticks', 'thighs', 'cutlets?', 'chicken breasts?', 'pot roast', 'rotisserie', 'bulgogi', 'kalbi', 'galbi', 'carne asada', 'piccata', 'marsala', 'parmesan', 'parmigiana', 'parm', 'cordon bleu', 'kiev', 'fried chicken', 'nuggets', 'tenders', 'sausages?', 'bratwurst', 'ham']],
  ['fish', ['fish', 'salmon', 'cod', 'tuna', 'halibut', 'tilapia', 'trout', 'sea bass', 'mahi', 'snapper', 'shrimp', 'prawns?', 'scallops?', 'seafood', 'crab', 'lobster', 'mussels', 'clams', 'calamari', 'scampi', 'ceviche', 'fish and chips', 'fish cakes?', 'crab cakes?']],
  ['pie', ['pies?', 'quiche', 'tarts?', 'tartlets?', 'pot pie', 'galettes?', 'cobbler', 'crumble', 'crisp', 'shepherd(?:’|\')?s pie', 'cottage pie', 'strudel', 'turnovers?', 'hand pies?', 'pasties?', 'tarte tatin']],
  ['cake', ['cakes?', 'cupcakes?', 'cheesecake', 'tiramisu', 'torte', 'gateau', 'pound cake', 'bundt', 'trifle', 'pavlova', 'tres leches', 'roulade', 'souffle', 'pudding', 'flan', 'creme brulee', 'panna cotta', 'mousse', 'parfait', 'eclairs?', 'cannoli']],
  ['cookies', ['cookies?', 'brownies?', 'blondies?', 'bars', 'shortbread', 'macarons?', 'macaroons?', 'snickerdoodles?', 'biscotti', 'truffles', 'fudge', 'churros', 'donuts?', 'doughnuts?', 'cinnamon rolls?', 'sticky buns?', 'baklava', 'rice krispie', 'energy balls?', 'bliss balls?']],
  ['pancakes', ['pancakes?', 'waffles?', 'crepes?', 'crêpes?', 'french toast', 'flapjacks?', 'hotcakes?', 'dutch baby', 'blintz(?:es)?']],
  ['eggs', ['eggs', 'omelette?s?', 'frittata', 'shakshuka', 'benedict', 'scramble', 'scrambled', 'huevos rancheros', 'breakfast', 'brunch', 'tamagoyaki', 'egg bites', 'deviled eggs', 'devilled eggs', 'strata', 'hash']],
  ['bread', ['bread', 'loaf', 'focaccia', 'rolls', 'buns', 'bagels?', 'scones?', 'muffins?', 'cornbread', 'sourdough', 'brioche', 'challah', 'naan', 'biscuits', 'croissants?', 'pretzels?', 'garlic bread', 'toast', 'crostini', 'bruschetta']],
  ['drink', ['cocktails?', 'margaritas?', 'mojitos?', 'smoothies?', 'lattes?', 'lemonade', 'tea', 'sangria', 'punch', 'spritz', 'martinis?', 'mocktails?', 'old fashioned', 'negroni', 'hot chocolate', 'cocoa', 'cider', 'eggnog', 'milkshakes?', 'shakes?', 'coffee', 'chai', 'daiquiris?', 'paloma', 'mimosas?', 'bellini', 'whiskey sour', 'mule', 'toddy', 'boba', 'horchata', 'agua fresca']],
  ['icecream', ['ice cream', 'gelato', 'sorbet', 'sundaes?', 'popsicles?', 'ice pops?', 'semifreddo', 'affogato', 'granita', 'frozen yogurt', 'froyo', 'banana split', 'nice cream']],
  ['skewers', ['kebabs?', 'kabobs?', 'skewers?', 'satay', 'yakitori', 'souvlaki', 'shish', 'brochettes?', 'anticuchos', 'kofta', 'kofte']],
  ['casserole', ['casserole', 'bake', 'baked ziti', 'lasagna', 'lasagne', 'gratin', 'au gratin', 'moussaka', 'pastitsio', 'hotdish', 'tater tot', 'scalloped', 'dauphinoise', 'enchilada casserole', 'mac and cheese bake', 'traybake', 'tray bake', 'sheet pan']],
];

// Just a meat or a main ingredient: used only when no dish word is in the name ("Lemon chicken").
const WEAK: Array<[DishKind, string[]]> = [
  ['roast', ['chicken', 'beef', 'pork', 'lamb', 'veal', 'duck', 'venison', 'tofu', 'tempeh', 'seitan', 'cauliflower', 'mushrooms?', 'eggplant', 'aubergine', 'potatoes', 'sweet potatoes']],
  ['soup', ['ramen', 'lentils?', 'beans', 'chickpeas']],
  ['cake', ['chocolate', 'vanilla', 'strawberry', 'caramel', 'lemon drizzle', 'carrot', 'red velvet']],
];

const pattern = (words: string[]) => new RegExp(`(?:^|[^\\p{L}])(?:${words.join('|')})(?![\\p{L}])`, 'giu');
const RULES = WORDS.map(([kind, words]) => [kind, pattern(words)] as const);
const WEAK_RULES = WEAK.map(([kind, words]) => [kind, pattern(words)] as const);

/** How late in the text a rule's last match ends (a longer match wins a tie: "baked ziti" over "ziti"), or -1. */
function lastEnd(re: RegExp, text: string): number {
  re.lastIndex = 0;
  let end = -1;
  for (const m of text.matchAll(re)) end = Math.max(end, ((m.index ?? 0) + m[0].length) * 1000 + m[0].length);
  return end;
}

function bestOf(rules: ReadonlyArray<readonly [DishKind, RegExp]>, text: string): DishKind | null {
  let best: DishKind | null = null;
  let at = -1;
  for (const [kind, re] of rules) {
    const end = lastEnd(re, text);
    if (end > at) {
      at = end;
      best = kind;
    }
  }
  return best;
}

/** The dish a recipe's name is about. Falls back on its course, then a covered dish. */
export function dishKind(title: string, courses: Course[] = []): DishKind {
  const name = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // crème → creme
    .replace(/\s+(?:with|w\/|served|over|on a bed|alongside|plus)\s.*$/, '');
  // "Spaghetti and meatballs": a dish named before "and" is the dish. "Mac and cheese" has none there.
  const before = name.split(/\s+(?:and|&|n)\s+/)[0]!;
  const found = (before !== name ? bestOf(RULES, before) : null) ?? bestOf(RULES, name) ?? bestOf(WEAK_RULES, name);
  if (found) return found;
  if (courses.includes('dessert')) return 'cake';
  if (courses.includes('drink')) return 'drink';
  if (courses.includes('appetizer')) return 'skewers';
  if (courses.includes('side')) return 'salad';
  return 'cloche';
}

/** A small, steady number from text: the same name always draws the same cover on both phones. */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (const ch of text.trim().toLowerCase()) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** How many cover colours there are (cover-0 to cover-7 in the stylesheet). */
export const COVER_TINTS = 8;

/** The cover colour for a cuisine, so every Thai dish shares one. */
export const coverTint = (cuisine: string) => seedOf(cuisine || 'kitchen') % COVER_TINTS;
