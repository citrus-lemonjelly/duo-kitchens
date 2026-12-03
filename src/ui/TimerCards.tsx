// The timers in the step on screen. A cat sits by each one, naps while it runs, and jumps up in a
// chef hat when time's up. The dock leaves these out while they're showing here.
import { useEffect, useState } from 'react';
import { clock, timersIn } from '../game/timers';
import { addMinute, cancelTimer, setOnScreen, startTimer, useTimers } from '../timers';
import { FullCat, useCats } from './Cat';
import { TimerIcon } from './icons';

export function TimerCards({ step, n }: { step: string; n: number }) {
  const found = timersIn(step);
  const labels = found.map((t) => `Step ${n} · ${t.label}`);
  const key = labels.join('|');
  const list = useTimers();
  const { dice } = useCats();
  const mine = list.filter((t) => labels.includes(t.label));
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setOnScreen(key ? key.split('|') : []);
    return () => setOnScreen([]);
  }, [key]);
  useEffect(() => {
    if (!mine.length) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [mine.length]);

  if (!found.length) return null;
  return (
    <div className="timer-cards">
      {found.map((t, k) => {
        const label = labels[k]!;
        const run = mine.find((x) => x.label === label);
        if (!run) {
          return (
            <button key={label} type="button" className="tcard" aria-label={`Start a ${t.label} timer for step ${n}`} onClick={() => startTimer(label, t.seconds)}>
              <FullCat cat={dice} size={44} />
              <span className="grow stack tight"><strong className="time">{t.label}</strong><span className="small">Start the timer</span></span>
              <TimerIcon size={24} />
            </button>
          );
        }
        const left = (run.endsAt - now) / 1000;
        const done = run.rang || left <= 0;
        return (
          <div key={label} className={`tcard on${done ? ' done' : ''}`} role="group" aria-label={`${t.label} timer`}>
            <FullCat key={done ? 'up' : 'nap'} cat={dice} size={done ? 44 : 62} pose={done ? 'sit' : 'loaf'} hat={done} className={done ? 'jump' : undefined} />
            <span className="grow stack tight">
              <strong className="time" aria-live={done ? 'assertive' : 'off'}>{done ? "Time's up!" : clock(left)}</strong>
              <span className="small">{done ? t.label : <>{dice.name} is napping <span className="hand zz" aria-hidden="true">z z</span></>}</span>
            </span>
            <span className="tcard-btns">
              <button type="button" className="t-btn" aria-label={`Add a minute to the ${t.label} timer`} onClick={() => addMinute(run.id)}>+1 min</button>
              <button type="button" className="t-btn" aria-label={`${done ? 'Dismiss' : 'Stop'} the ${t.label} timer`} onClick={() => cancelTimer(run.id)}>{done ? 'OK' : 'Stop'}</button>
            </span>
          </div>
        );
      })}
    </div>
  );
}
