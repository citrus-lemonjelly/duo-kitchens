// Pieces of an imported recipe, shared by cook night, the shopping list and the passport:
// the ingredient checklist (ticks saved on this phone), the numbered steps with timer buttons.
import { useState } from 'react';
import { timersIn } from '../game/timers';
import type { RecipeCard } from '../game/types';
import { startTimer } from '../timers';
import { TimerIcon } from './icons';

// Ticked ingredients stay ticked on this phone for the round, so a reload doesn't lose your place
// and what you bought from the shopping list shows as ready on cook night.
export function useTicks(roundId: string) {
  const key = `duo-check-${roundId}`;
  const [ticks, setTicks] = useState<number[]>(() => {
    try {
      const v: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      return Array.isArray(v) ? v.filter((n): n is number => Number.isInteger(n)) : [];
    } catch {
      return [];
    }
  });
  const toggle = (i: number) => {
    const next = ticks.includes(i) ? ticks.filter((n) => n !== i) : [...ticks, i];
    setTicks(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* private mode */ }
  };
  return [ticks, toggle] as const;
}

export function Checklist({ items, ticks, toggle }: { items: string[]; ticks: number[]; toggle: (i: number) => void }) {
  return (
    <ul className="checklist">
      {items.map((ing, i) => (
        <li key={i}>
          <label>
            <input type="checkbox" checked={ticks.includes(i)} onChange={() => toggle(i)} />
            <span>{ing}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

/** Timer buttons for the times in one step. */
export function StepTimers({ step, n, big = false }: { step: string; n: number; big?: boolean }) {
  const found = timersIn(step);
  if (!found.length) return null;
  return (
    <span className={`step-timers${big ? ' big' : ''}`}>
      {found.map((t) => (
        <button
          key={t.seconds} type="button" className="t-start"
          aria-label={`Start a ${t.label} timer for step ${n}`}
          onClick={() => startTimer(`Step ${n} · ${t.label}`, t.seconds)}
        >
          <TimerIcon size={big ? 22 : 16} />{t.label}
        </button>
      ))}
    </span>
  );
}

export function StepList({ steps, timers = false }: { steps: string[]; timers?: boolean }) {
  return (
    <ol className="steps">
      {steps.map((st, i) => (
        <li key={i}>
          <span className="stack" style={{ gap: 6 }}>
            <span>{st}</span>
            {timers && <StepTimers step={st} n={i + 1} />}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function cardMeta(card: RecipeCard): string {
  return [card.minutes ? `${card.minutes} min` : '', card.serves ? `Serves ${card.serves}` : '', card.site ? `From ${card.site}` : '']
    .filter(Boolean).join(' · ');
}
