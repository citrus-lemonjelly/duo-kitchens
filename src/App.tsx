// App shell: picks the screen for where you are (signed out, setting up, playing), holds the
// shared drafts, and owns the effects every screen can call: toasts, the stamp overlay and falling leaves.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Duo } from './backend/types';
import { other } from './game/rules';
import type { DraftPick, GameState, SealFields, Slot } from './game/types';
import { EMPTY_SEAL, KitContext, type Kit, type View } from './kit';
import { AuthScreen, RecoveryScreen } from './screens/Auth';
import { CookScreen } from './screens/Cook';
import { EnvelopeScreen } from './screens/Envelope';
import { HomeScreen } from './screens/Home';
import { KitchenScreen } from './screens/Kitchen';
import { PassportScreen } from './screens/Passport';
import { PickScreen, SealScreen } from './screens/Pick';
import { SetupScreen } from './screens/Setup';
import { Cat, type CatKind } from './ui/Cat';
import { HomeIcon, KitchenIcon, Leaf, PassportIcon, Paw, PickIcon } from './ui/icons';
import { UpdateBanner } from './ui/UpdateBanner';

const prefersReduced = () => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

/** Tells you what your partner just did, the moment it syncs. */
function partnerNews(prev: GameState, next: GameState, me: Slot, name: (s: Slot) => string): [string, CatKind] | null {
  const pr = prev.round;
  const nr = next.round;
  if (nr && (!pr || pr.id !== nr.id) && nr.status === 'sealed' && nr.cook === me) return [`Your envelope just arrived from ${name(nr.picker)}!`, 'maple'];
  if (nr && pr && pr.id === nr.id && pr.status === 'sealed' && nr.status === 'opened' && nr.picker === me) return [`${name(nr.cook)} opened the envelope!`, 'cleo'];
  if (nr && pr && pr.id === nr.id && !pr.lifeline && nr.lifeline && nr.picker === me) {
    return [`Lifeline! ${name(nr.cook)} needs help with ${nr.lifeline.task.toLowerCase()}.`, 'maple'];
  }
  if (!nr && pr && pr.picker === me) return [`${pr.cuisine} night is stamped in the passport.`, 'nellie'];
  return null;
}

function Loading({ text = 'Setting the table...' }: { text?: string }) {
  return (
    <div className="wrap bare">
      <div className="card center first">
        <div className="breathe"><Cat kind="cleo" size={96} hat /></div>
        <h2>{text}</h2>
        <p className="muted">Getting your kitchen ready.</p>
      </div>
    </div>
  );
}

function Problem({ message }: { message: string | null }) {
  return (
    <div className="wrap bare">
      <div className="card center first">
        <Cat kind="maple" size={88} />
        <h2>Can't reach your kitchen</h2>
        <p className="muted">{message ?? 'Check your connection.'}</p>
        <button className="btn" type="button" onClick={() => location.reload()}>Try again</button>
      </div>
    </div>
  );
}

export function App({ duo }: { duo: Duo }) {
  const snap = useSyncExternalStore(duo.subscribe, duo.snapshot);
  const [view, setView] = useState<View>('home');
  const [draft, setDraft] = useState<DraftPick>({ cuisine: null, wild: false });
  const [seal, setSeal] = useState<SealFields>(EMPTY_SEAL);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; cat: CatKind; show: boolean }>({ msg: '', cat: 'cleo', show: false });
  const [overlay, setOverlay] = useState<string | null>(null);
  const [leaves, setLeaves] = useState(0);
  const reduced = useMemo(prefersReduced, []);
  const toastT = useRef<number | undefined>(undefined);
  const overlayT = useRef<number | undefined>(undefined);
  const leavesT = useRef<number | undefined>(undefined);

  const say = useCallback((msg: string, cat: CatKind = 'cleo') => {
    setToast({ msg, cat, show: true });
    window.clearTimeout(toastT.current);
    toastT.current = window.setTimeout(() => setToast((t) => ({ ...t, show: false })), 4200);
  }, []);
  const stampOverlay = useCallback((text: string, ms = 1300) => {
    setOverlay(text);
    window.clearTimeout(overlayT.current);
    overlayT.current = window.setTimeout(() => setOverlay(null), reduced ? 600 : ms);
  }, [reduced]);
  const hideOverlay = useCallback(() => {
    window.clearTimeout(overlayT.current);
    setOverlay(null);
  }, []);
  const dropLeaves = useCallback(() => {
    if (reduced) return;
    setLeaves((n) => n + 1);
    window.clearTimeout(leavesT.current);
    leavesT.current = window.setTimeout(() => setLeaves(0), 5200);
  }, [reduced]);
  const go = useCallback((v: View) => {
    setView(v);
    window.scrollTo(0, 0);
  }, []);

  const game = snap.game;
  const me = snap.me;
  const name = useCallback((s: Slot) => game?.names[s] || (s === 'a' ? 'Cook 1' : 'Cook 2'), [game]);

  // Partner news: compare each synced game with the one before it.
  const prevGame = useRef<GameState | null>(null);
  const prevMe = useRef<Slot | null>(null);
  useEffect(() => {
    const prev = prevGame.current;
    prevGame.current = game;
    const sameMe = prevMe.current === me;
    prevMe.current = me;
    if (!prev || !game || !me || !sameMe) return;
    const news = partnerNews(prev, game, me, name);
    if (news) say(news[0], news[1]);
  }, [game, me, name, say]);

  // The app badge on the home screen icon, where supported: something is waiting for you.
  const waiting = !!game && !!me && ((!game.round && game.nextPicker === me) || (game.round?.status === 'sealed' && game.round.cook === me));
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (waiting) nav.setAppBadge?.().catch(() => {});
    else nav.clearAppBadge?.().catch(() => {});
  }, [waiting]);

  const effects = (
    <>
      <div className={`toast${toast.show ? ' show' : ''}`} role="status" aria-live="polite">
        <Cat kind={toast.cat} size={40} />
        <span>{toast.msg}</span>
      </div>
      {leaves > 0 && (
        <div className="leaves" aria-hidden="true" key={leaves}>
          {Array.from({ length: 10 }, (_, i) => (
            <div
              key={i} className="leaf"
              style={{ left: `${4 + Math.random() * 88}%`, animationDelay: `${(0.3 + Math.random() * 1.1).toFixed(2)}s`, animationDuration: `${(2.8 + Math.random() * 1.4).toFixed(2)}s` }}
            >
              <Leaf i={i} />
            </div>
          ))}
        </div>
      )}
      {overlay && (
        <div className="overlay">
          <div className="big"><Paw size={64} /></div>
          <p>{overlay}</p>
        </div>
      )}
    </>
  );

  if (snap.phase === 'loading') return <Loading />;
  if (snap.phase === 'error') return <Problem message={snap.error} />;
  if (snap.phase === 'signed-out') return <AuthScreen duo={duo} />;
  if (snap.phase === 'recovery') return <RecoveryScreen duo={duo} />;
  if (snap.phase === 'no-kitchen' || !game || !me) return <SetupScreen duo={duo} email={snap.email} />;

  const kit: Kit = {
    duo, snap, game, me, them: other(me), name, go, say, stampOverlay, hideOverlay, dropLeaves,
    draft, setDraft, seal, setSeal, highlight, setHighlight, reduced,
  };

  const screens: Record<View, ReactNode> = {
    home: <HomeScreen />,
    pick: <PickScreen />,
    seal: <SealScreen />,
    envelope: <EnvelopeScreen />,
    cook: <CookScreen />,
    passport: <PassportScreen />,
    kitchen: <KitchenScreen />,
  };

  const r = game.round;
  const tabs: Array<{ id: View; label: string; icon: ReactNode; dot: boolean; also: View[] }> = [
    { id: 'home', label: 'Home', icon: <HomeIcon />, dot: !!r && r.cook === me && r.status === 'sealed', also: ['envelope', 'cook'] },
    { id: 'pick', label: 'Pick', icon: <PickIcon />, dot: !r && game.nextPicker === me, also: ['seal'] },
    { id: 'passport', label: 'Passport', icon: <PassportIcon />, dot: false, also: [] },
    { id: 'kitchen', label: 'Kitchen', icon: <KitchenIcon />, dot: !snap.partnerJoined, also: [] },
  ];

  return (
    <KitContext.Provider value={kit}>
      <main className="wrap">
        <UpdateBanner />
        {duo.kind === 'practice' && (
          <div className="banner">Practice mode: saved on this phone only. You're {name(me)}. Switch cooks from the Kitchen tab.</div>
        )}
        {screens[view]}
      </main>
      <nav className="tabs" aria-label="Main">
        <div className="tabs-in">
          {tabs.map((t) => {
            const on = view === t.id || t.also.includes(view);
            return (
              <button key={t.id} type="button" className={`tab${on ? ' on' : ''}`} aria-current={on ? 'page' : undefined} onClick={() => go(t.id)}>
                {t.icon}
                {t.label}
                {t.dot && <span className="dot" aria-label="needs you" />}
              </button>
            );
          })}
        </div>
      </nav>
      {effects}
    </KitContext.Provider>
  );
}
