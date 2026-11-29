// Cook night: the recipe, the scene, the one lifeline, and stamping the passport.
import { useEffect, useRef, useState } from 'react';
import { callLifeline, TASKS } from '../game/rules';
import { errText, useKit } from '../kit';
import { Cat, useCats } from '../ui/Cat';
import { DocIcon } from '../ui/icons';
import { SceneBits } from './Envelope';
import type { RecipeCard } from '../game/types';
import { isVideoLink } from '../game/caption';

// Ticked ingredients stay ticked on this phone for the night, so a reload doesn't lose your place.
function useTicks(roundId: string) {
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

function RecipeCardView({ roundId, card }: { roundId: string; card: RecipeCard }) {
  const [ticks, toggle] = useTicks(roundId);
  const meta = [card.minutes ? `${card.minutes} min` : '', card.serves ? `Serves ${card.serves}` : '', card.site ? `From ${card.site}` : '']
    .filter(Boolean).join(' · ');
  return (
    <section className="ruled recipe-card" aria-label="The recipe">
      {meta && <span className="hand" style={{ fontSize: 19 }}>{meta}</span>}
      {card.ingredients.length > 0 && (
        <div className="stack" style={{ gap: 4 }}>
          <h3>Ingredients <span className="small muted" style={{ fontWeight: 400 }}>{ticks.length}/{card.ingredients.length} ready</span></h3>
          <ul className="checklist">
            {card.ingredients.map((ing, i) => (
              <li key={i}>
                <label>
                  <input type="checkbox" checked={ticks.includes(i)} onChange={() => toggle(i)} />
                  <span>{ing}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
      {card.steps.length > 0 && (
        <div className="stack" style={{ gap: 8 }}>
          <h3>Steps</h3>
          <ol className="steps">
            {card.steps.map((st, i) => <li key={i}><span>{st}</span></li>)}
          </ol>
        </div>
      )}
    </section>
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
