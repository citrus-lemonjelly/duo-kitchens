// "Since you last looked": what your partner did in the shared kitchen while you were away,
// worked out from who added what and when. Each phone remembers when you last saw Home.
import type { Entry, GroceryRow, Menu, Plan, SavedRecipe, Slot } from './types';

export interface PartnerNews {
  groceries: number;
  recipes: number;
  menus: number;
  plans: number;
  dinners: number;
}

const after = (at: string | null | undefined, since: number) => !!at && new Date(at).getTime() > since;

export function partnerSince(
  them: Slot,
  since: string | null,
  d: { groceries: GroceryRow[]; saved: SavedRecipe[]; menus: Menu[]; plans: Plan[]; entries: Entry[] },
): PartnerNews | null {
  if (!since) return null;
  const t = new Date(since).getTime();
  if (!Number.isFinite(t)) return null;
  const n: PartnerNews = {
    groceries: d.groceries.filter((g) => (g.kind === 'extra' || g.kind === 'recipe') && g.addedBy === them && after(g.addedAt, t)).length,
    recipes: d.saved.filter((r) => r.addedBy === them && after(r.savedAt, t)).length,
    menus: d.menus.filter((m) => m.addedBy === them && after(m.addedAt, t)).length,
    plans: d.plans.filter((p) => p.addedBy === them && after(p.addedAt, t)).length,
    dinners: d.entries.filter((e) => e.chef === them && after(e.cookedAt, t)).length,
  };
  return Object.values(n).some((v) => v > 0) ? n : null;
}

const count = (n: number, one: string, many: string) => `${n === 1 ? (one.startsWith('a') ? one : `1 ${one}`) : `${n} ${many}`}`;

/** "Alex added 3 things to the groceries, saved a recipe and planned 2 dinners." */
export function newsLine(name: string, n: PartnerNews): string {
  const parts: string[] = [];
  if (n.dinners) parts.push(`stamped ${count(n.dinners, 'a dinner', 'dinners')}`);
  if (n.groceries) parts.push(`added ${n.groceries === 1 ? 'something' : `${n.groceries} things`} to the groceries`);
  if (n.recipes) parts.push(`saved ${count(n.recipes, 'a recipe', 'recipes')}`);
  if (n.plans) parts.push(`planned ${count(n.plans, 'a dinner', 'dinners')}`);
  if (n.menus) parts.push(`made ${count(n.menus, 'a menu', 'menus')}`);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
  return `${name} ${list}.`;
}
