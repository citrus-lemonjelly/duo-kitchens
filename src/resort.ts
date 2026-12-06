// Sorting a recipe again with today's rules: from the caption it kept, or by reading its link again.
// Used by "Bring it in again" on a recipe page and by "Sort imported recipes again" in the book.
import type { Duo } from './backend/types';
import type { BookItem } from './game/book';
import { isVideoLink, readsCaption, sortCaption } from './game/caption';
import { reimportCard } from './game/tidy';
import type { RecipeCard } from './game/types';

const isUrl = (s: string) => /^https?:\/\/\S+$/.test(s);

/** Whether there's anything to sort it again from: the caption it kept, or a link that can be read. */
export const canSortAgain = (card: RecipeCard | null, link: string) =>
  !!card && (!!card.source || (isUrl(link) && (readsCaption(link) || !isVideoLink(link))));

/** Where a dish's recipe is kept: the newest stamp with a recipe (or the newest stamp), else its save. */
export function bookHome(it: BookItem, duo: Duo): { id: string; save: (link: string, card: RecipeCard) => Promise<void> } | null {
  const home = it.entries.find((e) => e.card) ?? it.entries[0];
  if (home) return { id: `book-${home.id}`, save: (l, c) => duo.setRecipe(home.id, l, c) };
  const s = it.saved;
  return s ? { id: `saved-${s.id}`, save: (l, c) => duo.updateSaved(s.id, l, c) } : null;
}

/**
 * The recipe sorted again, keeping your notes. A recipe from a caption is sorted from the caption it kept,
 * with no need for the post; one from a recipe page is read from its link. Null when nothing came back.
 */
export async function sortAgain(duo: Duo, link: string, card: RecipeCard): Promise<RecipeCard | null> {
  if (card.source) {
    const sorted = sortCaption(card.source, isUrl(link) ? link : '');
    return sorted ? reimportCard(card, sorted.card) : null;
  }
  const { title: _t, unsure: _u, ...fresh } = await duo.importRecipe(link);
  return reimportCard(card, fresh);
}

/** Whether sorting again changed anything you'd see. */
export const sameRecipe = (a: RecipeCard, b: RecipeCard) =>
  JSON.stringify([a.ingredients, a.steps, a.notes ?? [], a.minutes, a.serves]) === JSON.stringify([b.ingredients, b.steps, b.notes ?? [], b.minutes, b.serves]);
