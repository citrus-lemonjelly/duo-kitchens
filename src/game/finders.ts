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
