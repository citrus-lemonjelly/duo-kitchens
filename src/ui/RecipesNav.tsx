// The Recipes tab has four pages: the book, the dinner calendar, the shared grocery list and menus.
import { useKit, type View } from '../kit';

const PAGES: Array<{ id: View; label: string }> = [
  { id: 'book', label: 'Recipes' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'groceries', label: 'Groceries' },
  { id: 'menus', label: 'Menus' },
];

export function RecipesNav({ on }: { on: View }) {
  const { go, snap } = useKit();
  const toBuy = snap.groceries.filter((g) => g.kind === 'recipe' || (g.kind === 'extra' && !g.done)).length;
  return (
    <nav className="seg recipes-nav" aria-label="Recipes pages">
      {PAGES.map((p) => (
        <button key={p.id} type="button" aria-pressed={on === p.id} onClick={() => on !== p.id && go(p.id)}>
          {p.label}
          {p.id === 'groceries' && toBuy > 0 && <span className="nav-count" aria-label={`${toBuy} on the list`}>{toBuy}</span>}
        </button>
      ))}
    </nav>
  );
}

/** A small − n + control. */
export function Stepper({ value, min = 1, max = 50, onChange, label, busy = false }: {
  value: number;
  min?: number;
  max?: number;
  onChange: (n: number) => void;
  label: string;
  busy?: boolean;
}) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`Fewer: ${label}`} disabled={busy || value <= min} onClick={() => onChange(value - 1)}>−</button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label={`More: ${label}`} disabled={busy || value >= max} onClick={() => onChange(value + 1)}>+</button>
    </div>
  );
}
