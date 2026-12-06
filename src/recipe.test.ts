// The recipe reader the import function uses, run against the shapes recipe sites actually publish.
import { describe, expect, it } from 'vitest';
import { ingredientGroups, instagramEmbedUrl, isPrivateIp, isoMinutes, isTikTok, parseInstagramCaption, parseRecipeHtml, parseTikTokCaption, safeRecipeUrl } from '../supabase/functions/_shared/recipe';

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
    expect(r.steps).toEqual(['Sauce: Whisk.', 'Noodles: Fry.']);
    expect(r.minutes).toBe(65);
    expect(r.serves).toBe('4');
  });

  it("names the ingredient groups from a WP Recipe Maker card when its list matches", () => {
    const ld = page(JSON.stringify({ '@type': 'Recipe', name: 'Bao', recipeIngredient: ['2 cups flour', '1 tsp yeast', '2 tbsp hoisin', '1 tbsp soy'], recipeInstructions: ['Mix.'] }));
    const card = `<style>.wprm-recipe-ingredients-container li { margin: 0 } .wprm-recipe-instructions-container { }</style>
      <div class="wprm-recipe-ingredients-container wprm-block-text-normal"><h3 class="wprm-recipe-header">Ingredients</h3>
      <div class="wprm-recipe-ingredient-group"><h4 class="wprm-recipe-group-name">For the dough</h4><ul>
      <li class="wprm-recipe-ingredient">2 cups flour</li><li class="wprm-recipe-ingredient">1 tsp yeast</li></ul></div>
      <div class="wprm-recipe-ingredient-group"><h4 class="wprm-recipe-group-name">Sauce:</h4><ul>
      <li class="wprm-recipe-ingredient">2 tbsp hoisin</li><li class="wprm-recipe-ingredient">1 tbsp soy</li></ul></div></div>
      <div class="wprm-recipe-instructions-container"><h4>Notes</h4><ul><li>Mix.</li></ul></div>`;
    expect(parseRecipeHtml(ld + card)!.ingredients).toEqual(['For the dough:', '2 cups flour', '1 tsp yeast', 'Sauce:', '2 tbsp hoisin', '1 tbsp soy']);
  });

  it('reads Tasty Recipes groups written as bold lines, with the first group unnamed', () => {
    const html = `<div class="tasty-recipes-ingredients"><h3>Ingredients</h3><ul><li>1 lb pork</li></ul>
      <p><strong>For the glaze</strong></p><ul><li>honey</li><li>soy</li></ul></div><div class="tasty-recipes-instructions"></div>`;
    expect(ingredientGroups(html, 3)).toEqual([{ at: 1, name: 'For the glaze' }]);
  });

  it('leaves the ingredients alone when the page list and the JSON-LD disagree, or there are no groups', () => {
    const html = `<div class="mv-create-ingredients"><h4>Dough</h4><ul><li>flour</li></ul><h4>Filling</h4><ul><li>pork</li><li>leek</li></ul></div>`;
    expect(ingredientGroups(html, 3)).toEqual([{ at: 0, name: 'Dough' }, { at: 1, name: 'Filling' }]);
    expect(ingredientGroups(html, 4)).toEqual([]);
    expect(ingredientGroups('<div class="mv-create-ingredients"><ul><li>a</li><li>b</li></ul></div>', 2)).toEqual([]);
    expect(ingredientGroups('<ul><li>a</li></ul>', 1)).toEqual([]);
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

describe('Instagram captions', () => {
  it('turns a post or reel link into its embed page', () => {
    const at = (s: string) => instagramEmbedUrl(new URL(s))?.href ?? null;
    expect(at('https://www.instagram.com/reel/C9abcDEF12x/?igsh=xyz')).toBe('https://www.instagram.com/reel/C9abcDEF12x/embed/captioned/');
    expect(at('https://instagram.com/p/C9abcDEF12x')).toBe('https://www.instagram.com/p/C9abcDEF12x/embed/captioned/');
    expect(at('https://www.instagram.com/reels/C9abcDEF12x/')).toBe('https://www.instagram.com/reel/C9abcDEF12x/embed/captioned/');
    expect(at('https://www.instagram.com/somecook/reel/C9abcDEF12x/')).toBe('https://www.instagram.com/reel/C9abcDEF12x/embed/captioned/');
    expect(at('https://www.instagram.com/somecook/')).toBeNull();
    expect(at('https://www.tiktok.com/@a/video/123456789012')).toBeNull();
    expect(at('https://evil.com/instagram.com/reel/C9abcDEF12x/')).toBeNull();
  });

  it('reads the exact caption from a video post', () => {
    const ctx = JSON.stringify({
      context: { type: 'GraphVideo' },
      gql_data: { shortcode_media: { edge_media_to_caption: { edges: [{ node: { text: 'Garlic noodles 🍜\n\nIngredients:\n8 oz noodles\n4 cloves "garlic"\n\nMethod:\n1. Boil\n2. Toss' } }] } } },
    });
    const html = `<script>{"isProfileEmbed":false,"contextJSON":${JSON.stringify(ctx)}}</script><div class="Caption">ignored</div>`;
    expect(parseInstagramCaption(html)).toBe('Garlic noodles 🍜\n\nIngredients:\n8 oz noodles\n4 cloves "garlic"\n\nMethod:\n1. Boil\n2. Toss');
  });

  it('reads the caption from a photo post, without the username', () => {
    const html = '<div class="Caption"><a class="CaptionUsername" href="/cook/">somecook</a><br /><br />Lemon pasta &amp; peas<br /><br />Ingredients:<br />200g pasta<br />1 lemon<br /><br /><a href="/explore/tags/pasta/">#pasta</a> &#064;friend<div class="CaptionComments"><a>View all 3 comments</a></div></div>';
    expect(parseInstagramCaption(`<script>{"contextJSON":null}</script>${html}`)).toBe('Lemon pasta & peas\n\nIngredients:\n200g pasta\n1 lemon\n\n#pasta @friend');
  });

  it('gives nothing back when there is no caption', () => {
    expect(parseInstagramCaption('<html><body>Log in to see this</body></html>')).toBe('');
  });
});

describe('TikTok captions', () => {
  it('knows TikTok links, short ones included', () => {
    expect(isTikTok(new URL('https://www.tiktok.com/@a/video/123456789012'))).toBe(true);
    expect(isTikTok(new URL('https://vm.tiktok.com/ZMabc123/'))).toBe(true);
    expect(isTikTok(new URL('https://nottiktok.com/x'))).toBe(false);
  });

  it('reads the caption from the video page', () => {
    const data = { __DEFAULT_SCOPE__: { 'webapp.video-detail': { itemInfo: { itemStruct: { desc: 'Crispy rice salad\nIngredients:\n2 cups rice\n\n\n\nMethod:\n1. Fry it #easyrecipe' } } } } };
    const html = `<html><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify(data)}</script></html>`;
    expect(parseTikTokCaption(html)).toBe('Crispy rice salad\nIngredients:\n2 cups rice\n\nMethod:\n1. Fry it #easyrecipe');
    expect(parseTikTokCaption('<html>Log in</html>')).toBe('');
  });
});
