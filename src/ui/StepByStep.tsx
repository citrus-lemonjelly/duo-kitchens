// The step-by-step view: cook night, or any recipe from the recipe book.
import { useEffect, useRef, useState } from 'react';
import type { RecipeCard } from '../game/types';
import { usePrefs } from '../prefs';
import { BackIcon, CloseIcon, NextIcon } from './icons';
import { Checklist, StepTimers, useTicks } from './RecipeBits';
import { useWakeLock } from './useWakeLock';

/**
 * One step at a time: big type, a timer button, swipe or tap to move on. `id` keeps your place and
 * your ticked ingredients on this phone: the round on cook night, the stamp when cooking from the book.
 */
export function StepByStep({ id, card, onClose }: { id: string; card: RecipeCard; onClose: () => void }) {
  const key = `duo-step-${id}`;
  useWakeLock(usePrefs().awake);
  const last = card.steps.length - 1;
  const [i, setI] = useState(() => {
    try {
      const n = Number(localStorage.getItem(key));
      return Number.isInteger(n) && n >= 0 && n <= last ? n : 0;
    } catch {
      return 0;
    }
  });
  const [ticks, toggle] = useTicks(id);
  const [showIng, setShowIng] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const touch = useRef<number | null>(null);

  const goTo = (n: number) => {
    const next = Math.min(last, Math.max(0, n));
    setI(next);
    try { localStorage.setItem(key, String(next)); } catch { /* private mode */ }
  };

  useEffect(() => {
    closeRef.current?.focus();
    document.body.classList.add('no-scroll');
    return () => document.body.classList.remove('no-scroll');
  }, []);
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') goTo(i + 1);
      if (e.key === 'ArrowLeft') goTo(i - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const step = card.steps[i] ?? '';
  return (
    <div
      className="step-view" role="dialog" aria-modal="true" aria-label="Step by step"
      onTouchStart={(e) => { touch.current = e.touches[0]?.clientX ?? null; }}
      onTouchEnd={(e) => {
        const x0 = touch.current;
        const x1 = e.changedTouches[0]?.clientX;
        touch.current = null;
        if (x0 == null || x1 == null || Math.abs(x1 - x0) < 60) return;
        goTo(x1 < x0 ? i + 1 : i - 1);
      }}
    >
      <div className="step-top">
        <span className="hand">Step {i + 1} of {card.steps.length}</span>
        <button ref={closeRef} type="button" className="icon-btn" aria-label="Back to the full recipe" onClick={onClose}><CloseIcon /></button>
      </div>
      <div className="step-dots" aria-hidden="true">
        {card.steps.map((_, n) => <span key={n} className={n === i ? 'on' : n < i ? 'past' : ''} />)}
      </div>
      <div className="step-body" aria-live="polite">
        <p className="step-text">{step}</p>
        <StepTimers step={step} n={i + 1} big />
      </div>
      {card.ingredients.length > 0 && (
        <div className="step-ing">
          <button type="button" className="linkish start" aria-expanded={showIng} onClick={() => setShowIng(!showIng)}>
            {showIng ? 'Hide the ingredients' : `Ingredients (${ticks.length}/${card.ingredients.length} ready)`}
          </button>
          {showIng && <Checklist items={card.ingredients} ticks={ticks} toggle={toggle} />}
        </div>
      )}
      <div className="step-nav">
        <button type="button" className="btn ghost" disabled={i === 0} onClick={() => goTo(i - 1)}><BackIcon />Back</button>
        {i < last ? (
          <button type="button" className="btn" onClick={() => goTo(i + 1)}>Next<NextIcon /></button>
        ) : (
          <button type="button" className="btn" onClick={onClose}>All done</button>
        )}
      </div>
    </div>
  );
}
