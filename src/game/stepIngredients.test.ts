import { describe, expect, it } from 'vitest';
import { stepIngredients } from './stepIngredients';

const ING = [
  '1 lb ground beef', '1 yellow onion, diced', '3 cloves garlic, minced', '1 (14 oz) can crushed tomatoes', '2 tbsp tomato paste',
  '1 tsp dried oregano', '12 oz rigatoni', '1 cup ricotta cheese', '2 cups shredded mozzarella', '1/2 cup grated Parmesan', '2 tbsp olive oil', 'Salt and black pepper',
];
const one = (step: string, ing = ING) => stepIngredients([step], ing)[0]!.map((x) => x.i);

describe('ingredients for a step', () => {
  it('finds what a step names, however it is written', () => {
    expect(one('Heat the olive oil. Add the onion and cook for 5 minutes, then stir in the garlic.')).toEqual([1, 2, 10]);
    expect(one('Add the beef, breaking it up. Season with salt and pepper.')).toEqual([0, 11]);
    expect(one('Stir in the crushed tomatoes, tomato paste and oregano.')).toEqual([3, 4, 5]);
    expect(one('Dollop over the ricotta. Top with the mozzarella and Parmesan.')).toEqual([7, 8, 9]);
  });

  it('keeps look-alikes apart', () => {
    expect(one('Stir in the tomato paste.')).toEqual([4]);
    expect(one('Add the onion, flour and milk.', ['1 onion', '2 tbsp flour', '1 cup milk'])).toEqual([0, 1, 2]);
    expect(one('Add the garlic powder.', ['2 cloves garlic', '1 tsp garlic powder'])).toEqual([1]);
    expect(one('Pour in the chicken broth.', ['2 chicken breasts', '2 cups chicken broth'])).toEqual([1]);
    expect(one('Sear the chicken.', ['2 chicken breasts', '2 cups chicken broth'])).toEqual([0]);
    expect(one('Top with green onions.', ['1 yellow onion', '2 green onions'])).toEqual([1]);
    expect(one('Season with salt and pepper.', ['1 red bell pepper', 'Salt', 'Black pepper'])).toEqual([1, 2]);
    expect(one('Slice the bell pepper.', ['1 red bell pepper', 'Salt', 'Black pepper'])).toEqual([0]);
    expect(one('Cream the butter and sugar.', ['1/2 cup butter', '1 cup sugar', '8 oz cream cheese'])).toEqual([0, 1]);
    expect(one('Beat the cream cheese.', ['1/2 cup butter', '1 cup heavy cream', '8 oz cream cheese'])).toEqual([2]);
  });

  it('knows a family word', () => {
    expect(one('Cook the pasta until tender.')).toEqual([6]);
    expect(one('Sprinkle the cheese on top.')).toEqual([7, 8, 9]);
    expect(one('Scatter over the scallions.', ['3 green onions'])).toEqual([0]);
    expect(one('Stir in the spices.', ['1 tsp cumin', '1 tsp paprika', '1 onion'])).toEqual([0, 1]);
  });

  it('gathers all or remaining ingredients, and skips headings', () => {
    expect(one('Whisk all the ingredients together.', ['For the sauce:', '1 egg', '1 tbsp soy sauce'])).toEqual([1, 2]);
    const s = stepIngredients(['Beat the eggs.', 'Add the remaining ingredients.'], ['2 eggs', '1 cup flour', '1 cup milk']);
    expect(s[1]!.map((x) => x.i)).toEqual([1, 2]);
  });

  it('says nothing rather than guess', () => {
    expect(one('Let it rest for 5 minutes, then serve.')).toEqual([]);
    expect(one('Preheat the oven to 400F.')).toEqual([]);
    expect(stepIngredients(['Mix it.'], [])).toEqual([[]]);
  });

  it('marks what is new here, what is already in the pan and what comes back later', () => {
    const s = stepIngredients(['Cook the rigatoni.', 'Grate the Parmesan.', 'Toss the rigatoni with the mozzarella.'], ING);
    expect(s[0]).toEqual([{ i: 6, first: 0, next: 2 }]);
    expect(s[2]).toEqual([{ i: 8, first: 2, next: null }, { i: 6, first: 0, next: null }]);
  });
});
