// The step-by-step view: cook night, or any recipe from the recipe book. Each step shows the
// ingredients it uses, and the whole list is one tap away without losing your place.
import { useEffect, useMemo, useRef, useState } from 'react';
import { stepIngredients, type StepIngredient } from '../game/stepIngredients';
import type { RecipeCard } from '../game/types';
import { usePrefs } from '../prefs';
import { BackIcon, CloseIcon, ListIcon, NextIcon } from './icons';
import { Overlay, useOverlay } from './Overlay';
import { VideoButton } from './RecipeLink';
import { Checklist, StepTimers, useTicks } from './RecipeBits';
import { useWakeLock } from './useWakeLock';

/** The whole ingredient list, sliding up over the step. */
function IngredientSheet({ items, ticks, toggle, clear, mark, onClose }: {
  items: string[];
  ticks: number[];
  toggle: (i: number) => void;
  clear: () => void;
  mark: number[];
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useOverlay(onClose, closeRef);
  return (
    <Overlay>
      <div className="video-dim no-swipe" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="video-sheet ing-sheet sheet-up" role="dialog" aria-modal="true" aria-label="All the ingredients">
          <div className="video-top">
            <span className="grow stack tight">
              <strong>Ingredients</strong>
              <span className="small muted">{ticks.length} of {items.length} ready</span>
            </span>
            <button ref={closeRef} type="button" className="pill-btn" aria-label="Close the ingredients" onClick={onClose}><CloseIcon />Close</button>
          </div>
          <div className="ing-scroll">
            <Checklist items={items} ticks={ticks} toggle={toggle} mark={mark} />
          </div>
          {ticks.length > 0 && <button type="button" className="linkish start" onClick={clear}>Untick all</button>}
        </div>
      </div>
    </Overlay>
  );
}

const usedAgain = (x: StepIngredient, n: number) => (x.first < n ? `from step ${x.first + 1}` : x.next != null ? `also in step ${x.next + 1}` : '');

/**
 * One step at a time: big type, the step's ingredients, a timer button, swipe or tap to move on.
 * `id` keeps your place and your ticked ingredients on this phone: the round on cook night, the
 * stamp when cooking from the book.
 */
export function StepByStep({ id, card, title = '', link = '', onClose }: {
  id: string;
  card: RecipeCard;
  title?: string;
  link?: string;
  onClose: () => void;
}) {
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
  const [ticks, toggle, clear] = useTicks(id);
  const [list, setList] = useState(false);
  const exitRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const uses = useMemo(() => stepIngredients(card.steps, card.ingredients), [card]);
  const onTop = useOverlay(onClose, exitRef);

  const goTo = (n: number) => {
    const next = Math.min(last, Math.max(0, n));
    setI(next);
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    try { localStorage.setItem(key, String(next)); } catch { /* private mode */ }
  };
  /** Finished: the next time starts from step 1. */
  const finish = () => {
    try { localStorage.removeItem(key); } catch { /* private mode */ }
    onClose();
  };

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (!onTop()) return;
      if (e.key === 'ArrowRight') goTo(i + 1);
      if (e.key === 'ArrowLeft') goTo(i - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const step = card.steps[i] ?? '';
  const now = uses[i] ?? [];
  return (
    <Overlay>
      <div
        className="step-view cook-view" role="dialog" aria-modal="true" aria-label={title ? `${title}, step by step` : 'Step by step'}
        onTouchStart={(e) => { const t = e.touches[0]; touch.current = t && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; }}
        onTouchEnd={(e) => {
          const from = touch.current;
          const t = e.changedTouches[0];
          touch.current = null;
          // Touches on the sheets above bubble here too; only swipe when the step itself is on top.
          if (!from || !t || !onTop()) return;
          const dx = t.clientX - from.x;
          if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(t.clientY - from.y) * 1.5) return;
          goTo(dx < 0 ? i + 1 : i - 1);
        }}
      >
        <div className="step-bar">
          <button ref={exitRef} type="button" className="pill-btn" aria-label="Exit step by step" onClick={onClose}><CloseIcon />Exit</button>
          <span className="grow" />
          {link && <VideoButton link={link} />}
          {card.ingredients.length > 0 && (
            <button type="button" className="pill-btn" aria-haspopup="dialog" onClick={() => setList(true)}><ListIcon />Ingredients</button>
          )}
        </div>
        <div className="stack tight step-where">
          {title && <span className="eyebrow step-title">{title}</span>}
          <span className="hand step-count">Step {i + 1} of {card.steps.length}</span>
          <div className="step-dots" aria-hidden="true">
            {card.steps.map((_, n) => <span key={n} className={n === i ? 'on' : n < i ? 'past' : ''} />)}
          </div>
        </div>
        <div ref={bodyRef} className="step-body">
          <div className="step-in" key={i}>
            <p className={`step-text${step.length > 170 ? ' long' : ''}`} aria-live="polite">{step}</p>
            <StepTimers step={step} n={i + 1} big />
            {now.length > 0 && (
              <section className="step-needs" aria-label="Ingredients for this step">
                <span className="lab">For this step</span>
                <ul>
                  {now.map((x) => {
                    const on = ticks.includes(x.i);
                    const note = usedAgain(x, i);
                    return (
                      <li key={x.i}>
                        <button type="button" className={`need${on ? ' on' : ''}`} role="checkbox" aria-checked={on} onClick={() => toggle(x.i)}>
                          <span className="shop-box" aria-hidden="true" />
                          <span className="grow need-text">{card.ingredients[x.i]}</span>
                          {note && <span className="small muted need-note">{note}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>
        </div>
        {i < last && <p className="step-next small muted"><strong>Next:</strong> {card.steps[i + 1]}</p>}
        <div className="step-nav">
          <button type="button" className="btn ghost" disabled={i === 0} onClick={() => goTo(i - 1)}><BackIcon />Back</button>
          {i < last ? (
            <button type="button" className="btn" onClick={() => goTo(i + 1)}>Next<NextIcon /></button>
          ) : (
            <button type="button" className="btn" onClick={finish}>All done</button>
          )}
        </div>
      </div>
      {list && <IngredientSheet items={card.ingredients} ticks={ticks} toggle={toggle} clear={clear} mark={now.map((x) => x.i)} onClose={() => setList(false)} />}
    </Overlay>
  );
}
