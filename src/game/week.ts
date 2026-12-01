// Planning the week in one sweep: the weeknights coming up, ideas for the open ones from the
// recipe book, and what the planned dinners and this week's menus still need from the shop.
import { dishKey, type BookItem } from './book';
import { dayKey } from './calendar';
import { parseServes } from './grocery';
import { isEnvelopeNight, isEnvelopePlan } from './rules';
import type { GroceryRow, Menu, Plan } from './types';

export interface WeekNight {
  day: string;
  plan: Plan | null;
  /** A Friday saved for the envelope. */
  envelope: boolean;
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** The weeknights in the next seven days, today first, with whatever's already planned. */
export function weekNights(today: Date, plans: Plan[]): WeekNight[] {
  const out: WeekNight[] = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(today, i);
    if (isEnvelopeNight(d)) continue;
    const k = dayKey(d);
    const plan = plans.find((p) => p.day === k) ?? null;
    out.push({ day: k, plan, envelope: !!plan && isEnvelopePlan(plan) });
  }
  return out;
}

/** Nights still open: no dinner planned and not saved for the envelope. */
export const openNights = (nights: WeekNight[]) => nights.filter((n) => !n.plan);

/**
 * Ideas for the open nights. Dishes with a recipe kept come first (they can go on the grocery
 * list), then ones you've been wanting to try, then the best-loved that haven't been cooked in a
 * while. Anything already planned this week is left out.
 */
export function weekIdeas(book: BookItem[], planned: string[], now: Date, n = 6): BookItem[] {
  const taken = new Set(planned.map((x) => x.trim().toLowerCase()));
  const since = (iso: string) => Math.max(0, (now.getTime() - new Date(iso).getTime()) / 86_400_000);
  const score = (b: BookItem) =>
    (b.card?.ingredients.length ? 2 : 0) + (b.times === 0 ? 3 : 0) + (b.rating ?? 0) * 0.6 + Math.min(since(b.last), 60) / 30;
  return book
    .filter((b) => !taken.has(b.recipe.trim().toLowerCase()))
    .sort((a, b) => score(b) - score(a) || a.recipe.localeCompare(b.recipe))
    .slice(0, n);
}

/** One dish the week needs from the shop. */
export interface ShopPick {
  title: string;
  cuisine: string;
  ingredients: string[];
  makes: number | null;
  servings: number;
  /** "Tuesday" or the menu's name, to say why it's here. */
  from: string;
}

/**
 * The planned dinners and the menus dated this week whose ingredients aren't on the grocery list
 * yet. A dish only counts when its recipe is kept, since the list needs the ingredients.
 */
export function weekShopping(
  nights: WeekNight[], menus: Menu[], book: BookItem[], groceries: GroceryRow[], today: Date, cookingFor = 2,
): ShopPick[] {
  const on = new Set(groceries.filter((g) => g.kind === 'recipe').map((g) => g.text.trim().toLowerCase()));
  const out: ShopPick[] = [];
  const add = (p: ShopPick) => {
    const k = p.title.trim().toLowerCase();
    if (!p.ingredients.length || on.has(k)) return;
    on.add(k);
    out.push(p);
  };
  for (const n of nights) {
    const p = n.plan;
    if (!p || n.envelope) continue;
    const card = p.card ?? book.find((b) => b.key === dishKey(p.cuisine, p.recipe))?.card ?? null;
    if (!card) continue;
    const d = new Date(`${n.day}T12:00:00`);
    add({
      title: p.recipe, cuisine: p.cuisine, ingredients: card.ingredients, makes: parseServes(card.serves), servings: cookingFor,
      from: d.toLocaleDateString(undefined, { weekday: 'long' }),
    });
  }
  const from = dayKey(today);
  const to = dayKey(addDays(today, 6));
  for (const m of menus) {
    if (!m.day || m.day < from || m.day > to) continue;
    for (const i of m.items) {
      const card = book.find((b) => b.key === dishKey(i.cuisine, i.recipe))?.card;
      if (!card) continue;
      add({ title: i.recipe, cuisine: i.cuisine, ingredients: card.ingredients, makes: parseServes(card.serves), servings: m.serves, from: m.name });
    }
  }
  return out;
}
