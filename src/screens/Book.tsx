// The recipe book: every dish you've cooked for each other, with its recipe, its paws and its
// notes. Search it, filter by cuisine or paws, and cook a favourite again.
import { useEffect, useMemo, useState } from 'react';
import { ALL_RECIPES, bookCuisines, buildBook, filterBook, type BookItem, type BookQuery, type BookSort, type PawFilter } from '../game/book';
import { useKit } from '../kit';
import { Cat } from '../ui/Cat';
import { Paw } from '../ui/icons';
import { Paws, RecipeView, useCookAgain } from './Passport';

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
  { id: 'unrated', label: 'New', aria: 'Not reviewed yet' },
];

function Page({ it, open, toggle }: { it: BookItem; open: boolean; toggle: () => void }) {
  const { name, setHighlight, go } = useKit();
  const { can, again } = useCookAgain();
  const has = !!it.card || !!it.link;
  const latest = it.entries[0]!;
  const id = `book-${it.key.replace(/[^a-z0-9]+/g, '-')}`;

  return (
    <article className={`book-page${open ? ' open' : ''}`}>
      <button type="button" className="book-head" aria-expanded={open} aria-controls={id} onClick={toggle}>
        <span className="grow stack tight">
          <span className="eyebrow">{it.cuisine}</span>
          <span className="t">{it.recipe}</span>
          <span className="small muted">
            {it.times === 1 ? 'Made once' : `Made ${it.times} times`} · last {fmtDate(it.last)}
          </span>
        </span>
        <span className="stack tight book-score">
          {it.rating != null ? (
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
          {has ? <RecipeView link={it.link} card={it.card} /> : (
            <p className="small muted">This dinner was stamped before recipes were kept, so only its name is here. Cook it again and the recipe gets saved.</p>
          )}
          {it.notes.length > 0 && (
            <ul className="book-notes">
              {it.notes.map((n, i) => (
                <li key={i}><span className="hand">"{n.text}"</span> <span className="small muted">{name(n.by)}, {fmtDate(n.at)}</span></li>
              ))}
            </ul>
          )}
          <p className="small muted">Cooked by {it.chefs.map(name).join(' and ')}</p>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="linkish" onClick={() => { setHighlight(latest.id); go('passport'); }}>See it in the passport</button>
            <span className="grow" />
            {can && <button type="button" className="btn ghost small" onClick={() => again({ ...latest, recipe: it.recipe, link: it.link, card: it.card })}>Cook it again</button>}
          </div>
        </div>
      )}
    </article>
  );
}

export function BookScreen() {
  const { snap, name, me, them, go } = useKit();
  const [q, setQ] = useState<BookQuery>(loadQuery);
  const [open, setOpen] = useState<string | null>(null);
  const book = useMemo(() => buildBook(snap.entries), [snap.entries]);
  const cuisines = useMemo(() => bookCuisines(book), [book]);
  // A remembered cuisine that's no longer in the book (its stamp was removed) shouldn't hide everything.
  const query = cuisines.some((c) => c.key === q.cuisine) ? q : { ...q, cuisine: '' };
  const shown = useMemo(() => filterBook(book, query), [book, query]);
  const filtered = query.text.trim() !== '' || query.cuisine !== '' || query.paws !== 'all';
  const saved = book.filter((b) => b.card || b.link).length;

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* private mode */ }
  }, [q]);

  const set = (patch: Partial<BookQuery>) => setQ((x) => ({ ...x, ...patch }));

  if (!book.length) {
    return (
      <>
        <header className="page-head">
          <div className="grow stack tight">
            <span className="hand">{name(me)} &amp; {name(them)}'s</span>
            <h1>Recipe book</h1>
          </div>
        </header>
        <div className="card center">
          <Cat role="chef" size={84} hat />
          <h2>The book is empty</h2>
          <p className="muted">Every dinner you stamp lands here with its recipe and its paws, so you can find a favourite and cook it again.</p>
          <button type="button" className="btn ghost small" onClick={() => go('home')}>Back to this weekend</button>
        </div>
      </>
    );
  }

  return (
    <>
      <header className="page-head" style={{ alignItems: 'flex-end' }}>
        <div className="grow stack tight">
          <span className="hand">{name(me)} &amp; {name(them)}'s</span>
          <h1>Recipe book</h1>
        </div>
        <div className="stack tight small muted" style={{ alignItems: 'flex-end', fontWeight: 700 }}>
          <span>{book.length} {book.length === 1 ? 'dish' : 'dishes'}</span>
          <span>{saved} with {saved === 1 ? 'a recipe' : 'recipes'}</span>
        </div>
      </header>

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
              <option value="newest">Cooked lately</option>
              <option value="best">Most paws</option>
              <option value="most">Made most</option>
              <option value="az">A to Z</option>
            </select>
          </label>
        </div>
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
          <h2>Nothing on this page</h2>
          <p className="muted">No dish matches all of that. Try fewer filters.</p>
        </div>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {shown.map((it) => <Page key={it.key} it={it} open={open === it.key} toggle={() => setOpen(open === it.key ? null : it.key)} />)}
        </div>
      )}
    </>
  );
}
