// A planned dinner has its own copy of the recipe. Fixing a step's ingredients there changes the same
// dish in the book, so the fix is kept, and the plan reads it from there.
import type { RecipeCard } from '../game/types';
import { useKit } from '../kit';

const sameLines = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

export function useStepFix(recipe: string, card: RecipeCard | null): { card: RecipeCard | null; onFix?: (uses: RecipeCard['uses']) => Promise<void> } {
  const { duo, snap } = useKit();
  if (!card) return { card };
  const name = recipe.trim().toLowerCase();
  const same = (x: { recipe: string; card: RecipeCard | null }) =>
    x.recipe.trim().toLowerCase() === name && !!x.card && sameLines(x.card.steps, card.steps) && sameLines(x.card.ingredients, card.ingredients);
  const e = snap.entries.find(same);
  if (e) return { card: { ...card, uses: e.card!.uses }, onFix: (uses) => duo.setRecipe(e.id, e.link, { ...e.card!, uses }) };
  const s = snap.saved.find(same);
  if (s) return { card: { ...card, uses: s.card!.uses }, onFix: (uses) => duo.updateSaved(s.id, s.link, { ...s.card!, uses }) };
  return { card };
}
