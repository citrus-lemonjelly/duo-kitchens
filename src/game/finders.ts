// "Find a recipe" links on the Seal screen: a search for the chosen cuisine on recipe sites
// that work with "Import from a link". Sites that block importing (Allrecipes, Serious Eats)
// are left out on purpose.

export interface Finder {
  name: string;
  url: string;
}

const SITES: { name: string; search: (q: string) => string }[] = [
  { name: 'Tasty', search: (q) => `https://tasty.co/search?q=${q}` },
  { name: 'BBC Good Food', search: (q) => `https://www.bbcgoodfood.com/search?q=${q}` },
  { name: 'RecipeTin Eats', search: (q) => `https://www.recipetineats.com/?s=${q}` },
  { name: 'Budget Bytes', search: (q) => `https://www.budgetbytes.com/?s=${q}` },
];

export interface SearchSpot extends Finder {
  kind: 'recipes' | 'videos';
}

/** Everyday words you can tap onto a search. */
export const SEARCH_CHIPS = ['for two', 'one pot', '30 minute', 'slow cooker', 'vegetarian', 'healthy'] as const;

/** Adds or takes off a chip's words. */
export function toggleChip(text: string, chip: string): string {
  const has = text.toLowerCase().includes(chip);
  const at = text.toLowerCase().indexOf(chip);
  const out = has ? text.slice(0, at) + text.slice(at + chip.length) : chip === 'for two' ? `${text} ${chip}` : `${chip} ${text}`;
  return out.replace(/\s+/g, ' ').trim();
}

/** Where to look for a dish ("one pot chili for two"): each opens that site's own search. */
export function searchSpots(query: string): SearchSpot[] {
  const name = query.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (!name) return [];
  const q = encodeURIComponent(name);
  const r = encodeURIComponent(/\brecipes?\b/i.test(name) ? name : `${name} recipe`);
  return [
    { kind: 'recipes', name: 'The web', url: `https://www.google.com/search?q=${r}` },
    ...SITES.map((s) => ({ kind: 'recipes' as const, name: s.name, url: s.search(q) })),
    { kind: 'videos', name: 'Instagram', url: `https://www.instagram.com/explore/search/keyword/?q=${r}` },
    { kind: 'videos', name: 'TikTok', url: `https://www.tiktok.com/search?q=${r}` },
    { kind: 'videos', name: 'YouTube', url: `https://www.youtube.com/results?search_query=${r}` },
  ];
}

/** Search links for a cuisine, plus a general web search for dinner ideas. */
export function findersFor(cuisine: string): Finder[] {
  const name = cuisine.trim().replace(/\s+/g, ' ');
  if (!name) return [];
  const q = encodeURIComponent(name.toLowerCase());
  return [
    ...SITES.map((s) => ({ name: s.name, url: s.search(q) })),
    { name: 'The web', url: `https://www.google.com/search?q=${encodeURIComponent(`${name} dinner recipe`)}` },
  ];
}

/** The first web link in some text: "Check out Pad Thai on Tasty! https://tasty.co/..." → the link. */
export function linkIn(text: string): string | null {
  const m = /https?:\/\/[^\s<>"']+/i.exec(text);
  if (m) return m[0].replace(/[).,!?;:]+$/, '');
  const bare = text.trim();
  // A bare address with no spaces, like "tasty.co/recipe/pad-thai".
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(bare) ? `https://${bare}` : null;
}
