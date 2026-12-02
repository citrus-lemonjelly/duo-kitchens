// Cook night: the recipe (with timers and a step-by-step view), the scene, the one lifeline,
// and stamping the passport. The screen stays on while you cook, if you like.
import { useEffect, useMemo, useRef, useState } from 'react';
import { guessServes, parseServes, scaleIngredient } from '../game/grocery';
import { COOKING_FOR } from '../ui/AddToGroceries';
import { Stepper } from '../ui/RecipesNav';
import { callLifeline, TASKS } from '../game/rules';
import { errText, useKit } from '../kit';
import { Cat, useCats } from '../ui/Cat';
import { BulbIcon } from '../ui/icons';
import { SceneBits } from './Envelope';
import type { RecipeCard } from '../game/types';
import { setPrefs, usePrefs } from '../prefs';
import { cardMeta, Checklist, StepList, useTicks } from '../ui/RecipeBits';
import { RecipeLink } from '../ui/RecipeLink';
import { StepByStep } from '../ui/StepByStep';
import { canWakeLock, useWakeLock } from '../ui/useWakeLock';

/** How many you're cooking for tonight and how many the recipe makes, kept per round on this phone. */
function useScale(roundId: string, recipe: string, card: RecipeCard) {
  const { snap } = useKit();
  const key = `duo-scale-${roundId}`;
  const row = snap.groceries.find((g) => g.kind === 'recipe' && g.text.toLowerCase() === recipe.toLowerCase());
  const stated = parseServes(card.serves) ?? row?.makes ?? null;
  const guess = guessServes(card.ingredients);
  const [v, setV] = useState<{ cooking: number; makes: number }>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(key) ?? 'null') as { cooking?: unknown; makes?: unknown } | null;
      if (raw && Number.isInteger(raw.cooking) && Number.isInteger(raw.makes)) return { cooking: raw.cooking as number, makes: raw.makes as number };
    } catch { /* private mode */ }
    const makes = stated ?? guess ?? COOKING_FOR;
    return { cooking: row?.servings ?? COOKING_FOR, makes };
  });
  const set = (patch: Partial<typeof v>) => {
    const next = { ...v, ...patch };
    setV(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* private mode */ }
  };
  return { ...v, set, known: stated != null, guessed: stated == null && guess != null };
}

function RecipeCardView({ roundId, recipe, link, card }: { roundId: string; recipe: string; link: string; card: RecipeCard }) {
  const [ticks, toggle] = useTicks(roundId);
  const [focus, setFocus] = useState(false);
  const [changeMakes, setChangeMakes] = useState(false);
  const sc = useScale(roundId, recipe, card);
  const factor = sc.cooking / sc.makes;
  const scaled = useMemo<RecipeCard>(
    () => (factor === 1 ? card : { ...card, ingredients: card.ingredients.map((l) => scaleIngredient(l, factor)) }),
    [card, factor],
  );
  const meta = cardMeta(card);
  return (
    <section className="ruled recipe-card" aria-label="The recipe">
      {meta && <span className="hand" style={{ fontSize: 19 }}>{meta}</span>}
      {card.ingredients.length > 0 && (
        <div className="cook-scale">
          <div className="row" style={{ gap: 10 }}>
            <span className="stack tight grow">
              <span className="lab">Cooking for</span>
              <span className="small muted">
                {sc.known ? `Recipe makes ${sc.makes}` : sc.guessed ? `Looks like it makes about ${sc.makes}` : `Makes ${sc.makes}?`}
                {' · '}
                <button type="button" className="linkish inline" aria-expanded={changeMakes} onClick={() => setChangeMakes(!changeMakes)}>{changeMakes ? 'Done' : 'Change'}</button>
              </span>
            </span>
            <Stepper value={sc.cooking} label="Cooking for" onChange={(n) => sc.set({ cooking: n })} />
          </div>
          {changeMakes && (
            <div className="row rise" style={{ gap: 10 }}>
              <span className="small grow">How many the recipe makes as written</span>
              <Stepper value={sc.makes} label="The recipe makes" onChange={(n) => sc.set({ makes: n })} />
            </div>
          )}
          {factor !== 1 && <span className="small cook-scaled">Amounts are {factor > 1 ? 'scaled up' : 'scaled down'} ×{Number(factor.toFixed(2))}. Check spices and salt by taste.</span>}
        </div>
      )}
      {card.ingredients.length > 0 && (
        <div className="stack" style={{ gap: 4 }}>
          <h3>Ingredients <span className="small muted" style={{ fontWeight: 400 }}>{ticks.length}/{card.ingredients.length} ready</span></h3>
          <Checklist items={scaled.ingredients} ticks={ticks} toggle={toggle} />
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
      {focus && <StepByStep id={roundId} title={recipe} link={link} card={scaled} onClose={() => setFocus(false)} />}
    </section>
  );
}

/** "Keep the screen on": a small lightbulb in the corner, lit while it's on. Remembered on this phone. */
function AwakeBulb() {
  const prefs = usePrefs();
  useWakeLock(prefs.awake);
  if (!canWakeLock()) return null;
  const flip = () => setPrefs({ awake: !prefs.awake, awakeTip: true });
  return (
    <button
      type="button" className={`bulb${prefs.awake ? ' on' : ''}`} aria-pressed={prefs.awake}
      aria-label="Keep the screen on" title={prefs.awake ? 'The screen stays on' : 'The screen can sleep'} onClick={flip}
    >
      <BulbIcon />
    </button>
  );
}

/** The first time a phone sees cook night: a note with a hand-drawn arrow pointing at the bulb. */
function BulbTip() {
  const prefs = usePrefs();
  if (prefs.awakeTip || !canWakeLock()) return null;
  return (
    <div className="bulb-tip rise" role="note">
      <svg className="bulb-arrow" width="70" height="48" viewBox="0 0 70 48" aria-hidden="true">
        <path d="M8 46c4-14 16-8 24-18s10-16 24-23" />
        <path d="M47 3.5l9.5 1.2-4.2 8.3" />
      </svg>
      <p className="hand">Sticky fingers? The little bulb keeps your screen awake until dinner's done.</p>
      <div className="row" style={{ gap: 8 }}>
        <span className="small muted grow">{prefs.awake ? "It's on now. Tap it to let the screen sleep." : 'Tap it to turn it on.'}</span>
        <button type="button" className="btn small" onClick={() => setPrefs({ awakeTip: true })}>Got it</button>
      </div>
    </div>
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
      <div className="row cook-head" style={{ alignItems: 'flex-start', gap: 10 }}>
        <div className="grow stack" style={{ gap: 4 }}>
          <span className="hand">Cook night · {r.cuisine}</span>
          <h1>{r.recipe}</h1>
          <p className="muted">Picked by {name(r.picker)}, cooked by {name(r.cook)}.</p>
        </div>
        {me === r.cook && <AwakeBulb />}
        {me === r.cook && <BulbTip />}
      </div>
      {isUrl ? (
        <RecipeLink link={link} />
      ) : (
        link && (
          <div className="soft">
            <h3>Recipe notes</h3>
            <p className="small" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{link}</p>
          </div>
        )
      )}
      {r.card && <RecipeCardView roundId={r.id} recipe={r.recipe} link={link} card={r.card} />}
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
