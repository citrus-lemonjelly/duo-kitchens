// 0.14.0: finding recipes, tidying them, servings everywhere, and fixing a step's ingredients.
import { describe, expect, it } from 'vitest';
import { sortCaption } from './caption';
import { searchSpots, toggleChip } from './finders';
import { scaleIngredient } from './grocery';
import { cleanCard, emptyGame, setRoundUses } from './rules';
import { stepIngredients } from './stepIngredients';
import { isChatter, linesOf, patchCard, tidyCard, tidyLines } from './tidy';
import type { GameState, RecipeCard } from './types';

const card = (over: Partial<RecipeCard> = {}): RecipeCard => ({ ingredients: [], steps: [], minutes: null, serves: '', site: '', ...over });

describe('tidying a recipe', () => {
  it('spots chatter and leaves cooking alone', () => {
    for (const s of ['Follow me for more!', 'Save this recipe for later', 'Link in bio', 'Tag a friend', 'Use code YUM10', 'Comment "CHILI" and I will send it', 'Calories: 450', 'Let me know in the comments', 'Save this!'])
      expect(isChatter(s), s).toBe(true);
    for (const s of ['Follow the package directions', 'Save the pasta water', 'Cook the pasta, following package directions', 'Share between two bowls', 'Save it to toss with the noodles', 'Add 2 tbsp of the sauce', 'Cook until done, then follow with the cream', 'Follow package instructions'])
      expect(isChatter(s), s).toBe(false);
  });

  it('takes out the chatter, emoji and hashtags', () => {
    const { card: c, removed } = tidyCard(card({
      ingredients: ['🥩 1 lb ground beef', '▢ 1 onion', '#onepot #chili', 'Follow me for more', '1/2 cup stock'],
      steps: ['1. Brown the beef 🔥. Follow me for more!', 'Simmer 20 minutes.', 'Simmer 20 minutes.', 'Save this recipe for later ❤️'],
    }));
    expect(c.ingredients).toEqual(['1 lb ground beef', '1 onion', '1/2 cup stock']);
    expect(c.steps).toEqual(['Brown the beef.', 'Simmer 20 minutes.']);
    expect(removed).toBe(4);
  });

  it('splits steps numbered on one line, and leaves plain ones exactly as they were', () => {
    expect(tidyCard(card({ steps: ['1. Boil the pasta. 2. Drain it. 3. Serve.'] })).card.steps).toEqual(['Boil the pasta.', 'Drain it.', 'Serve.']);
    const same = card({ ingredients: ['1 1/2 lb chicken thighs, diced', '2 eggs', '350 g flour', '1/2 tsp salt'], steps: ['Heat to 350°F (175°C). Bake for 1.5 hours.', 'Add 2 tbsp. oil and stir.'] });
    expect(tidyCard(same)).toEqual({ card: same, removed: 0 });
  });

  it('no longer drops a caption step that says to follow the package', () => {
    const s = sortCaption('Chili\nIngredients:\n1 lb beef\nMethod:\nCook the pasta, follow the package directions\nFollow me for more\nServe');
    expect(s!.card.steps).toEqual(['Cook the pasta, follow the package directions', 'Serve']);
  });
});

describe('editing a recipe', () => {
  const old = card({ ingredients: ['1 onion', '2 eggs', 'salt'], steps: ['Chop it.', 'Mix it.'], uses: { 1: [1, 2] }, site: 'x.com' });

  it('reads one line per ingredient and step', () => {
    const c = patchCard(old, { ingredients: linesOf('1 onion\n\n 3 eggs \nsalt'), steps: ['Chop it.', 'Mix it.'], serves: '4', minutes: '30' })!;
    expect(c).toMatchObject({ ingredients: ['1 onion', '3 eggs', 'salt'], minutes: 30, serves: '4', site: 'x.com', uses: { 1: [1, 2] } });
  });

  it('keeps a step fix with its step and its ingredients when lines move', () => {
    expect(patchCard(old, { ingredients: ['2 eggs', 'salt'], steps: ['Preheat.', 'Chop it.', 'Mix it.'] })!.uses).toEqual({ 2: [0, 1] });
    expect(patchCard(old, { ingredients: ['1 onion'], steps: ['Chop it.'] })!.uses).toBeUndefined();
    expect(patchCard(old, { ingredients: [], steps: [] })).toBeNull();
  });

  it('changes one section and leaves the rest alone', () => {
    const c = patchCard(card({ ingredients: ['1 onion'], steps: ['Chop it.'], minutes: 20, serves: '2', notes: ['Less salt'] }), { steps: ['Chop it.', 'Fry it.'] })!;
    expect(c).toMatchObject({ ingredients: ['1 onion'], steps: ['Chop it.', 'Fry it.'], minutes: 20, serves: '2', notes: ['Less salt'] });
    expect(patchCard(c, { notes: [] })!.notes).toBeUndefined();
    expect(patchCard(null, { notes: ['Nothing to cook'] })).toBeNull();
    expect(patchCard(null, { ingredients: ['1 egg'] })).toMatchObject({ ingredients: ['1 egg'], steps: [], minutes: null });
  });

  it('keeps notes with the recipe, capped and cleaned', () => {
    const c = cleanCard({ ingredients: ['a'], steps: [], notes: [' Less   salt ', '', ...Array.from({ length: 20 }, (_, i) => `n${i}`)] })!;
    expect(c.notes).toHaveLength(12);
    expect(c.notes![0]).toBe('Less salt');
    expect(cleanCard({ ingredients: ['a'], steps: [] })).not.toHaveProperty('notes');
    expect(tidyCard(c).card.notes).toEqual(c.notes);
  });

  it('knows which lines fly off when tidying', () => {
    const r = tidyLines(['1 lb beef', '#onepot #dinner', '2 tbsp oil', 'Follow me for more!'], 'ingredients');
    expect(r).toEqual({ lines: ['1 lb beef', '2 tbsp oil'], gone: [1, 3], removed: 2 });
    const st = tidyLines(['Simmer 25 minutes. Save this recipe for later!', 'Comment "CHILI" for the link'], 'steps');
    expect(st).toEqual({ lines: ['Simmer 25 minutes.'], gone: [1], removed: 2 });
  });
});

describe('fixing a step', () => {
  it('uses your list for that step and works out the rest', () => {
    const s = stepIngredients(['Cook the onion.', 'Mix everything in the bowl.'], ['1 onion', '2 eggs', '1 cup milk'], { 1: [1] });
    expect(s.map((x) => x.map((y) => y.i))).toEqual([[0], [1]]);
    expect(stepIngredients(['Cook the onion.'], ['1 onion'], { 0: [] })[0]).toEqual([]);
  });

  it('is stored with the recipe, safely', () => {
    const raw = { ingredients: ['a', 'b'], steps: ['x'], uses: { 0: [1, 1, 0, 9, 'z'], 4: [0], no: [0] } };
    expect(cleanCard(raw)!.uses).toEqual({ 0: [0, 1] });
    expect('uses' in cleanCard({ ingredients: ['a'], steps: ['x'] })!).toBe(false);
  });

  it('works on an opened envelope only', () => {
    const g = { ...emptyGame({ a: 'Sam', b: 'Alex' }, 'a'), round: { id: 'r1', status: 'opened', card: card({ ingredients: ['a'], steps: ['x'] }) } } as unknown as GameState;
    expect(setRoundUses(g, 'r1', { 0: [0] }).round!.card!.uses).toEqual({ 0: [0] });
    expect(() => setRoundUses(g, 'r2', {})).toThrow();
  });
});

describe('finding a recipe', () => {
  it('opens each site with your search', () => {
    const spots = searchSpots('  one pot  chili for two ');
    expect(spots.find((s) => s.name === 'Tasty')!.url).toBe('https://tasty.co/search?q=one%20pot%20chili%20for%20two');
    expect(spots.find((s) => s.name === 'Instagram')!.url).toContain('q=one%20pot%20chili%20for%20two%20recipe');
    expect(spots.every((s) => s.url.startsWith('https://'))).toBe(true);
    expect(searchSpots('   ')).toEqual([]);
  });

  it('taps words on and off', () => {
    expect(toggleChip('chili', 'for two')).toBe('chili for two');
    expect(toggleChip('chili for two', 'one pot')).toBe('one pot chili for two');
    expect(toggleChip('one pot chili for two', 'one pot')).toBe('chili for two');
  });
});

describe('servings', () => {
  it('gets the plural right when it halves', () => {
    expect(scaleIngredient('2 limes', 0.5)).toBe('1 lime');
    expect(scaleIngredient('2 limes, juiced', 0.5)).toBe('1 lime, juiced');
    expect(scaleIngredient('4 medium tomatoes', 0.5)).toBe('2 medium tomatoes');
    expect(scaleIngredient('2 large eggs (room temperature)', 0.5)).toBe('1 large egg (room temperature)');
    expect(scaleIngredient('2 limes (juiced)', 0.5)).toBe('1 lime (juiced)');
  });
});
