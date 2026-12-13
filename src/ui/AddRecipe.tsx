// "Add a recipe": one full-screen place to find one, paste one, or type one in.
import { useEffect, useRef, useState } from 'react';
import { ALL_RECIPES, filterBook, type BookItem } from '../game/book';
import { SEARCH_CHIPS, searchSpots, toggleChip } from '../game/finders';
import { SaveRecipeForm } from '../screens/SaveRecipe';
import { PeekCat } from './Cat';
import { CloseIcon, NextIcon, SearchIcon } from './icons';
import { Overlay, useOverlay, useSwipeAway } from './Overlay';
import { TypeRecipe } from './TypeRecipe';

type Way = 'find' | 'paste' | 'type';
const WAYS: Array<{ id: Way; label: string }> = [
  { id: 'find', label: 'Find one' },
  { id: 'paste', label: 'Paste a link' },
  { id: 'type', label: 'Type it in' },
];

const KEY = 'duo-find';
const loadFind = () => {
  try { return (localStorage.getItem(KEY) ?? '').slice(0, 80); } catch { return ''; }
};

function Find({ book, onOpen, onPaste }: { book: BookItem[]; onOpen: (key: string) => void; onPaste: () => void }) {
  const [text, setText] = useState(loadFind);
  const [left, setLeft] = useState(false);
  const [back, setBack] = useState(false);
  useEffect(() => {
    try { localStorage.setItem(KEY, text); } catch { /* private mode */ }
  }, [text]);
  // Back from looking at a site: point at what to do with the link you copied.
  useEffect(() => {
    if (!left) return;
    const on = () => { if (document.visibilityState === 'visible') setBack(true); };
    document.addEventListener('visibilitychange', on);
    window.addEventListener('focus', on);
    return () => {
      document.removeEventListener('visibilitychange', on);
      window.removeEventListener('focus', on);
    };
  }, [left]);

  const spots = searchSpots(text);
  const awake = spots.length > 0;
  const plain = [...SEARCH_CHIPS, 'recipes', 'recipe'].reduce<string>((s, c) => s.toLowerCase().replace(c, ' '), text).replace(/\s+/g, ' ').trim();
  const mine = plain.length > 1 ? filterBook(book, { ...ALL_RECIPES, text: plain }).slice(0, 1) : [];
  const group = (kind: 'recipes' | 'videos', label: string) => (
    <div className="stack tight">
      <span className="lab">{label}</span>
      <div className="spot-grid">
        {spots.filter((s) => s.kind === kind).map((s) => (
          <a key={s.name} className="spot" href={s.url} target="_blank" rel="noopener noreferrer" onClick={() => setLeft(true)}>
            {s.name}
          </a>
        ))}
      </div>
    </div>
  );

  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="find-box">
        {/* Leans along as you type, and dozes off when the box is empty. */}
        <PeekCat key={awake ? 'up' : 'nap'} role="chef" size={76} sleepy={!awake} lean={awake ? Math.max(-13, Math.min(13, 14 - text.trim().length)) : undefined} className="find-cat" />
        <label className="vh" htmlFor="find-recipe">What are you in the mood for?</label>
        <SearchIcon />
        <input
          id="find-recipe" className="field" type="search" enterKeyHint="search" autoComplete="off" maxLength={80}
          placeholder="One pot chili" value={text} onChange={(e) => setText(e.target.value)}
        />
      </div>
      <div className="chips find-chips">
        {SEARCH_CHIPS.map((c) => {
          const on = text.toLowerCase().includes(c);
          return <button key={c} type="button" className={`chip${on ? ' on' : ''}`} aria-pressed={on} onClick={() => setText(toggleChip(text, c).slice(0, 80))}>{c}</button>;
        })}
      </div>
      {mine.length > 0 && (
        <div className="stack tight">
          <span className="lab">Already in your book</span>
          {mine.map((b) => (
            <button key={b.key} type="button" className="find-mine" onClick={() => onOpen(b.key)}>
              <span className="grow stack tight"><span className="t">{b.recipe}</span><span className="small muted">{b.cuisine}</span></span><NextIcon />
            </button>
          ))}
        </div>
      )}
      {spots.length === 0 ? (
        <p className="hand find-empty">Type a dish to wake the cat</p>
      ) : (
        <>
          {group('recipes', 'Recipes')}
          {group('videos', 'Videos')}
        </>
      )}
      {spots.length > 0 && (
        <div className={`found${back ? ' back rise' : ''}`}>
          <span className="grow small">{back ? <strong>Found one?</strong> : 'Found one? Copy its link.'}</span>
          <button type="button" className={`btn small${back ? '' : ' ghost'}`} onClick={onPaste}>Paste the link</button>
        </div>
      )}
    </div>
  );
}

export function AddRecipe({ book, cuisines, initial, onDone, onClose }: {
  book: BookItem[];
  cuisines: string[];
  /** A link shared in from another app: read straight away. */
  initial?: string;
  /** The book key of the saved (or chosen) dish. */
  onDone: (key: string, saved: boolean) => void;
  onClose: () => void;
}) {
  const [way, setWay] = useState<Way>(initial ? 'paste' : 'find');
  const closeRef = useRef<HTMLButtonElement>(null);
  useOverlay(onClose, closeRef);
  // Swipe in from the left edge to go back, like other iPhone apps.
  const pageRef = useRef<HTMLDivElement>(null);
  useSwipeAway(pageRef, onClose, 'right');
  return (
    <Overlay>
      <div ref={pageRef} className="step-view recipe-page" role="dialog" aria-modal="true" aria-label="Add a recipe">
        <div className="step-bar">
          <button ref={closeRef} type="button" className="pill-btn" aria-label="Close adding a recipe" onClick={onClose}><CloseIcon />Close</button>
          <span className="grow" />
          <span className="hand step-count">Add a recipe</span>
        </div>
        <div className="seg" role="group" aria-label="How to add it">
          {WAYS.map((w) => <button key={w.id} type="button" aria-pressed={way === w.id} onClick={() => setWay(w.id)}>{w.label}</button>)}
        </div>
        {way === 'type' ? <TypeRecipe cuisines={cuisines} onDone={(k) => onDone(k, true)} /> : (
          <div className="recipe-scroll">
            {way === 'find'
              ? <Find book={book} onOpen={(k) => onDone(k, false)} onPaste={() => setWay('paste')} />
              : <SaveRecipeForm book={book} cuisines={cuisines} initial={initial} onDone={(k) => (k ? onDone(k, true) : onClose())} onOpen={(k) => onDone(k, false)} />}
          </div>
        )}
      </div>
    </Overlay>
  );
}
