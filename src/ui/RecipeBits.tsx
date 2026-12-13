// Pieces of an imported recipe, shared by cook night, the shopping list and the passport:
// the ingredient checklist (ticks saved on this phone), the numbered steps with timer buttons.
import { useEffect, useState } from 'react';
import { timersIn } from '../game/timers';
import type { RecipeCard } from '../game/types';
import { startLabel, startTimer } from '../timers';
import { TimerIcon } from './icons';
import { SwapTip } from './SwapTip';
import { isGroupLine } from '../game/grocery';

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
  // The recipe and step by step can both be open: a tick in one shows in the other.
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ key: string; ticks: number[] }>).detail;
      if (d.key === key) setTicks(d.ticks);
    };
    window.addEventListener('duo-ticks', on);
    return () => window.removeEventListener('duo-ticks', on);
  }, [key]);
  const save = (next: number[]) => {
    setTicks(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* private mode */ }
    window.dispatchEvent(new CustomEvent('duo-ticks', { detail: { key, ticks: next } }));
  };
  const toggle = (i: number) => save(ticks.includes(i) ? ticks.filter((n) => n !== i) : [...ticks, i]);
  const clear = () => save([]);
  return [ticks, toggle, clear] as const;
}

export function Checklist({ items, ticks, toggle, mark = [], swaps = false }: {
  items: string[];
  ticks: number[];
  toggle: (i: number) => void;
  /** Lines to point out as used in the step on screen. */
  mark?: number[];
  /** A "Swap?" beside ingredients that have a common swap. */
  swaps?: boolean;
}) {
  return (
    <ul className="checklist">
      {items.map((ing, i) => isGroupLine(ing) ? (
        <li key={i} className="group">{ing.replace(/\s*:\s*$/, '')}</li>
      ) : (
        <li key={i} className={mark.includes(i) ? 'mark' : undefined}>
          <label>
            <input type="checkbox" checked={ticks.includes(i)} onChange={() => toggle(i)} />
            <span>{ing}{mark.includes(i) && <span className="mark-tag">this step</span>}</span>
          </label>
          {swaps && <SwapTip line={ing} />}
        </li>
      ))}
    </ul>
  );
}

/** Timer buttons for the times in one step. */
export function StepTimers({ step, n }: { step: string; n: number }) {
  const found = timersIn(step);
  if (!found.length) return null;
  return (
    <span className="step-timers">
      {found.map((t) => (
        <button
          key={t.seconds} type="button" className="t-start"
          aria-label={startLabel(t.label, n)}
          onClick={() => startTimer(`Step ${n} · ${t.label}`, t.seconds)}
        >
          <TimerIcon size={16} />{t.label}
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
