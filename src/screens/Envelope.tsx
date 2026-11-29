// The cook taps the envelope: the flap swings open, the letter slides up, and leaves fall.
import { useEffect, useRef, useState } from 'react';
import { openRound } from '../game/rules';
import type { Round } from '../game/types';
import { errText, useKit } from '../kit';
import { Cat, useCats } from '../ui/Cat';
import { Paw } from '../ui/icons';

export function SceneBits({ r }: { r: Round }) {
  if (!r.playlist && !r.drinks && !r.table) return null;
  return (
    <div className="soft">
      <h3>The scene</h3>
      {r.playlist && <p className="small"><strong>Playlist:</strong> {r.playlist}</p>}
      {r.drinks && <p className="small"><strong>Drinks:</strong> {r.drinks}</p>}
      {r.table && <p className="small"><strong>Table:</strong> {r.table}</p>}
    </div>
  );
}

export function EnvelopeScreen() {
  const { duo, game, me, name, go, say, dropLeaves, reduced } = useKit();
  const { guard } = useCats();
  const [opening, setOpening] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const r = game.round;
  if (!r) {
    return (
      <div className="card center">
        <Cat role="dice" size={84} />
        <h2>No envelope right now</h2>
        <p className="muted">New envelopes show up on Home.</p>
        <button className="btn ghost" type="button" onClick={() => go('home')}>Back home</button>
      </div>
    );
  }
  if (r.cook !== me) {
    return (
      <div className="card center">
        <Cat role="guard" size={84} />
        <h2>This one is for {name(r.cook)}</h2>
        <p className="muted">You sealed {r.recipe}. No peeking at your own envelope.</p>
        <button className="btn ghost" type="button" onClick={() => go('home')}>Back home</button>
      </div>
    );
  }

  const opened = r.status === 'opened' || opening;

  function open() {
    if (opening || r!.status !== 'sealed') return;
    setOpening(true);
    dropLeaves();
    timer.current = window.setTimeout(async () => {
      try {
        await duo.update((cur) => openRound(cur, me, new Date()));
        void duo.ping('opened');
      } catch (e) {
        say(errText(e), 'guard');
      }
      setOpening(false);
    }, reduced ? 0 : 1300);
  }

  return (
    <>
      <div className="stack" style={{ gap: 4 }}>
        <span className="hand">This weekend's dinner</span>
        <h1>{opened ? `${r.cuisine} night!` : "Something's cooking..."}</h1>
      </div>
      <div className="stage">
        <div className={`env ${opened ? 'open' : 'idle'}`}>
          <div className="back" />
          <div className="letter">
            <span className="eyebrow" style={{ color: 'var(--ink-2)' }}>You're cooking</span>
            <span className="rec">{opened ? r.recipe : ''}</span>
            {opened && (
              <div className="tags">
                <span className="tag">{r.cuisine}</span>
                {r.wild && <span className="tag rose">Wild card</span>}
              </div>
            )}
          </div>
          <div className="front" />
          <div className="flap" />
          <div className="seal"><Paw size={30} /></div>
          <button type="button" className="hit" aria-label="Open the envelope" disabled={opened} onClick={open} />
        </div>
        <div className="guard"><Cat role="guard" size={76} /></div>
      </div>
      {!opened ? (
        <div className="stack center-text" style={{ gap: 4 }}>
          <strong>Tap the envelope to open it</strong>
          <span className="muted small">{guard.name} has been guarding it all day.</span>
        </div>
      ) : (
        !opening && (
          <div className="stack rise" style={{ gap: 12 }}>
            <SceneBits r={r} />
            <button className="btn" type="button" onClick={() => go('cook')}>Let's cook</button>
          </div>
        )
      )}
    </>
  );
}
