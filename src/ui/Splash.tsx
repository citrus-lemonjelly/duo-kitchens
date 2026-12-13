// The opening splash, when the app opens fresh: paw prints trot across, your cats walk in after them,
// the paw badge bounces down over their heads, and the name hops in a letter at a time. Tap anywhere to skip.
import { useEffect, useState, type CSSProperties } from 'react';
import { DEFAULT_CATS } from '../game/cats';
import { peekSharedLink } from '../handoff';
import { usePrefs, wantsReducedMotion } from '../prefs';
import { WalkCat } from './Cat';
import { Paw } from './icons';

const STAY = 3000;
const CALM_STAY = 900;
const OUT = 380;
const SEEN = 'duo-splash-seen';
const NAME = 'Duo Kitchens';

const delay = (s: number): CSSProperties => ({ animationDelay: `${s}s` });

/** Once each time the app is opened, not when it's reloaded for an update or a recipe is shared in. */
function shouldPlay(): boolean {
  const q = new URLSearchParams(location.search);
  if (q.has('splash')) return true;
  try {
    if (sessionStorage.getItem(SEEN)) return false;
    sessionStorage.setItem(SEEN, '1');
  } catch { /* private mode: play it */ }
  // A recipe shared in from another app: straight to saving it.
  return !q.has('save') && !peekSharedLink();
}

// Decided once as the app starts (React may set components up twice while developing).
const PLAY = shouldPlay();

/** The paw prints the parade leaves, in a gentle wave across the lower screen. */
const PRINTS = Array.from({ length: 9 }, (_, i) => ({ x: 6 + i * 10.5, y: 78 - Math.sin(i / 2.2) * 9 + (i % 2 ? 4 : -4), r: i % 2 ? 92 : 68 }));

export function Splash() {
  const prefs = usePrefs();
  const [on, setOn] = useState(PLAY);
  const [leaving, setLeaving] = useState(false);
  const [walking, setWalking] = useState(true);
  const calm = wantsReducedMotion(prefs);
  const cats = (prefs.lastCats?.length ? prefs.lastCats : DEFAULT_CATS).slice(0, 3);

  useEffect(() => {
    if (!on) return;
    const stay = calm ? CALM_STAY : STAY;
    const w = window.setTimeout(() => setWalking(false), 1500);
    const a = window.setTimeout(() => setLeaving(true), stay);
    const b = window.setTimeout(() => setOn(false), stay + OUT);
    return () => { window.clearTimeout(w); window.clearTimeout(a); window.clearTimeout(b); };
  }, [on, calm]);

  if (!on) return null;
  const skip = () => {
    setLeaving(true);
    window.setTimeout(() => setOn(false), OUT);
  };
  return (
    <div className={`splash${calm ? ' calm' : ''}${leaving ? ' leaving' : ''}`} role="presentation" onClick={skip}>
      <div className="splash-scene">
        <div className="parade-prints" aria-hidden="true">
          {PRINTS.map((p, i) => (
            <span key={i} style={{ left: `${p.x}%`, top: `${p.y}%`, transform: `rotate(${p.r}deg)`, ...delay(0.1 + i * 0.09) }}>
              <Paw size={26} color="currentColor" />
            </span>
          ))}
        </div>
        <div className="parade-top">
          <span className="parade-badge"><span className="splash-badge"><Paw size={57} color="#FBEAE6" /></span></span>
          <div className="splash-words" style={delay(1.55)}>
            <h1 className="splash-name" aria-label={NAME}>
              {NAME.split('').map((ch, i) => <span key={i} aria-hidden="true" style={delay(1.55 + i * 0.045)}>{ch === ' ' ? ' ' : ch}</span>)}
            </h1>
            <p className="splash-sub" style={delay(1.8)}>dinner for two, and the cats</p>
          </div>
        </div>
        <div className="parade-cats">
          {cats.map((c, i) => (
            <span key={c.id} className="parade-cat" style={delay(0.35 + (cats.length - 1 - i) * 0.16)}>
              <WalkCat cat={c} size={cats.length > 2 ? 104 : 120} walking={walking} />
              <span className="parade-heart" style={delay(1.9 + i * 0.12)} aria-hidden="true">♥</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
