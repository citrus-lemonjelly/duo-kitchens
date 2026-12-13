// App shell: picks the screen for where you are (signed out, setting up, playing), holds the
// shared drafts, and owns the effects every screen can call: toasts, the stamp overlay and falling leaves.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import type { Duo } from './backend/types';
import { other } from './game/rules';
import type { DraftPick, GameState, SealFields, Slot } from './game/types';
import { peekSharedLink } from './handoff';
import { EMPTY_SEAL, KitContext, type Kit, type View } from './kit';
import { AuthScreen, RecoveryScreen } from './screens/Auth';
import { CookScreen } from './screens/Cook';
import { EnvelopeScreen } from './screens/Envelope';
import { HomeScreen } from './screens/Home';
import { KitchenScreen } from './screens/Kitchen';
import { PassportScreen } from './screens/Passport';
import { PickScreen, SealScreen } from './screens/Pick';
import { SetupScreen } from './screens/Setup';
import { DEFAULT_CATS, type Role } from './game/cats';
import { LATEST } from './changelog';
import { setPrefs, usePrefs, wantsReducedMotion } from './prefs';
import { CatsScreen } from './screens/Cats';
import { BookScreen } from './screens/Book';
import { CalendarScreen } from './screens/Calendar';
import { MenusScreen } from './screens/Menus';
import { GroceriesScreen } from './screens/Groceries';
import { ShopScreen } from './screens/Shop';
import { YearScreen } from './screens/Year';
import { TimerDock } from './ui/TimerDock';
import { Cat, CatsContext } from './ui/Cat';
import { BookIcon, CartIcon, CatteryIcon, HomeIcon, Leaf, PassportIcon, Paw } from './ui/icons';
import { CatteryScreen } from './screens/Cattery';
import { progressOf, unlockedItems } from './game/cattery';
import { UpdateBanner } from './ui/UpdateBanner';

/** Tells you what your partner just did, the moment it syncs. */
function partnerNews(prev: GameState, next: GameState, me: Slot, name: (s: Slot) => string): [string, Role] | null {
  const pr = prev.round;
  const nr = next.round;
  if (nr && (!pr || pr.id !== nr.id) && nr.status === 'sealed' && nr.cook === me) return [`Your envelope just arrived from ${name(nr.picker)}!`, 'guard'];
  if (nr && pr && pr.id === nr.id && pr.status === 'sealed' && nr.status === 'opened' && nr.picker === me) return [`${name(nr.cook)} opened the envelope!`, 'chef'];
  if (nr && pr && pr.id === nr.id && !pr.lifeline && nr.lifeline && nr.picker === me) {
    return [`Lifeline! ${name(nr.cook)} needs help with ${nr.lifeline.task.toLowerCase()}.`, 'guard'];
  }
  if (!nr && pr && pr.picker === me) return [`${pr.cuisine} night is stamped in the passport. Tap Dinners to review it.`, 'dice'];
  return null;
}

function Loading({ text = 'Setting the table...' }: { text?: string }) {
  return (
    <div className="wrap bare">
      <div className="card center first">
        <div className="breathe"><Cat role="chef" size={96} hat /></div>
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
        <Cat role="guard" size={88} />
        <h2>Can't reach your kitchen</h2>
        <p className="muted">{message ?? 'Check your connection.'}</p>
        <button className="btn" type="button" onClick={() => location.reload()}>Try again</button>
      </div>
    </div>
  );
}

/** The order pages slide in: the tabs left to right, the Recipes pages in their own order. */
const PAGE_ORDER: View[] = ['home', 'book', 'menus', 'groceries', 'passport', 'calendar', 'cattery'];
/** The tabs' own pages keep where you'd scrolled to, so coming back to one puts you where you left off. */
const KEEP_PLACE: View[] = ['home', 'book', 'groceries', 'passport', 'calendar', 'cattery'];

export function App({ duo }: { duo: Duo }) {
  const snap = useSyncExternalStore(duo.subscribe, duo.snapshot);
  const [view, setView] = useState<View>('home');
  const [draft, setDraft] = useState<DraftPick>({ cuisine: null, wild: false });
  const [seal, setSeal] = useState<SealFields>(EMPTY_SEAL);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; cat: Role; show: boolean }>({ msg: '', cat: 'chef', show: false });
  const [overlay, setOverlay] = useState<string | null>(null);
  const [leaves, setLeaves] = useState(0);
  const prefs = usePrefs();
  const reduced = wantsReducedMotion(prefs);
  const toastT = useRef<number | undefined>(undefined);
  const overlayT = useRef<number | undefined>(undefined);
  const leavesT = useRef<number | undefined>(undefined);

  const say = useCallback((msg: string, cat: Role = 'chef') => {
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
  // Where you came from, so the kitchen page can send you back there.
  const viewRef = useRef<View>('home');
  const dinnersView = useRef<View>('passport');
  const scrolls = useRef(new Map<View, number>());
  const scrollTo = useRef(0);
  const prevRef = useRef<View>('home');
  const go = useCallback((v: View) => {
    const from = viewRef.current;
    if (v !== from) prevRef.current = from;
    viewRef.current = v;
    if (v === 'passport' || v === 'calendar') dinnersView.current = v;
    scrolls.current.set(from, window.scrollY);
    scrollTo.current = v !== from && KEEP_PLACE.includes(v) ? scrolls.current.get(v) ?? 0 : 0;
    const apply = () => {
      setView(v);
      // The same page again (a tab tapped twice, say) still goes back to the top.
      if (v === from) window.scrollTo(0, 0);
    };
    // Slide between pages in tab order (left to go on, right to go back), fade for everything else.
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    const root = document.documentElement;
    const calm = root.dataset.motion === 'reduce' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (v === from || !doc.startViewTransition || calm) return apply();
    const a = PAGE_ORDER.indexOf(from);
    const b = PAGE_ORDER.indexOf(v);
    root.dataset.nav = a >= 0 && b >= 0 ? (b > a ? 'on' : 'back') : 'fade';
    // A quick second tap cuts the slide short; that's fine, so its promises mustn't show up as errors.
    const t = doc.startViewTransition(() => flushSync(apply)) as { ready?: Promise<void>; finished?: Promise<void> } | undefined;
    t?.ready?.catch(() => {});
    t?.finished?.catch(() => {});
  }, []);

  // The iPhone keyboard covers the bottom of the screen without shrinking it. Keep its height in --kb so bottom
  // sheets can sit above it, and bring a text box tapped inside a pop-up into view once the keyboard is up.
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    const size = () => {
      if (!vv) return;
      root.style.setProperty('--kb', `${Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))}px`);
    };
    let t: number | undefined;
    const focus = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el?.matches?.('input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea')) return;
      if (!el.closest('.step-view, .video-sheet')) return;
      window.clearTimeout(t);
      t = window.setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 320);
    };
    size();
    vv?.addEventListener('resize', size);
    vv?.addEventListener('scroll', size);
    document.addEventListener('focusin', focus);
    return () => {
      vv?.removeEventListener('resize', size);
      vv?.removeEventListener('scroll', size);
      document.removeEventListener('focusin', focus);
      window.clearTimeout(t);
    };
  }, []);

  // Scroll once the new page is drawn: back where you were on a tab's page, or the top of anything else.
  useLayoutEffect(() => {
    window.scrollTo(0, scrollTo.current);
  }, [view]);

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

  // Remember this kitchen's cats so they greet you on the sign-in screen too.
  const cats = game?.cats ?? prefs.lastCats ?? DEFAULT_CATS;
  useEffect(() => {
    if (game && JSON.stringify(game.cats) !== JSON.stringify(prefs.lastCats)) setPrefs({ lastCats: game.cats });
  }, [game, prefs.lastCats]);
  const unseenNews = prefs.seenVersion !== LATEST;
  // Something new to put out in the cattery.
  const catteryNews = unlockedItems(progressOf(snap.entries)).some((id) => !prefs.room.seen.includes(id));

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
        <Cat role={toast.cat} size={40} />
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
          <Cat role="chef" size={64} hat className="overlay-cat" />
        </div>
      )}
    </>
  );

  // A recipe shared in with the "Save to Duo Kitchens" Shortcut: open the book, ready to save it.
  const ready = snap.phase === 'ready' && !!game && !!me;
  useEffect(() => {
    if (ready && peekSharedLink()) go('book');
  }, [ready, go]);

  const withCats = (node: ReactNode) => <CatsContext.Provider value={cats}>{node}</CatsContext.Provider>;
  if (snap.phase === 'loading') return withCats(<Loading />);
  if (snap.phase === 'error') return withCats(<Problem message={snap.error} />);
  if (snap.phase === 'signed-out') return withCats(<AuthScreen duo={duo} />);
  if (snap.phase === 'recovery') return withCats(<RecoveryScreen duo={duo} />);
  if (snap.phase === 'no-kitchen' || !game || !me) return withCats(<SetupScreen duo={duo} email={snap.email} />);

  const kit: Kit = {
    duo, snap, game, me, them: other(me), name, go, say, stampOverlay, hideOverlay, dropLeaves,
    draft, setDraft, seal, setSeal, highlight, setHighlight, reduced, prev: prevRef.current,
  };

  const screens: Record<View, ReactNode> = {
    home: <HomeScreen />,
    pick: <PickScreen />,
    seal: <SealScreen />,
    envelope: <EnvelopeScreen />,
    cook: <CookScreen />,
    passport: <PassportScreen />,
    kitchen: <KitchenScreen />,
    settings: <KitchenScreen jump="staples" />,
    cats: <CatsScreen />,
    shop: <ShopScreen />,
    year: <YearScreen />,
    book: <BookScreen />,
    calendar: <CalendarScreen />,
    groceries: <GroceriesScreen />,
    menus: <MenusScreen />,
    cattery: <CatteryScreen />,
  };

  const r = game.round;
  const toBuy = snap.groceries.filter((g) => g.kind === 'recipe' || (g.kind === 'extra' && !g.done)).length;
  const tabs: Array<{ id: View; label: string; icon: ReactNode; dot: boolean; count?: number; also: View[] }> = [
    {
      id: 'home', label: 'Home', icon: <HomeIcon />,
      dot: (!!r && r.cook === me && r.status === 'sealed') || (!r && game.nextPicker === me) || !snap.partnerJoined || unseenNews,
      also: ['pick', 'seal', 'envelope', 'cook', 'shop', 'kitchen', 'settings', 'cats'],
    },
    { id: 'book', label: 'Recipes', icon: <BookIcon />, dot: false, also: ['menus'] },
    { id: 'groceries', label: 'Groceries', icon: <CartIcon />, dot: false, count: toBuy, also: [] },
    { id: 'passport', label: 'Dinners', icon: <PassportIcon />, dot: false, also: ['calendar', 'year'] },
    { id: 'cattery', label: 'Cattery', icon: <CatteryIcon />, dot: catteryNews, also: [] },
  ];

  return withCats(
    <KitContext.Provider value={kit}>
      <main className="wrap">
        <UpdateBanner />
        {duo.kind === 'practice' && (
          <div className="banner">Practice mode: saved on this phone only. You're {name(me)}. Switch cooks behind the gear on Home.</div>
        )}
        {screens[view]}
      </main>
      <TimerDock />
      <nav className="tabs" aria-label="Main">
        <div className="tabs-in">
          {tabs.map((t) => {
            const on = view === t.id || t.also.includes(view);
            // The Dinners tab comes back to whichever view you used last.
            const to = t.id === 'passport' && dinnersView.current === 'calendar' ? 'calendar' : t.id;
            return (
              <button key={t.id} type="button" className={`tab${on ? ' on' : ''}`} aria-current={on ? 'page' : undefined} onClick={() => (view === t.id ? window.scrollTo({ top: 0, behavior: 'smooth' }) : go(to))}>
                {t.icon}
                {t.label}
                {t.dot && <span className="dot" aria-label="needs you" />}
                {!!t.count && <span className="tab-count" aria-label={`${t.count} on the list`}>{t.count}</span>}
              </button>
            );
          })}
        </div>
      </nav>
      {effects}
    </KitContext.Provider>
  );
}
