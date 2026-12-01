// The Recipes tab has four pages: the book, the dinner calendar, the shared grocery list and menus.
import { useEffect } from 'react';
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

  // Swipe left or right anywhere on the page to turn to the next or previous page.
  useEffect(() => {
    let x0 = 0;
    let y0 = 0;
    let ok = false;
    const start = (e: TouchEvent) => {
      const t = e.touches[0];
      const el = e.target as HTMLElement | null;
      ok = !!t && e.touches.length === 1 && !el?.closest('input, textarea, select, [role="dialog"], .course-row, .week-line, .room-choice, .make-chips, .no-swipe');
      if (t) { x0 = t.clientX; y0 = t.clientY; }
    };
    const end = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (!ok || !t) return;
      const dx = t.clientX - x0;
      const dy = t.clientY - y0;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
      const i = PAGES.findIndex((p) => p.id === on);
      const next = PAGES[i + (dx < 0 ? 1 : -1)];
      if (next) go(next.id);
    };
    document.addEventListener('touchstart', start, { passive: true });
    document.addEventListener('touchend', end, { passive: true });
    return () => {
      document.removeEventListener('touchstart', start);
      document.removeEventListener('touchend', end);
    };
  }, [on, go]);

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
