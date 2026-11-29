// The recipe reader the import function uses, run against the shapes recipe sites actually publish.
import { describe, expect, it } from 'vitest';
import { isPrivateIp, isoMinutes, parseRecipeHtml, safeRecipeUrl } from '../supabase/functions/_shared/recipe';

const page = (...blocks: string[]) =>
  `<!doctype html><html><head><title>Blog</title>${blocks.map((b) => `<script type="application/ld+json">${b}</script>`).join('')}</head><body><p>Long story about autumn.</p></body></html>`;

describe('reading a recipe page', () => {
  it('finds a recipe inside a WordPress-style @graph', () => {
    const html = page(JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebPage', name: 'Gochujang chicken | My Blog' },
        {
          '@type': 'Recipe', name: 'Gochujang Chicken &amp; Rice',
          recipeIngredient: ['4 chicken thighs', '2 tbsp gochujang', ' 1 tbsp honey '],
          recipeInstructions: [
            { '@type': 'HowToStep', text: 'Mix the sauce.' },
            { '@type': 'HowToStep', text: '<p>Bake for 25&nbsp;minutes.</p>' },
          ],
          prepTime: 'PT10M', cookTime: 'PT25M', recipeYield: ['2', '2 servings'],
        },
      ],
    }));
    expect(parseRecipeHtml(html)).toEqual({
      title: 'Gochujang Chicken & Rice',
      ingredients: ['4 chicken thighs', '2 tbsp gochujang', '1 tbsp honey'],
      steps: ['Mix the sauce.', 'Bake for 25 minutes.'],
      minutes: 35,
      serves: '2 servings',
    });
  });

  it('handles a list of types, sections of steps and a total time', () => {
    const html = page(JSON.stringify([{
      '@type': ['Recipe', 'NewsArticle'], name: 'Pad see ew', totalTime: 'PT1H5M', recipeYield: 4,
      recipeIngredient: ['noodles'],
      recipeInstructions: [
        { '@type': 'HowToSection', name: 'Sauce', itemListElement: [{ '@type': 'HowToStep', text: 'Whisk.' }] },
        { '@type': 'HowToSection', name: 'Noodles', itemListElement: [{ '@type': 'HowToStep', text: 'Fry.' }] },
      ],
    }]));
    const r = parseRecipeHtml(html)!;
    expect(r.steps).toEqual(['Whisk.', 'Fry.']);
    expect(r.minutes).toBe(65);
    expect(r.serves).toBe('4');
  });

  it('splits instructions written as one block of text', () => {
    const html = page(JSON.stringify({ '@type': 'Recipe', name: 'Toast', recipeInstructions: 'Slice bread.\nToast it.\n\nButter.' }));
    expect(parseRecipeHtml(html)!.steps).toEqual(['Slice bread.', 'Toast it.', 'Butter.']);
  });

  it('copes with raw line breaks inside the JSON and skips other blocks', () => {
    const broken = '{"@type":"Recipe","name":"Soup","recipeIngredient":["water\n","salt"]}';
    const html = page('{"@type":"Organization","name":"Blog"}', broken);
    expect(parseRecipeHtml(html)).toMatchObject({ title: 'Soup', ingredients: ['water', 'salt'] });
  });

  it('drops a "Recipe by Site" ending from the name', () => {
    const html = page(JSON.stringify({ '@type': 'Recipe', name: 'One-Pot Garlic Parmesan Pasta Recipe by Tasty' }));
    expect(parseRecipeHtml(html)!.title).toBe('One-Pot Garlic Parmesan Pasta');
  });

  it('returns null when the page has no recipe', () => {
    expect(parseRecipeHtml(page('{"@type":"Article","name":"Ten fall soups"}'))).toBeNull();
    expect(parseRecipeHtml('<html><body>Just text</body></html>')).toBeNull();
    expect(parseRecipeHtml(page('not json'))).toBeNull();
  });

  it('caps long lists', () => {
    const many = Array.from({ length: 80 }, (_, i) => `item ${i}`);
    const html = page(JSON.stringify({ '@type': 'Recipe', name: 'Big', recipeIngredient: many, recipeInstructions: many }));
    const r = parseRecipeHtml(html)!;
    expect(r.ingredients).toHaveLength(40);
    expect(r.steps).toHaveLength(40);
  });

  it('reads durations', () => {
    expect(isoMinutes('PT45M')).toBe(45);
    expect(isoMinutes('P0DT1H30M')).toBe(90);
    expect(isoMinutes('PT0S')).toBeNull();
    expect(isoMinutes('45 minutes')).toBeNull();
  });
});

describe('which links are fetched', () => {
  it('accepts ordinary recipe links', () => {
    expect(safeRecipeUrl('https://www.example.com/recipes/soup#jump')?.href).toBe('https://www.example.com/recipes/soup');
    expect(safeRecipeUrl('http://example.com/a')).not.toBeNull();
  });
  it('refuses private, local and odd links', () => {
    for (const bad of [
      'ftp://example.com/a', 'javascript:alert(1)', 'https://localhost/a', 'https://127.0.0.1/a', 'https://[::1]/a',
      'https://10.0.0.5/a', 'https://printer.local/a', 'https://example.com:8080/a', 'https://user:pw@example.com/a', 'not a link',
      'https://intranet/a',
    ]) expect(safeRecipeUrl(bad), bad).toBeNull();
  });
  it('knows private addresses', () => {
    for (const ip of ['10.1.2.3', '127.0.0.1', '169.254.169.254', '172.20.0.1', '192.168.1.1', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1']) {
      expect(isPrivateIp(ip), ip).toBe(true);
    }
    for (const ip of ['93.184.216.34', '151.101.1.69', '2606:4700::6810:84e5']) expect(isPrivateIp(ip), ip).toBe(false);
  });
});
