// The recipe book: every dish you've cooked for each other, with its recipe, its paws and its
// notes, plus recipes saved to try some day. Search it, filter by shelf, cuisine or paws, and cook
// a favourite again or pick a saved one for the envelope.
import { useEffect, useMemo, useState } from 'react';
import {
  ALL_RECIPES, bookCuisines, buildBook, filterBook, type BookItem, type BookQuery, type BookSort, type PawFilter, type Shelf,
} from '../game/book';
import { errText, useKit } from '../kit';
import { AddToGroceries } from '../ui/AddToGroceries';
import { Cat } from '../ui/Cat';
import { Paw, PlusIcon } from '../ui/icons';
import { RecipesNav } from '../ui/RecipesNav';
import { Paws, RecipeView, useCookAgain } from './Passport';
import { SaveRecipeForm } from './SaveRecipe';

const KEY = 'duo-book-query';

function loadQuery(): BookQuery {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<BookQuery> | null;
    if (!v || typeof v !== 'object') return ALL_RECIPES;
    return {
      text: typeof v.text === 'string' ? v.text.slice(0, 80) : '',
      cuisine: typeof v.cuisine === 'string' ? v.cuisine : '',
      paws: (['all', '3', '4', '5', 'unrated'] as const).includes(v.paws as PawFilter) ? (v.paws as PawFilter) : 'all',
      sort: (['best', 'newest', 'az', 'most'] as const).includes(v.sort as BookSort) ? (v.sort as BookSort) : 'newest',
      shelf: (['all', 'cooked', 'try'] as const).includes(v.shelf as Shelf) ? (v.shelf as Shelf) : 'all',
    };
  } catch {
    return ALL_RECIPES;
  }
}

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '';
  }
};

const PAW_FILTERS: Array<{ id: PawFilter; label: string; aria: string }> = [
  { id: 'all', label: 'All', aria: 'Any rating' },
  { id: '3', label: '3+', aria: '3 paws and up' },
  { id: '4', label: '4+', aria: '4 paws and up' },
  { id: '5', label: '5', aria: '5 paws' },
  { id: 'unrated', label: 'New', aria: 'Cooked, not reviewed yet' },
];

function Page({ it, open, toggle }: { it: BookItem; open: boolean; toggle: () => void }) {
  const { duo, name, setHighlight, go, say } = useKit();
  const { can, again } = useCookAgain();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const has = !!it.card || !!it.link;
  const latest = it.entries[0];
  const s = it.saved;
  const id = `book-${it.key.replace(/[^a-z0-9]+/g, '-')}`;

  useEffect(() => {
    if (!confirm) return;
    const t = window.setTimeout(() => setConfirm(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirm]);

  // Where a brought-in recipe is kept: the newest stamp with a recipe (or the newest stamp), else the save.
  const home = it.entries.find((e) => e.card) ?? latest;
  const view = home
    ? { id: `book-${home.id}`, save: (l: string, c: NonNullable<BookItem['card']>) => duo.setRecipe(home.id, l, c) }
    : s ? { id: `saved-${s.id}`, save: (l: string, c: NonNullable<BookItem['card']>) => duo.updateSaved(s.id, l, c) } : null;

  async function remove() {
    if (!s) return;
    if (!confirm) return setConfirm(true);
    setBusy(true);
    try {
      await duo.removeSaved(s.id);
      say(`${it.recipe} is off the shelf.`, 'dice');
    } catch (e) {
      say(errText(e), 'dice');
      setBusy(false);
      setConfirm(false);
    }
  }

  return (
    <article className={`book-page${open ? ' open' : ''}${it.times ? '' : ' to-try'}`}>
      <button type="button" className="book-head" aria-expanded={open} aria-controls={id} onClick={toggle}>
        <span className="grow stack tight">
          <span className="eyebrow">{it.cuisine}</span>
          <span className="t">{it.recipe}</span>
          <span className="small muted">
            {it.times
              ? `${it.times === 1 ? 'Made once' : `Made ${it.times} times`} · last ${fmtDate(it.last)}`
              : `Saved by ${name(s!.addedBy)} · ${fmtDate(it.last)}`}
          </span>
        </span>
        <span className="stack tight book-score">
          {!it.times ? (
            <span className="tag rose">Want to try</span>
          ) : it.rating != null ? (
            <>
              <Paws n={Math.round(it.rating)} size={15} />
              <span className="small muted">{it.rating} {it.rating === 1 ? 'paw' : 'paws'}</span>
            </>
          ) : (
            <span className="small muted">No review yet</span>
          )}
          {!has && <span className="small muted">Name only</span>}
        </span>
      </button>
      {open && (
        <div className="stack rise book-body" id={id}>
          {s?.note && <p className="hand book-why">"{s.note}" <span className="small muted">{name(s.addedBy)}</span></p>}
          {!has && it.times > 0 && <p className="small muted">This one was stamped before recipes were kept. Paste the recipe below and it stays in the book.</p>}
          {view && <RecipeView link={it.link} card={it.card} id={view.id} save={view.save} />}
          {it.notes.length > 0 && (
            <ul className="book-notes">
              {it.notes.map((n, i) => (
                <li key={i}><span className="hand">"{n.text}"</span> <span className="small muted">{name(n.by)}, {fmtDate(n.at)}</span></li>
              ))}
            </ul>
          )}
          {it.times > 0 && <p className="small muted">Cooked by {it.chefs.map(name).join(' and ')}</p>}
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            {latest && <button type="button" className="linkish" onClick={() => { setHighlight(latest.id); go('passport'); }}>See it in the passport</button>}
            {!it.times && s && (
              <button type="button" className="linkish" disabled={busy} onClick={() => void remove()}>
                {confirm ? 'Tap again to remove it' : 'Remove from the book'}
              </button>
            )}
            <span className="grow" />
            <AddToGroceries title={it.recipe} cuisine={it.cuisine} card={it.card} remember={view ? (c) => view.save(it.link, c) : undefined} />
            {can && (
              <button type="button" className="btn ghost small" onClick={() => again({ cuisine: it.cuisine, recipe: it.recipe, link: it.link, card: it.card })}>
                {it.times ? 'Cook it again' : 'Pick it for the envelope'}
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

export function BookScreen() {
  const { snap, name, me, them } = useKit();
  const [q, setQ] = useState<BookQuery>(loadQuery);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const book = useMemo(() => buildBook(snap.entries, snap.saved), [snap.entries, snap.saved]);
  const cuisines = useMemo(() => bookCuisines(book), [book]);
  // A remembered cuisine that's no longer in the book (its stamp was removed) shouldn't hide everything.
  const query = cuisines.some((c) => c.key === q.cuisine) ? q : { ...q, cuisine: '' };
  const shown = useMemo(() => filterBook(book, query), [book, query]);
  const filtered = query.text.trim() !== '' || query.cuisine !== '' || query.paws !== 'all' || query.shelf !== 'all';
  const cooked = book.filter((b) => b.times > 0).length;
  const toTry = book.length - cooked;

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* private mode */ }
  }, [q]);

  const set = (patch: Partial<BookQuery>) => setQ((x) => ({ ...x, ...patch }));

  function saved(key: string | null) {
    setAdding(false);
    if (!key) return;
    setQ({ ...ALL_RECIPES, sort: 'newest', shelf: 'try' });
    setOpen(key);
  }

  const head = (
    <header className="page-head" style={{ alignItems: 'flex-end' }}>
      <div className="grow stack tight">
        <span className="hand">{name(me)} &amp; {name(them)}'s</span>
        <h1>Recipe book</h1>
      </div>
      {!adding && <button type="button" className="btn small" onClick={() => setAdding(true)}><PlusIcon />Save a recipe</button>}
    </header>
  );
  const nav = <RecipesNav on="book" />;
  const form = adding && <SaveRecipeForm cuisines={cuisines.map((c) => c.label)} onDone={saved} />;

  if (!book.length) {
    return (
      <>
        {head}
        {nav}
        {form}
        {!adding && (
          <div className="card center">
            <Cat role="chef" size={84} hat />
            <h2>The book is empty</h2>
            <p className="muted">Every dinner you stamp lands here with its recipe and its paws. Found something you'd like to try? Save it here too.</p>
          </div>
        )}
      </>
    );
  }

  const SHELVES: Array<{ id: Shelf; label: string }> = [
    { id: 'all', label: `All ${book.length}` },
    { id: 'cooked', label: `Cooked ${cooked}` },
    { id: 'try', label: `Want to try ${toTry}` },
  ];

  return (
    <>
      {head}
      {nav}
      {form}

      <div className="seg shelf-seg" role="group" aria-label="Shelf">
        {SHELVES.map((s) => <button key={s.id} type="button" aria-pressed={q.shelf === s.id} onClick={() => set({ shelf: s.id })}>{s.label}</button>)}
      </div>

      <section className="book-filters" aria-label="Find a recipe">
        <label className="vh" htmlFor="book-search">Search the recipe book</label>
        <input
          id="book-search" className="field" type="search" enterKeyHint="search" autoComplete="off" maxLength={80}
          placeholder="Search dishes or ingredients" value={q.text} onChange={(e) => set({ text: e.target.value })}
        />
        <div className="book-selects">
          <label className="stack tight">
            <span className="lab">Cuisine</span>
            <select className="field" value={query.cuisine} onChange={(e) => set({ cuisine: e.target.value })}>
              <option value="">Every cuisine</option>
              {cuisines.map((c) => <option key={c.key} value={c.key}>{c.label} ({c.count})</option>)}
            </select>
          </label>
          <label className="stack tight">
            <span className="lab">Order</span>
            <select className="field" value={q.sort} onChange={(e) => set({ sort: e.target.value as BookSort })}>
              <option value="newest">Newest</option>
              <option value="best">Most paws</option>
              <option value="most">Made most</option>
              <option value="az">A to Z</option>
            </select>
          </label>
        </div>
        {q.shelf !== 'try' && (
          <div className="stack tight">
            <span className="lab" id="paw-filter">Paws</span>
            <div className="seg paw-seg" role="group" aria-labelledby="paw-filter">
              {PAW_FILTERS.map((p) => (
                <button key={p.id} type="button" aria-pressed={q.paws === p.id} aria-label={p.aria} onClick={() => set({ paws: p.id })}>
                  {p.label}
                  {(p.id === '3' || p.id === '4' || p.id === '5') && <Paw size={13} color="currentColor" />}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="row" style={{ gap: 8 }}>
        <span className="small muted grow" role="status" aria-live="polite">
          {filtered ? `${shown.length} of ${book.length} ${book.length === 1 ? 'dish' : 'dishes'}` : `${book.length} ${book.length === 1 ? 'dish' : 'dishes'}`}
        </span>
        {filtered && <button type="button" className="linkish" onClick={() => setQ({ ...ALL_RECIPES, sort: q.sort })}>Clear filters</button>}
      </div>

      {shown.length === 0 ? (
        <div className="card center">
          <Cat role="dice" size={72} />
          {q.shelf === 'try' && !toTry ? (
            <>
              <h2>Nothing to try yet</h2>
              <p className="muted">Saw a recipe you'd like to make some day? Tap "Save a recipe" and it waits here.</p>
            </>
          ) : (
            <>
              <h2>Nothing on this page</h2>
              <p className="muted">No dish matches all of that. Try fewer filters.</p>
            </>
          )}
        </div>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {shown.map((it) => <Page key={it.key} it={it} open={open === it.key} toggle={() => setOpen(open === it.key ? null : it.key)} />)}
        </div>
      )}
    </>
  );
}
