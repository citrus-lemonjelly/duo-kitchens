// The step-by-step view: cook night, or any recipe from the recipe book. Each step shows the
// ingredients it uses, and the whole list is one tap away without losing your place.
import { useEffect, useMemo, useRef, useState } from 'react';
import { stepIngredients, type StepIngredient } from '../game/stepIngredients';
import type { RecipeCard } from '../game/types';
import { errText, useKit } from '../kit';
import { usePrefs } from '../prefs';
import { FullCat, useCats, WalkCat } from './Cat';
import { BackIcon, CloseIcon, ListIcon, NextIcon } from './icons';
import { Overlay, useOverlay } from './Overlay';
import { VideoButton } from './RecipeLink';
import { PawConfetti } from './PawConfetti';
import { Checklist, useTicks } from './RecipeBits';
import { TimerCards } from './TimerCards';
import { ScaleRow, useScale, type Scale } from './Scale';
import { useWakeLock } from './useWakeLock';

/** The whole ingredient list, sliding up over the step. */
function IngredientSheet({ items, sc, ticks, toggle, clear, mark, onClose }: {
  items: string[];
  sc: Scale;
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
            <ScaleRow sc={sc} />
            <Checklist items={items} ticks={ticks} toggle={toggle} mark={mark} swaps />
          </div>
          {ticks.length > 0 && <button type="button" className="linkish start" onClick={clear}>Untick all</button>}
        </div>
      </div>
    </Overlay>
  );
}

/** "Not right?": choose which ingredients this step uses. */
function FixSheet({ n, items, start, own, save, onClose }: {
  n: number;
  items: string[];
  start: number[];
  /** You've fixed this step before, so it can go back to being worked out. */
  own: boolean;
  save: (list: number[] | null) => Promise<void>;
  onClose: () => void;
}) {
  const { say } = useKit();
  const [picked, setPicked] = useState(start);
  const [busy, setBusy] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  useOverlay(onClose, closeRef);
  async function done(list: number[] | null) {
    setBusy(true);
    try {
      await save(list);
      onClose();
    } catch (e) {
      say(errText(e), 'dice');
      setBusy(false);
    }
  }
  return (
    <Overlay>
      <div className="video-dim no-swipe" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="video-sheet ing-sheet sheet-up" role="dialog" aria-modal="true" aria-label={`Ingredients for step ${n}`}>
          <div className="video-top">
            <span className="grow stack tight">
              <strong>What does step {n} use?</strong>
              <span className="small muted">Pick them once and both phones remember.</span>
            </span>
            <button ref={closeRef} type="button" className="pill-btn" aria-label="Close without saving" onClick={onClose}><CloseIcon />Close</button>
          </div>
          <div className="ing-scroll fix-list">
            <Checklist items={items} ticks={picked} toggle={(i) => setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]))} />
          </div>
          <div className="row" style={{ gap: 12 }}>
            {own && <button type="button" className="linkish" disabled={busy} onClick={() => void done(null)}>Work it out for me</button>}
            <span className="grow" />
            <button type="button" className="btn small" disabled={busy} onClick={() => void done(picked)}>{busy ? 'Saving...' : 'Save'}</button>
          </div>
        </div>
      </div>
    </Overlay>
  );
}

const usedAgain = (x: StepIngredient, n: number) => (x.first < n ? `from step ${x.first + 1}` : x.next != null ? `also in step ${x.next + 1}` : '');

/** How far along you are: one of your cats walks the bar, and turns round if you go back. */
function CatTrack({ i, of }: { i: number; of: number }) {
  const { chef } = useCats();
  const [walk, setWalk] = useState<'' | 'on' | 'back'>('');
  const was = useRef(i);
  useEffect(() => {
    if (was.current === i) return;
    setWalk(i > was.current ? 'on' : 'back');
    was.current = i;
    const t = window.setTimeout(() => setWalk(''), 950);
    return () => window.clearTimeout(t);
  }, [i]);
  const at = of > 1 ? i / (of - 1) : 1;
  return (
    <div className="cat-track" aria-hidden="true">
      <span className="cat-track-cat" style={{ left: `calc((100% - 86px) * ${at})` }}><WalkCat cat={chef} walking={walk !== ''} back={walk === 'back'} /></span>
      <span className="cat-track-bar"><span style={{ width: `calc(52px + (100% - 52px) * ${at})` }} /></span>
    </div>
  );
}

/** All the steps are done: the cats sit up for dinner. */
function Finished({ title, onBack, onClose }: { title: string; onBack: () => void; onClose: () => void }) {
  const { all } = useCats();
  const doneRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { doneRef.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="cooked">
      <div className="cooked-cats">{all.slice(0, 3).map((c) => <FullCat key={c.id} cat={c} size={100} className="jump" />)}</div>
      <h1>All done</h1>
      {title && <p className="hand">{title}. Purrfect.</p>}
      <button ref={doneRef} type="button" className="btn" onClick={onClose}>Finish</button>
      <button type="button" className="linkish" onClick={onBack}>Back to the last step</button>
      <PawConfetti />
    </div>
  );
}

/**
 * One step at a time: big type, the step's ingredients, a timer button, swipe or tap to move on.
 * `id` keeps your place and your ticked ingredients on this phone: the round on cook night, the
 * stamp when cooking from the book.
 */
export function StepByStep({ id, card, title = '', link = '', onFix, onClose }: {
  id: string;
  card: RecipeCard;
  title?: string;
  link?: string;
  /** Saves which ingredients each step uses, where the recipe can be changed. */
  onFix?: (uses: RecipeCard['uses']) => Promise<void>;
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
  const [fix, setFix] = useState(false);
  const [done, setDone] = useState(false);
  const sc = useScale(id, title, card);
  const exitRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const uses = useMemo(() => stepIngredients(card.steps, card.ingredients, card.uses), [card]);
  const onTop = useOverlay(onClose, exitRef);

  const goTo = (n: number) => {
    if (done) return;
    const next = Math.min(last, Math.max(0, n));
    setI(next);
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    try { localStorage.setItem(key, String(next)); } catch { /* private mode */ }
  };
  /** Finished: the next time starts from step 1. */
  const finish = () => {
    try { localStorage.removeItem(key); } catch { /* private mode */ }
    setDone(true);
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
  const canFix = !!onFix && card.ingredients.length > 0;
  const saveFix = async (picked: number[] | null) => {
    const { [i]: _was, ...rest } = card.uses ?? {};
    await onFix!(picked ? { ...rest, [i]: picked } : rest);
  };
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
        {done && <Finished title={title} onBack={() => setDone(false)} onClose={onClose} />}
        {!done && <>
        <div className="step-bar">
          <button ref={exitRef} type="button" className="pill-btn" aria-label="Exit step by step" onClick={onClose}><CloseIcon />Exit</button>
          <span className="grow" />
          {link && <VideoButton link={link} />}
          {card.ingredients.length > 0 && (
            <button type="button" className="pill-btn" aria-haspopup="dialog" onClick={() => setList(true)}><ListIcon />Ingredients</button>
          )}
        </div>
        <div className="stack tight step-where">
          <div className="row step-head">
            <span className="eyebrow step-title grow">{title}</span>
            <span className="hand step-count">Step {i + 1} of {card.steps.length}</span>
          </div>
          <CatTrack i={i} of={card.steps.length} />
        </div>
        <div ref={bodyRef} className="step-body">
          <div className="step-in" key={i}>
            <p className={`step-text${step.length > 170 ? ' long' : ''}`} aria-live="polite">{step}</p>
            {now.length > 0 && (
              <section className="step-needs" aria-label="Ingredients for this step">
                <div className="row needs-top">
                  <span className="lab grow">For this step{sc.factor !== 1 && <span className="small muted lab-note"> for {sc.cooking}</span>}</span>
                  {canFix && <button type="button" className="linkish fix-btn" onClick={() => setFix(true)}>Not right?</button>}
                </div>
                <ul>
                  {now.map((x) => {
                    const on = ticks.includes(x.i);
                    const note = usedAgain(x, i);
                    return (
                      <li key={x.i}>
                        <button type="button" className={`need${on ? ' on' : ''}`} role="checkbox" aria-checked={on} onClick={() => toggle(x.i)}>
                          <span className="shop-box" aria-hidden="true" />
                          <span className="grow need-text">{sc.ingredients[x.i]}</span>
                          {note && <span className="small muted need-note">{note}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
            {now.length === 0 && canFix && <button type="button" className="linkish start fix-btn" onClick={() => setFix(true)}>Add this step's ingredients</button>}
            <TimerCards step={step} n={i + 1} />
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
        </>}
      </div>
      {list && <IngredientSheet items={sc.ingredients} sc={sc} ticks={ticks} toggle={toggle} clear={clear} mark={now.map((x) => x.i)} onClose={() => setList(false)} />}
      {fix && <FixSheet n={i + 1} items={sc.ingredients} start={now.map((x) => x.i)} own={!!card.uses?.[i]} save={saveFix} onClose={() => setFix(false)} />}
    </Overlay>
  );
}
