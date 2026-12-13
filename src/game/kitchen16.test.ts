// 0.16: swaps, "already in your book", sending a recipe, and the Evenings theme.
import { describe, expect, it } from 'vitest';
import { buildBook, findTwin, linkKey } from './book';
import { sortCaption } from './caption';
import { buildList } from './grocery';
import { recipeText } from './sendRecipe';
import { swapFor } from './swaps';
import type { RecipeCard, SavedRecipe } from './types';
import { isEvening } from '../prefs';

describe('swaps', () => {
  it('finds the swap from the ingredient’s words', () => {
    expect(swapFor('1 cup buttermilk')?.name).toBe('buttermilk');
    expect(swapFor('2 large eggs, beaten')?.name).toBe('eggs');
    expect(swapFor('1/2 cup dry white wine')?.name).toBe('wine');
    expect(swapFor('3 garlic cloves, minced')?.name).toBe('fresh garlic');
    expect(swapFor('2 tbsp fresh basil, torn')?.name).toBe('fresh herbs');
    expect(swapFor('1 tbsp rice wine vinegar')?.name).toBe('rice vinegar');
    expect(swapFor('2 tbsp Shaoxing wine')?.name).toBe('Shaoxing wine');
  });

  it('leaves near misses and group names alone', () => {
    expect(swapFor('8 oz egg noodles')).toBeNull();
    expect(swapFor('1 eggplant, cubed')).toBeNull();
    expect(swapFor('2 tbsp red wine vinegar')).toBeNull();
    expect(swapFor('2 tbsp peanut butter')).toBeNull();
    expect(swapFor('For the eggs:')).toBeNull();
    expect(swapFor('1 lb chicken thighs')).toBeNull();
  });
});

describe('already in your book', () => {
  it('matches a link without its tracking bits, and Instagram posts by id', () => {
    expect(linkKey('https://www.example.com/pad-thai/?utm_source=x')).toBe('example.com/pad-thai');
    expect(linkKey('https://www.instagram.com/reel/AbC123/?igsh=xyz')).toBe(linkKey('instagram.com/p/AbC123'));
    expect(linkKey('https://www.tiktok.com/@cook/video/7311?lang=en')).toBe('tiktok:7311');
    expect(linkKey('Use half the chilli')).toBe('');
  });

  const saved = (recipe: string, link: string): SavedRecipe => ({ id: recipe, cuisine: 'Thai', recipe, link, card: null, note: '', addedBy: 'a', savedAt: '2026-12-01' });
  const book = buildBook([], [saved('Pad Thai', 'https://example.com/pad-thai'), saved('Green Curry', '')]);

  it('finds the dish by link first, then by name', () => {
    expect(findTwin(book, 'example.com/pad-thai?ref=pin', 'Something else')?.recipe).toBe('Pad Thai');
    expect(findTwin(book, '', '  green   curry ')?.recipe).toBe('Green Curry');
    expect(findTwin(book, 'https://other.com/x', 'Larb')).toBeNull();
    expect(findTwin(book, '', 'Pad')).toBeNull();
  });
});

describe('a caption shared with its link', () => {
  it('leaves the link out of the name', () => {
    const caption = ['Pancakes https://example.com/pancakes?ref=x', 'Ingredients', '2 cups flour', 'Method', 'Whisk.'].join('\n');
    expect(sortCaption(caption, '')!.title).toBe('Pancakes');
  });
});

describe('the grocery list', () => {
  it('says "1 egg" when a recipe with 2 eggs is halved', () => {
    const l = buildList([{ id: 'p', title: 'Pancakes', ingredients: ['2 eggs', '4 apples'], makes: 4, servings: 2 }]);
    expect(l.aisles.flatMap((a) => a.lines.map((x) => x.text)).sort()).toEqual(['1 egg', '2 apples']);
  });
});

describe('sending a recipe', () => {
  it('writes the recipe out as plain text', () => {
    const card: RecipeCard = { ingredients: ['For the sauce:', '2 tbsp fish sauce', '1 tbsp sugar'], steps: ['Whisk.', 'Fry.'], minutes: 30, serves: '4', site: 'example.com', notes: ['Less sugar'] };
    expect(recipeText('Pad Thai', 'Thai', card, 'https://example.com/pad-thai')).toBe([
      'Pad Thai', 'Thai · serves 4 · 30 min', '', 'Ingredients', '', 'For the sauce:', '• 2 tbsp fish sauce', '• 1 tbsp sugar',
      '', 'Steps', '1. Whisk.', '2. Fry.', '', 'Notes', '• Less sugar', '', 'https://example.com/pad-thai',
    ].join('\n'));
  });

  it('sends just the name and notes when there is no recipe kept', () => {
    expect(recipeText('Larb', '', null, 'Mom’s way, extra lime')).toBe('Larb\n\nMom’s way, extra lime');
  });
});

describe('the Evenings theme', () => {
  it('goes dark around sunset, earlier in December than in June', () => {
    expect(isEvening(new Date(2026, 11, 6, 17, 30))).toBe(true);
    expect(isEvening(new Date(2026, 5, 6, 17, 30))).toBe(false);
    expect(isEvening(new Date(2026, 5, 6, 21, 0))).toBe(true);
    expect(isEvening(new Date(2026, 11, 6, 12, 0))).toBe(false);
    expect(isEvening(new Date(2026, 11, 6, 6, 0))).toBe(true);
  });
});

describe('the dish drawing on a cover', () => {
  it('picks the dish from the name, the dish word nearest the end winning', async () => {
    const { dishKind } = await import('./dishArt');
    const cases: Array<[string, string]> = [
      ['Pad Thai', 'noodles'], ['Chicken noodle soup', 'soup'], ['Chicken tikka masala', 'curry'], ['Butter chicken', 'curry'],
      ['Fish tacos', 'tacos'], ['Shrimp fried rice', 'rice'], ['Spaghetti and meatballs', 'pasta'], ['Chocolate chip cookies', 'cookies'],
      ['Apple pie', 'pie'], ['Shepherd’s pie', 'pie'], ['French toast', 'pancakes'], ['Buttermilk pancakes', 'pancakes'],
      ['Banana bread', 'bread'], ['Strawberry layer cake', 'cake'], ['Crème brûlée', 'cake'], ['Pork gyoza', 'dumplings'],
      ['Spring rolls', 'dumplings'], ['Salmon with rice and greens', 'fish'], ['Lemon chicken', 'roast'], ['Baked ziti', 'casserole'],
      ['Spicy margarita', 'drink'], ['Smash burgers', 'burger'], ['Margherita pizza', 'pizza'], ['Greek salad', 'salad'],
      ['Chicken souvlaki', 'skewers'], ['Shakshuka', 'eggs'], ['Mint chip ice cream', 'icecream'], ['California rolls', 'sushi'],
      ['Sweet and sour chicken', 'roast'], ['Banh mi', 'sandwich'], ['Grandma’s special', 'cloche'],
    ];
    for (const [name, kind] of cases) expect([name, dishKind(name)]).toEqual([name, kind]);
  });

  it('falls back on the course, then a covered dish', async () => {
    const { dishKind } = await import('./dishArt');
    expect(dishKind('Grandma’s special', ['dessert'])).toBe('cake');
    expect(dishKind('Sunset', ['drink'])).toBe('drink');
    expect(dishKind('Something new')).toBe('cloche');
  });

  it('gives every dish of a cuisine the same cover colour', async () => {
    const { coverTint, seedOf } = await import('./dishArt');
    expect(coverTint('Thai')).toBe(coverTint(' thai '));
    expect(seedOf('Pad Thai')).toBe(seedOf('pad thai'));
  });
});
