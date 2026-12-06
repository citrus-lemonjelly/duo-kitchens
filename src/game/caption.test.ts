// Sorting pasted captions into ingredients and steps.
import { describe, expect, it } from 'vitest';
import { isVideoLink, readsCaption, sortCaption, splitLongStep } from './caption';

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

describe('real caption shapes', () => {
  it('reads an Instagram reel with emoji headings, keycap numbers and a sign-off', () => {
    const text = `Creamy Tuscan Chicken Orzo 🍋🧄 | one pot, 30 minutes
Comment "ORZO" and I'll send you the recipe!

INGREDIENTS (serves 4)
▪️ 2 chicken breasts, cubed
▪️ 1 tbsp olive oil
▪️ 1.5 cups orzo
▪️ 2-3 garlic cloves, minced
▪️ 3 cups chicken stock
▪️ Handful spinach
▪️ Salt & pepper

METHOD 👇
1️⃣ Season the chicken and sear in olive oil until golden. Set aside.
2️⃣ Add garlic and orzo, toast for 1 min.
3️⃣ Pour in the stock, simmer 10-12 min stirring often.
4️⃣ Stir through spinach and the chicken.

Enjoy! 💛
.
.
.
#orzo #onepot #dinnerideas`;
    const r = sortCaption(text, 'https://www.instagram.com/reel/abc/')!;
    expect(r.title).toBe('Creamy Tuscan Chicken Orzo');
    expect(r.card.ingredients).toEqual([
      '2 chicken breasts, cubed',
      '1 tbsp olive oil',
      '1.5 cups orzo',
      '2-3 garlic cloves, minced',
      '3 cups chicken stock',
      'Handful spinach',
      'Salt & pepper',
    ]);
    expect(r.card.steps).toEqual([
      'Season the chicken and sear in olive oil until golden. Set aside.',
      'Add garlic and orzo, toast for 1 min.',
      'Pour in the stock, simmer 10-12 min stirring often.',
      'Stir through spinach and the chicken.',
    ]);
    expect(r.card.serves).toBe('4');
    expect(r.card.minutes).toBe(30);
  });

  it('starts the steps when the ingredient list gives way to sentences', () => {
    const text = `Garlic butter steak bites
Ingredients:
- 500g sirloin, cubed
- 2 tbsp butter
- 4 garlic cloves
- Parsley, chopped

Pat the steak dry and season well with salt.
Sear in a hot pan for 2 minutes each side.
Add the butter and garlic, toss and serve.`;
    const r = sortCaption(text)!;
    expect(r.card.ingredients).toEqual(['500g sirloin, cubed', '2 tbsp butter', '4 garlic cloves', 'Parsley, chopped']);
    expect(r.card.steps).toHaveLength(3);
    expect(r.card.steps[0]).toBe('Pat the steak dry and season well with salt.');
  });

  it('splits a one-line TikTok caption at its headings', () => {
    const text = 'Easy 3 ingredient pancakes 🥞 Ingredients: 1 banana, 2 eggs, 2 tbsp oats Method: Mash the banana. Whisk in the eggs and oats. Fry small pancakes in a buttered pan for 2 min each side. #pancakes #breakfast #fyp';
    const r = sortCaption(text, 'https://www.tiktok.com/@a/video/123456789012')!;
    expect(r.title).toBe('Easy 3 ingredient pancakes');
    expect(r.card.ingredients).toEqual(['1 banana', '2 eggs', '2 tbsp oats']);
    expect(r.card.steps).toEqual(['Mash the banana.', 'Whisk in the eggs and oats.', 'Fry small pancakes in a buttered pan for 2 min each side.']);
    expect(r.card.site).toBe('tiktok.com');
  });

  it('keeps ingredient groups, including "Sauce ingredients" headings', () => {
    const text = `Crispy chilli beef 🌶️

For the beef:
300g steak, thinly sliced
2 tbsp cornflour
Sauce ingredients:
2 tbsp soy sauce
1 tbsp honey

How to make it:
1. Coat the beef in cornflour.
2. Fry until crispy, about 5 mins.
3. Add the sauce and toss.`;
    const r = sortCaption(text)!;
    expect(r.title).toBe('Crispy chilli beef');
    expect(r.card.ingredients).toEqual(['For the beef:', '300g steak, thinly sliced', '2 tbsp cornflour', 'For the sauce:', '2 tbsp soy sauce', '1 tbsp honey']);
    expect(r.card.steps).toEqual(['Coat the beef in cornflour.', 'Fry until crispy, about 5 mins.', 'Add the sauce and toss.']);
  });

  it('puts tips in the notes, reads prep and cook times, and drops credits', () => {
    const text = `Honey garlic salmon
Serves 2 | Prep 5 min | Cook 15 min

You'll need:
2 salmon fillets
3 tbsp honey
3 cloves garlic

Steps:
1. Mix the honey and garlic.
2. Pour over the salmon and bake at 200C for 12-15 minutes.
3. Spoon the sauce over and serve with rice.

Tips:
Use skin-on salmon for extra crunch.
Leftovers keep 2 days in the fridge.

Recipe by @someone 💕
Save this for later!`;
    const r = sortCaption(text)!;
    expect(r.card.ingredients).toEqual(['2 salmon fillets', '3 tbsp honey', '3 cloves garlic']);
    expect(r.card.steps).toHaveLength(3);
    expect(r.card.notes).toEqual(['Use skin-on salmon for extra crunch.', 'Leftovers keep 2 days in the fridge.']);
    expect(r.card.serves).toBe('2');
    expect(r.card.minutes).toBe(20);
  });

  it('joins a step that runs onto the next line, and keeps the story after the steps out of them', () => {
    const text = `Lemon pasta
Ingredients
200g spaghetti
1 lemon
Instructions
1. Boil the pasta in salted water
until al dente.
2. Toss with lemon zest, juice and parmesan.

This was my nonna's favourite summer dinner and we make it every week.`;
    const r = sortCaption(text)!;
    expect(r.card.steps).toEqual(['Boil the pasta in salted water until al dente.', 'Toss with lemon zest, juice and parmesan.']);
    expect(r.card.notes).toEqual(["This was my nonna's favourite summer dinner and we make it every week."]);
  });

  it('sorts lines under a plain "Recipe" heading by how they read', () => {
    const text = `Spicy vodka pasta 🍝
RECIPE 👇
200g rigatoni
1 shallot, diced
60ml vodka
Cook the rigatoni until al dente.
Fry the shallot, then stir in the vodka and let it cook off.
Toss with the pasta and a splash of pasta water.`;
    const r = sortCaption(text)!;
    expect(r.card.ingredients).toEqual(['200g rigatoni', '1 shallot, diced', '60ml vodka']);
    expect(r.card.steps).toHaveLength(3);
  });

  it('reads emoji bullets, blank spacer characters and fancy bold headings', () => {
    const text = `Chicken fajita bowls
⠀
🛒 𝗪𝗵𝗮𝘁 𝘆𝗼𝘂 𝗻𝗲𝗲𝗱
🍗 2 chicken breasts
🫑 2 peppers, sliced
🌶️ 1 tbsp fajita seasoning
⠀
👩‍🍳 How to
➡️ Slice the chicken and toss with the seasoning.
➡️ Cook in a hot pan for 6-8 mins.`;
    const r = sortCaption(text)!;
    expect(r.card.ingredients).toEqual(['2 chicken breasts', '2 peppers, sliced', '1 tbsp fajita seasoning']);
    expect(r.card.steps).toEqual(['Slice the chicken and toss with the seasoning.', 'Cook in a hot pan for 6-8 mins.']);
  });

  it('splits ingredients run together on one line', () => {
    const r = sortCaption('Protein wrap 🌯 🍗 150g chicken 🧀 30g cheese 🥬 lettuce 🌯 1 tortilla\n1. Toast the tortilla 2. Fill and roll it up')!;
    expect(r.title).toBe('Protein wrap');
    expect(r.card.ingredients).toEqual(['150g chicken', '30g cheese', 'lettuce', '1 tortilla']);
    expect(r.card.steps).toEqual(['Toast the tortilla', 'Fill and roll it up']);
  });

  it('splits a comma list after "Ingredients:"', () => {
    const r = sortCaption('Overnight oats\nIngredients: 1/2 cup oats, 1 can chickpeas, drained, honey to taste\nMix everything in a jar and chill overnight.')!;
    expect(r.card.ingredients).toEqual(['1/2 cup oats', '1 can chickpeas, drained', 'honey to taste']);
    expect(r.card.steps).toEqual(['Mix everything in a jar and chill overnight.']);
  });

  it('skips a question hook for the title', () => {
    const r = sortCaption('Have you tried this yet?? 😍\nMARRY ME CHICKEN\nIngredients:\n2 chicken breasts\nMethod:\n1. Sear the chicken.')!;
    expect(r.title).toBe('Marry Me Chicken');
  });

  it("doesn't take a line like \"Only 3 ingredients\" for a heading", () => {
    const r = sortCaption('Peanut butter cookies\nOnly 3 ingredients 🙌\n\nIngredients\n1 cup peanut butter\n1 egg\nMethod\nMix and bake for 10 min.')!;
    expect(r.title).toBe('Peanut butter cookies');
    expect(r.card.ingredients).toEqual(['1 cup peanut butter', '1 egg']);
  });

  it('keeps the ingredient list going past a stray instruction when a Method heading is still to come', () => {
    const r = sortCaption('Easy pad thai\nINGREDIENTS\n200g rice noodles\nSoak the noodles first\n3 tbsp tamarind\nMETHOD\n1. Scramble the eggs.\n2. Toss everything together.')!;
    expect(r.card.ingredients).toEqual(['200g rice noodles', '3 tbsp tamarind']);
    expect(r.card.steps).toEqual(['Soak the noodles first', 'Scramble the eggs.', 'Toss everything together.']);
  });

  it('keeps the caption it sorted, and is sure when the headings say where things go', () => {
    const text = 'Garlic noodles\nIngredients:\n200g noodles\n4 cloves garlic\nMethod:\nBoil the noodles.\nFry the garlic and toss.';
    const r = sortCaption(text)!;
    expect(r.card.source).toBe(text);
    expect(r.unsure).toBe(false);
  });

  it('is unsure when it had to guess which lines are steps', () => {
    const r = sortCaption('Garlic noodles\n200g noodles\n4 cloves garlic\nBoil the noodles until soft\nFry the garlic in butter and toss it all')!;
    expect(r.card.ingredients).toEqual(['200g noodles', '4 cloves garlic']);
    expect(r.unsure).toBe(true);
  });

  it('is unsure when a list came out empty', () => {
    expect(sortCaption('Garlic noodles\nIngredients:\n200g noodles\n4 cloves garlic')!.unsure).toBe(true);
  });

  it('leaves "Mix the dry ingredients:" as a step', () => {
    const r = sortCaption('Cake\nIngredients:\n2 cups flour\n1 cup sugar\nMethod:\nMix the dry ingredients: flour and sugar.\nBake 30 min.')!;
    expect(r.card.steps).toEqual(['Mix the dry ingredients: flour and sugar.', 'Bake 30 min.']);
  });
});

describe('captions written in a rush', () => {
  it('reads an all-lowercase one-liner', () => {
    const r = sortCaption('one pan gnocchi!! ingredients: 1 pack gnocchi, 1 jar pesto, cherry tomatoes, mozzarella. steps: fry the gnocchi until golden. add tomatoes and pesto. top with mozzarella and grill 5 min. #gnocchi')!;
    expect(r.title).toBe('One pan gnocchi');
    expect(r.card.ingredients).toEqual(['1 pack gnocchi', '1 jar pesto', 'cherry tomatoes', 'mozzarella']);
    expect(r.card.steps).toEqual(['Fry the gnocchi until golden.', 'Add tomatoes and pesto.', 'Top with mozzarella and grill 5 min.']);
  });

  it('gives a method written as one paragraph a step per sentence', () => {
    const r = sortCaption('10 min garlic noodles 🍜 (serves 2)\n- 200g noodles\n- 4 tbsp butter\n- green onion to garnish\n\nCook noodles. Melt butter, fry garlic till golden. Add sauces + noodles, toss well. Top with green onion 💚')!;
    expect(r.card.ingredients).toEqual(['200g noodles', '4 tbsp butter', 'green onion to garnish']);
    expect(r.card.steps).toEqual(['Cook noodles.', 'Melt butter, fry garlic till golden.', 'Add sauces + noodles, toss well.', 'Top with green onion']);
    expect(r.card.serves).toBe('2');
    expect(r.card.minutes).toBe(10);
  });
});

describe('a paragraph method with times in it', () => {
  it('ends a sentence at "mins."', () => {
    const r = sortCaption('EASY BAKED FETA PASTA 🍅\n-\nYou need:\n-cherry tomatoes (2 punnets)\n-1 block feta\n-olive oil\n-\nPut tomatoes in a dish with oil, feta in the middle. Bake at 200 for 30 mins. Add garlic, mash it all up, stir through the pasta. Done!!')!;
    expect(r.title).toBe('Easy Baked Feta Pasta');
    expect(r.card.ingredients).toEqual(['cherry tomatoes (2 punnets)', '1 block feta', 'olive oil']);
    expect(r.card.steps).toEqual(['Put tomatoes in a dish with oil, feta in the middle.', 'Bake at 200 for 30 mins.', 'Add garlic, mash it all up, stir through the pasta. Done!!']);
  });
});

describe('splitting a long step from a recipe site', () => {
  it('breaks a paragraph into steps of a few sentences', () => {
    const long = 'Preheat the oven to 200C. Line a tray with baking paper. Toss the potatoes in oil and salt, then spread them out so they don\'t touch. Roast for 40 minutes, turning halfway. Meanwhile, whisk the dressing together in a small bowl. Pour it over the hot potatoes and serve straight away.';
    const parts = splitLongStep(long);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.join(' ')).toBe(long);
    expect(splitLongStep('Boil the pasta.')).toEqual(['Boil the pasta.']);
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

describe('bringing a recipe in again', () => {
  it('takes the fresh lists, keeps your notes and only the step fixes that still match', async () => {
    const { reimportCard } = await import('./tidy');
    const old = {
      ingredients: ['5 cups orzo', '2 tbsp butter'],
      steps: ['Boil the orzo', 'Melt the butter'],
      minutes: 30,
      serves: '4',
      site: 'instagram.com',
      notes: ['Half the salt'],
      uses: { '0': [0], '1': [1] },
    };
    const fresh = {
      ingredients: ['1.5 cups orzo', '2 tbsp butter'],
      steps: ['Toast the orzo', 'Melt the butter'],
      minutes: null,
      serves: '',
      site: 'instagram.com',
      notes: ['Keeps 2 days', 'half the salt'],
    };
    const r = reimportCard(old, fresh)!;
    expect(r.ingredients).toEqual(['1.5 cups orzo', '2 tbsp butter']);
    expect(r.steps).toEqual(['Toast the orzo', 'Melt the butter']);
    expect(r.notes).toEqual(['Half the salt', 'Keeps 2 days']);
    expect(r.minutes).toBe(30);
    expect(r.serves).toBe('4');
    expect(r.uses).toEqual({ '1': [1] });
  });
});
