// Cook night: the recipe (with timers and a step-by-step view), the scene, the one lifeline,
// and stamping the passport. The screen stays on while you cook, if you like.
import { useEffect, useRef, useState } from 'react';
import { callLifeline, TASKS } from '../game/rules';
import { errText, useKit } from '../kit';
import { Cat, useCats } from '../ui/Cat';
import { BackIcon, CloseIcon, DocIcon, NextIcon } from '../ui/icons';
import { SceneBits } from './Envelope';
import type { RecipeCard } from '../game/types';
import { isVideoLink } from '../game/caption';
import { setPrefs, usePrefs } from '../prefs';
import { cardMeta, Checklist, StepList, StepTimers, useTicks } from '../ui/RecipeBits';
import { canWakeLock, useWakeLock } from '../ui/useWakeLock';

/** Cook night, one step at a time: big type, a timer button, swipe or tap to move on. */
function StepByStep({ roundId, card, onClose }: { roundId: string; card: RecipeCard; onClose: () => void }) {
  const key = `duo-step-${roundId}`;
  const last = card.steps.length - 1;
  const [i, setI] = useState(() => {
    try {
      const n = Number(localStorage.getItem(key));
      return Number.isInteger(n) && n >= 0 && n <= last ? n : 0;
    } catch {
      return 0;
    }
  });
  const [ticks, toggle] = useTicks(roundId);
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

function RecipeCardView({ roundId, card }: { roundId: string; card: RecipeCard }) {
  const [ticks, toggle] = useTicks(roundId);
  const [focus, setFocus] = useState(false);
  const meta = cardMeta(card);
  return (
    <section className="ruled recipe-card" aria-label="The recipe">
      {meta && <span className="hand" style={{ fontSize: 19 }}>{meta}</span>}
      {card.ingredients.length > 0 && (
        <div className="stack" style={{ gap: 4 }}>
          <h3>Ingredients <span className="small muted" style={{ fontWeight: 400 }}>{ticks.length}/{card.ingredients.length} ready</span></h3>
          <Checklist items={card.ingredients} ticks={ticks} toggle={toggle} />
        </div>
      )}
      {card.steps.length > 0 && (
        <div className="stack" style={{ gap: 8 }}>
          <div className="row" style={{ gap: 8 }}>
            <h3 className="grow">Steps</h3>
            <button type="button" className="btn small" onClick={() => setFocus(true)}>Step by step</button>
          </div>
          <StepList steps={card.steps} timers />
        </div>
      )}
      {focus && <StepByStep roundId={roundId} card={card} onClose={() => setFocus(false)} />}
    </section>
  );
}

/** "Keep the screen on" for cook night, remembered on this phone. */
function AwakeSwitch() {
  const prefs = usePrefs();
  useWakeLock(prefs.awake);
  if (!canWakeLock()) return null;
  return (
    <label className="switch-row">
      <span className="grow stack tight">
        <strong>Keep the screen on</strong>
        <span className="small muted">So it doesn't lock while your hands are busy.</span>
      </span>
      <input type="checkbox" role="switch" className="switch" checked={prefs.awake} onChange={(e) => setPrefs({ awake: e.target.checked })} />
    </label>
  );
}

export function CookScreen() {
  const { duo, game, me, name, go, say, stampOverlay, setHighlight } = useKit();
  const { guard } = useCats();
  const [task, setTask] = useState<string>(TASKS[0]);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const r = game.round;
  if (!r || r.status !== 'opened') {
    return (
      <div className="card center">
        <Cat role="dice" size={84} />
        <h2>No cook night yet</h2>
        <p className="muted">Cook night starts once the envelope is opened.</p>
        <button className="btn ghost" type="button" onClick={() => go('home')}>Back home</button>
      </div>
    );
  }

  const link = r.link.trim();
  const isUrl = /^https?:\/\/\S+$/.test(link);

  async function lifeline() {
    if (busy) return;
    setBusy(true);
    try {
      await duo.update((cur) => callLifeline(cur, me, task, new Date()));
      say(`${name(r!.picker)} has been called in for ${task.toLowerCase()}.`, 'guard');
      void duo.ping('lifeline');
    } catch (e) {
      say(errText(e), 'guard');
    }
    setBusy(false);
  }

  async function done() {
    if (busy) return;
    if (!confirm) {
      setConfirm(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setConfirm(false), 4000);
      return;
    }
    window.clearTimeout(timer.current);
    setConfirm(false);
    setBusy(true);
    const cuisine = r!.cuisine;
    try {
      const id = await duo.finish();
      void duo.ping('done');
      setHighlight(id);
      stampOverlay(`${cuisine} stamped!`, 1300);
      go('passport');
    } catch (e) {
      say(errText(e), 'dice');
      setBusy(false);
    }
  }

  return (
    <>
      <div className="stack" style={{ gap: 4 }}>
        <span className="hand">Cook night · {r.cuisine}</span>
        <h1>{r.recipe}</h1>
        <p className="muted">Picked by {name(r.picker)}, cooked by {name(r.cook)}.</p>
      </div>
      {isUrl ? (
        <a className="btn ghost" href={link} target="_blank" rel="noopener noreferrer"><DocIcon />{isVideoLink(link) ? 'Watch the video' : 'Open the recipe'}</a>
      ) : (
        link && (
          <div className="soft">
            <h3>Recipe notes</h3>
            <p className="small" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{link}</p>
          </div>
        )
      )}
      {me === r.cook && <AwakeSwitch />}
      {r.card && <RecipeCardView roundId={r.id} card={r.card} />}
      <SceneBits r={r} />
      <section className="card">
        <div className="row">
          <div className={r.lifeline ? '' : 'breathe'}><Cat role="guard" size={60} hat /></div>
          <div className="grow stack tight">
            <h2>The lifeline</h2>
            <span className="small muted">{r.lifeline ? 'Used tonight' : `One per meal. ${guard.name} says use it wisely.`}</span>
          </div>
        </div>
        {me === r.cook ? (
          r.lifeline ? (
            <div className="soft rise">
              <strong>{name(r.picker)} is on {r.lifeline.task.toLowerCase()} duty.</strong>
              <span className="small muted">That was your one lifeline. The rest is all you.</span>
            </div>
          ) : (
            <>
              <p className="small" style={{ fontWeight: 800 }}>Call {name(r.picker)} in for one task:</p>
              <div className="chips">
                {TASKS.map((t) => (
                  <button key={t} type="button" className={`chip${task === t ? ' on' : ''}`} aria-pressed={task === t} onClick={() => setTask(t)}>{t}</button>
                ))}
              </div>
              <button className="btn caramel" type="button" disabled={busy} onClick={lifeline}>Call in the sous-chef</button>
            </>
          )
        ) : r.lifeline ? (
          <div className="soft">
            <strong>You've been called in: {r.lifeline.task}.</strong>
            <span className="small muted">Go help, then back out of the kitchen.</span>
          </div>
        ) : (
          <p className="muted small">{name(r.cook)} still has their lifeline. Stay close.</p>
        )}
      </section>
      <button className="btn" type="button" disabled={busy} onClick={done}>
        {busy ? 'Stamping...' : confirm ? 'Tap again to stamp the passport' : "Dinner's done! Add to passport"}
      </button>
    </>
  );
}
