// Sorting pasted captions into ingredients and steps.
import { describe, expect, it } from 'vitest';
import { isVideoLink, readsCaption, sortCaption } from './caption';

describe('sorting a pasted caption', () => {
  it('reads headings, bullets, numbers, emoji and hashtags', () => {
    const text = `Crispy gochujang salmon bites 🔥 dinner in 20 min!
Save this for later 👇

INGREDIENTS 📝
• 1 lb salmon, cubed
- 2 tbsp gochujang
✅ 1 tbsp honey

How to:
1. Toss the salmon in cornstarch.
2) Air fry at 400°F for 10 minutes.
Step 3: Toss in the sauce. #yum

Follow @someone for more!
#salmon #easydinner`;
    const r = sortCaption(text, 'https://www.instagram.com/reel/abc/')!;
    expect(r.title).toBe('Crispy gochujang salmon bites');
    expect(r.card.ingredients).toEqual(['1 lb salmon, cubed', '2 tbsp gochujang', '1 tbsp honey']);
    expect(r.card.steps).toEqual(['Toss the salmon in cornstarch.', 'Air fry at 400°F for 10 minutes.', 'Toss in the sauce.']);
    expect(r.card.minutes).toBe(20);
    expect(r.card.site).toBe('instagram.com');
  });

  it('keeps sub-headings and reads servings', () => {
    const r = sortCaption('Tacos (serves 4)\nIngredients:\nFor the salsa:\n2 tomatoes\nMethod\nChop.')!;
    expect(r.title).toBe('Tacos (serves 4)');
    expect(r.card.ingredients).toEqual(['For the salsa:', '2 tomatoes']);
    expect(r.card.serves).toBe('4');
  });

  it('guesses without headings: numbered lines are steps, amounts are ingredients', () => {
    const r = sortCaption('Easy fried rice\n2 cups cooked rice\n3 eggs\n1. Scramble the eggs\n2. Add the rice')!;
    expect(r.title).toBe('Easy fried rice');
    expect(r.card.ingredients).toEqual(['2 cups cooked rice', '3 eggs']);
    expect(r.card.steps).toEqual(['Scramble the eggs', 'Add the rice']);
  });

  it('leaves out a link on its own line', () => {
    const r = sortCaption('Soup\nIngredients:\n1 onion\nMethod:\n1. Cook it\nhttps://www.instagram.com/reel/C9abcDEF12x/')!;
    expect(r.card.steps).toEqual(['Cook it']);
  });

  it('returns null for a caption with no recipe in it', () => {
    expect(sortCaption('Date night 💕 #foodie')).toBeNull();
    expect(sortCaption('')).toBeNull();
  });

  it('caps long lists', () => {
    const many = Array.from({ length: 70 }, (_, i) => `${i + 1} things`).join('\n');
    expect(sortCaption(`Big\nIngredients\n${many}`)!.card.ingredients).toHaveLength(40);
  });

  it('knows video links', () => {
    expect(isVideoLink('https://www.instagram.com/reel/x')).toBe(true);
    expect(isVideoLink('https://vm.tiktok.com/x')).toBe(true);
    expect(isVideoLink('https://youtu.be/x')).toBe(true);
    expect(isVideoLink('https://www.budgetbytes.com/x')).toBe(false);
    expect(isVideoLink('not a link')).toBe(false);
  });
});

describe('finding a recipe to import', () => {
  it('searches each site for the cuisine', async () => {
    const { findersFor } = await import('./finders');
    const f = findersFor("Grandma's  Sunday");
    expect(f.map((x) => x.name)).toEqual(['Tasty', 'BBC Good Food', 'RecipeTin Eats', 'Budget Bytes', 'The web']);
    expect(f[0]!.url).toBe('https://tasty.co/search?q=grandma\'s%20sunday');
    expect(f[4]!.url).toBe("https://www.google.com/search?q=Grandma's%20Sunday%20dinner%20recipe");
    expect(findersFor('  ')).toEqual([]);
  });
});

describe('finding the link in pasted text', () => {
  it('pulls the link out of shared text', async () => {
    const { linkIn } = await import('./finders');
    expect(linkIn('Check out Pad Thai on Tasty! https://tasty.co/recipe/pad-thai.')).toBe('https://tasty.co/recipe/pad-thai');
    expect(linkIn('  https://www.budgetbytes.com/x/  ')).toBe('https://www.budgetbytes.com/x/');
    expect(linkIn('tasty.co/recipe/pad-thai')).toBe('https://tasty.co/recipe/pad-thai');
    expect(linkIn('just some words')).toBeNull();
    expect(linkIn('')).toBeNull();
  });
});

describe('reading a caption from a link', () => {
  it('knows which links the reader can bring a caption in from', () => {
    expect(readsCaption('https://www.instagram.com/reel/C9abcDEF12x/?igsh=xyz')).toBe(true);
    expect(readsCaption('https://instagram.com/p/C9abcDEF12x')).toBe(true);
    expect(readsCaption('https://www.instagram.com/somecook/')).toBe(false);
    expect(readsCaption('https://www.tiktok.com/@a/video/123456789012')).toBe(true);
    expect(readsCaption('https://vm.tiktok.com/ZMabc123/')).toBe(true);
    expect(readsCaption('https://www.tiktok.com/t/ZTabc123/')).toBe(true);
    expect(readsCaption('https://www.tiktok.com/@somecook')).toBe(false);
    expect(readsCaption('https://www.youtube.com/watch?v=abcdefghijk')).toBe(false);
    expect(readsCaption('not a link')).toBe(false);
  });
});
