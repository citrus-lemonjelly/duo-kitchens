// Running kitchen timers, pinned above the tab bar on every screen. Rings when one ends.
import { useEffect, useRef, useState } from 'react';
import { clock } from '../game/timers';
import { useKit } from '../kit';
import { usePrefs } from '../prefs';
import { addMinute, anyRunning, cancelTimer, ringDue, useOnScreen, useTimers } from '../timers';
import { NapCat, PeekCat } from './Cat';
import { useWakeLock } from './useWakeLock';

export function TimerDock() {
  const { say } = useKit();
  const list = useTimers();
  const here = useOnScreen();
  const shown = list.filter((t) => !here.includes(t.label));
  const prefs = usePrefs();
  const [now, setNow] = useState(() => Date.now());
  const running = anyRunning(list);
  const ref = useRef<HTMLElement>(null);
  useWakeLock(running && prefs.awake);

  // Pages leave room for the dock: its height goes in --dock-h for the CSS.
  useEffect(() => {
    const el = ref.current;
    const root = document.documentElement;
    if (!el) {
      root.style.removeProperty('--dock-h');
      return;
    }
    const ro = new ResizeObserver(() => root.style.setProperty('--dock-h', `${Math.ceil(el.getBoundingClientRect().height)}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty('--dock-h');
    };
  }, [shown.length > 0]);

  useEffect(() => {
    if (!list.length) return;
    const tick = () => {
      setNow(Date.now());
      const rang = ringDue();
      if (rang.length) say(rang.length === 1 ? `Time's up: ${rang[0]}` : `Time's up: ${rang.join(', ')}`, 'chef');
    };
    tick();
    const id = window.setInterval(tick, 500);
    // Coming back to the app after the phone slept: check straight away.
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [list.length, say]);

  if (!shown.length) return null;
  return (
    <section ref={ref} className="timer-dock" aria-label="Kitchen timers">
      <div className="timer-dock-in">
        {shown.map((t) => {
          const left = (t.endsAt - now) / 1000;
          const done = t.rang || left <= 0;
          return (
            <div key={t.id} className="timer-wrap">
            {/* When it rings, a cat pops up over the edge to make sure you heard. */}
            {done && <PeekCat role="chef" size={46} className="timer-peek" />}
            <div className={`timer${done ? ' done' : ''}`}>
              {!done && <NapCat role="dice" size={26} />}
              <span className="grow stack tight">
                <strong className="time" aria-live={done ? 'assertive' : 'off'}>{done ? "Time's up!" : clock(left)}</strong>
                <span className="small">{t.label}</span>
              </span>
              <button type="button" className="t-btn" onClick={() => addMinute(t.id)} aria-label={`Add a minute to ${t.label}`}>+1 min</button>
              <button type="button" className="t-btn" onClick={() => cancelTimer(t.id)} aria-label={`${done ? 'Dismiss' : 'Stop'} ${t.label}`}>{done ? 'OK' : 'Stop'}</button>
            </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
