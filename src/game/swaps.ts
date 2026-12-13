// Out of something? A small built-in list of the swaps most home cooks reach for. It's matched on
// the ingredient's words, so "1 cup buttermilk" and "Buttermilk, cold" both find the buttermilk swap.
// Each `not` keeps a near miss out, like egg noodles or peanut butter.

export interface Swap {
  /** What it's a swap for, as said in "No buttermilk?". */
  name: string;
  ideas: string[];
}

interface Rule extends Swap {
  match: RegExp;
  not?: RegExp;
}

const RULES: Rule[] = [
  { name: 'buttermilk', match: /\bbutter ?milk\b/, ideas: ['1 cup milk with 1 tbsp lemon juice or white vinegar stirred in. Let it sit 5 minutes.', '¾ cup plain yogurt thinned with ¼ cup milk.'] },
  { name: 'heavy cream', match: /\b(?:heavy|double|whipping) cream\b/, ideas: ['For sauces and soups: ¾ cup milk with ¼ cup melted butter.', 'Half-and-half works in most sauces, but won’t whip.'] },
  { name: 'half-and-half', match: /\bhalf[- ]and[- ]half\b/, ideas: ['Half whole milk, half heavy cream.', '1 cup milk with 1 tbsp melted butter.'] },
  { name: 'sour cream', match: /\bsour cream\b/, ideas: ['Plain Greek yogurt, the same amount.', 'Crème fraîche, the same amount.'] },
  { name: 'crème fraîche', match: /\bcr[eè]me fra[iî]che\b/, ideas: ['Sour cream, the same amount.', 'Mascarpone loosened with a little milk.'] },
  { name: 'Greek yogurt', match: /\bgreek yog(?:h)?urt\b/, ideas: ['Sour cream, the same amount.', 'Plain yogurt, strained in a coffee filter for 30 minutes.'] },
  { name: 'eggs', match: /\beggs?\b/, not: /\begg ?(?:noodles?|plant|roll|wash|whites?|yolks?)\b/, ideas: ['For baking, per egg: 1 tbsp ground flax with 3 tbsp water. Let it sit 10 minutes.', 'For baking, per egg: ¼ cup applesauce or mashed banana.'] },
  { name: 'brown sugar', match: /\b(?:light |dark )?brown sugar\b/, ideas: ['1 cup white sugar with 1 tbsp molasses.', 'White sugar on its own, the same amount (a little less chewy).'] },
  { name: 'cake flour', match: /\bcake flour\b/, ideas: ['For each cup: 1 cup flour, take out 2 tbsp, add 2 tbsp cornstarch. Sift.'] },
  { name: 'self-rising flour', match: /\bself[- ]rais(?:ing|ed)|self[- ]rising\b/, ideas: ['For each cup: 1 cup flour, 1½ tsp baking powder and ¼ tsp salt.'] },
  { name: 'baking powder', match: /\bbaking powder\b/, ideas: ['For 1 tsp: ¼ tsp baking soda with ½ tsp cream of tartar.'] },
  { name: 'cornstarch', match: /\bcorn ?(?:starch|flour)\b/, ideas: ['Twice as much flour (cook it a minute longer).', 'Potato starch or arrowroot, the same amount.'] },
  { name: 'wine', match: /\b(?:dry |white |red |cooking )*wine\b/, not: /\b(?:rice wine|wine vinegar|shaoxing|mirin)\b/, ideas: ['Stock, the same amount, with a splash of vinegar or lemon juice.', 'For red wine: grape juice with a splash of red wine vinegar.'] },
  { name: 'shallots', match: /\bshallots?\b/, ideas: ['Red or yellow onion, about the same amount, with a little garlic.'] },
  { name: 'fresh garlic', match: /\bgarlic cloves?\b|\bcloves? (?:of )?garlic\b/, ideas: ['⅛ tsp garlic powder for each clove.'] },
  { name: 'lemon juice', match: /\blemon juice\b|\bjuice of (?:a |one |half a |\d+ )?lemons?\b/, ideas: ['Lime juice, the same amount.', 'Half as much white wine vinegar.'] },
  { name: 'fresh herbs', match: /\bfresh (?:basil|parsley|cilantro|coriander|dill|thyme|rosemary|oregano|sage|tarragon|mint|chives)\b/, ideas: ['Dried herbs: about a third as much, added earlier in the cooking.'] },
  { name: 'mirin', match: /\bmirin\b/, ideas: ['Dry sherry or white wine with ½ tsp sugar per tbsp.', 'Rice vinegar with 1 tsp sugar per tbsp.'] },
  { name: 'rice vinegar', match: /\brice (?:wine )?vinegar\b/, ideas: ['Apple cider vinegar or white wine vinegar, with a pinch of sugar.'] },
  { name: 'fish sauce', match: /\bfish sauce\b/, ideas: ['Soy sauce with a squeeze of lime, the same amount.', 'A mashed anchovy for each tsp.'] },
  { name: 'Shaoxing wine', match: /\bshaoxing\b|\brice wine\b/, ideas: ['Dry sherry, the same amount.', 'Stock with a splash of rice vinegar.'] },
  { name: 'stock', match: /\b(?:chicken|beef|vegetable|veggie) (?:stock|broth)\b/, ideas: ['Water with a stock cube or 1 tsp bouillon paste per cup.', 'Water with a splash of soy sauce and a pinch of salt.'] },
  { name: 'panko', match: /\bpanko\b|\bbreadcrumbs?\b|\bbread crumbs?\b/, ideas: ['Crushed crackers or cornflakes.', 'Toast, blitzed and dried in a low oven for 10 minutes.'] },
  { name: 'honey', match: /\bhoney\b/, ideas: ['Maple syrup or agave, the same amount.'] },
  { name: 'maple syrup', match: /\bmaple syrup\b/, ideas: ['Honey, the same amount.', 'Brown sugar melted with a little water.'] },
  { name: 'mascarpone', match: /\bmascarpone\b/, ideas: ['Full-fat cream cheese beaten with a splash of cream.'] },
  { name: 'ricotta', match: /\bricotta\b/, ideas: ['Cottage cheese, blended smooth.'] },
  { name: 'tahini', match: /\btahini\b/, ideas: ['Smooth peanut or cashew butter with a little sesame oil.'] },
];

// Words that mean a group heading or a step-like line, not something you'd swap.
const NOT_AN_INGREDIENT = /:\s*$/;

/** The swap for an ingredient line, if there's one on the list. */
export function swapFor(line: string): Swap | null {
  if (!line || NOT_AN_INGREDIENT.test(line)) return null;
  const l = line.toLowerCase();
  for (const r of RULES) {
    if (r.match.test(l) && !(r.not && r.not.test(l))) return { name: r.name, ideas: r.ideas };
  }
  return null;
}
