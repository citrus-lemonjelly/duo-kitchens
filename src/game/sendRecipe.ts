// "Send this recipe": the whole recipe as plain text, for a message or Notes.
import { isGroupLine } from './grocery';
import type { RecipeCard } from './types';

export function recipeText(title: string, cuisine: string, card: RecipeCard | null, link: string): string {
  const out: string[] = [title.trim()];
  const facts = [
    cuisine.trim(),
    card?.serves ? `serves ${card.serves}` : '',
    card?.minutes ? `${card.minutes} min` : '',
  ].filter(Boolean);
  if (facts.length) out.push(facts.join(' · '));
  if (card?.ingredients.length) {
    out.push('', 'Ingredients');
    for (const l of card.ingredients) out.push(isGroupLine(l) ? `\n${l}` : `• ${l}`);
  }
  if (card?.steps.length) {
    out.push('', 'Steps');
    card.steps.forEach((s, i) => out.push(`${i + 1}. ${s}`));
  }
  if (card?.notes?.length) {
    out.push('', 'Notes');
    for (const n of card.notes) out.push(`• ${n}`);
  }
  const l = link.trim();
  if (l) out.push('', l); // the link, or the notes written in its place
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}
