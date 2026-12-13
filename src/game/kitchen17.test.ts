// 0.17: grams or cups, °C or °F, and a cover's drawing picked by hand.
import { describe, expect, it } from 'vitest';
import { emptyGame, normalizeGame, setCover } from './rules';
import { convertIngredient, convertTemps } from './units';

describe('grams and cups', () => {
  it('weighs dry things and measures wet ones, going metric', () => {
    expect(convertIngredient('2 cups all-purpose flour', 'metric')).toBe('250 g all-purpose flour');
    expect(convertIngredient('1 cup brown sugar, packed', 'metric')).toBe('220 g brown sugar, packed');
    expect(convertIngredient('1 cup milk', 'metric')).toBe('240 ml milk');
    expect(convertIngredient('1 lb chicken thighs', 'metric')).toBe('450 g chicken thighs');
    expect(convertIngredient('2 lbs potatoes', 'metric')).toBe('910 g potatoes');
    expect(convertIngredient('1 stick butter, softened', 'metric')).toBe('110 g butter, softened');
    expect(convertIngredient('8 oz cream cheese', 'metric')).toBe('230 g cream cheese');
  });

  it('goes back to cups and pounds', () => {
    expect(convertIngredient('250g plain flour', 'us')).toBe('2 cups plain flour');
    expect(convertIngredient('100 g caster sugar', 'us')).toBe('½ cup caster sugar');
    expect(convertIngredient('500 g beef mince', 'us')).toBe('1 lb beef mince');
    expect(convertIngredient('200 g feta', 'us')).toBe('7 oz feta');
    expect(convertIngredient('150 g chorizo', 'us')).toBe('5½ oz chorizo');
    expect(convertIngredient('400 ml coconut milk', 'us')).toBe('1¾ cups coconut milk');
    expect(convertIngredient('30 ml soy sauce', 'us')).toBe('2 tbsp soy sauce');
  });

  it('leaves spoons, counts, ranges and lines it can’t read alone', () => {
    for (const line of ['1 tbsp olive oil', '2 eggs', '2-3 cups stock', 'Salt to taste', '3 cloves garlic']) {
      expect(convertIngredient(line, 'metric')).toBe(line);
      expect(convertIngredient(line, 'us')).toBe(line);
    }
    expect(convertIngredient('2 cups flour', 'asis')).toBe('2 cups flour');
  });
});

describe('oven temperatures', () => {
  it('turns °C into °F and back, to the numbers ovens use', () => {
    expect(convertTemps('Heat the oven to 180°C.', 'us')).toBe('Heat the oven to 350°F.');
    expect(convertTemps('Bake at 200C fan for 20 minutes.', 'us')).toBe('Bake at 400°F fan for 20 minutes.');
    expect(convertTemps('Preheat to 350°F (180°C).', 'us')).toBe('Preheat to 350°F (180°C).');
    expect(convertTemps('Preheat to 425 degrees F.', 'metric')).toBe('Preheat to 220°C.');
    expect(convertTemps('Fry at 350F until golden.', 'metric')).toBe('Fry at 175°C until golden.');
  });

  it('leaves other numbers alone', () => {
    expect(convertTemps('Add 2 C of rice and cook 20 minutes.', 'us')).toBe('Add 2 C of rice and cook 20 minutes.');
    expect(convertTemps('Heat the oven to 180°C.', 'asis')).toBe('Heat the oven to 180°C.');
  });
});

describe('a cover picked by hand', () => {
  it('is kept in the shared kitchen, and dropped when the name chooses again', () => {
    const g = setCover(emptyGame({ a: 'Sam', b: 'Robin' }, 'a'), 'chinese|beef and broccoli', 'rice');
    expect(normalizeGame(JSON.parse(JSON.stringify(g))).covers).toEqual({ 'chinese|beef and broccoli': 'rice' });
    expect(setCover(g, 'chinese|beef and broccoli', null).covers).toBeUndefined();
  });

  it('drops drawings it doesn’t know', () => {
    expect(normalizeGame({ covers: { 'thai|pad thai': 'spaceship', 'x|tacos': 'tacos' } }).covers).toEqual({ 'x|tacos': 'tacos' });
  });
});
