// "What can we make?": type what's in the kitchen, and the recipe book's dishes are ranked by how
// many of those things they use, then by how little else you'd need. Staples don't count as missing.
import type { BookItem } from './book';
import { ingredientKey, isStaple, parseIngredient } from './grocery';

export interface Makeable {
  item: BookItem;
  /** The things you have that it uses, as you typed them. */
  uses: string[];
  /** Ingredients it needs that you didn't list (staples left out), as the recipe names them. */
  needs: string[];
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whether an ingredient key ("chicken thigh") is covered by something you have ("chicken"). */
function covers(have: string, key: string): boolean {
  if (!have || !key) return false;
  return have === key || new RegExp(`\\b${esc(have)}\\b`).test(key) || new RegExp(`\\b${esc(key)}\\b`).test(have);
}

/** Dishes with a recipe that use at least one thing you have, best match first. */
export function whatCanWeMake(items: BookItem[], have: string[], staples: string[] = []): Makeable[] {
  // Each thing you have, by its ingredient key, as you typed it.
  const typed = new Map<string, string>();
  for (const h of have) {
    const k = ingredientKey(h.trim());
    if (k && !typed.has(k)) typed.set(k, h.trim());
  }
  const keys = [...typed.keys()];
  if (!keys.length) return [];
  const out: Makeable[] = [];
  for (const item of items) {
    const lines = item.card?.ingredients ?? [];
    if (!lines.length) continue;
    const uses = new Set<string>();
    const needs: string[] = [];
    for (const line of lines) {
      const p = parseIngredient(line);
      if (!p.key || /^water$/.test(p.key)) continue;
      const hit = keys.find((k) => covers(k, p.key));
      if (hit) uses.add(hit);
      else if (!isStaple(p.key, staples)) needs.push(p.name);
    }
    if (uses.size) out.push({ item, uses: [...uses].map((k) => typed.get(k) ?? k), needs: [...new Set(needs)] });
  }
  return out.sort((x, y) => y.uses.length - x.uses.length || x.needs.length - y.needs.length || (y.item.rating ?? 0) - (x.item.rating ?? 0));
}
