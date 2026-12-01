// "What can we make?" in the recipe book: type what's in the fridge, and the book's dishes come
// back ranked by how many of those they use, then by how little else you'd need to buy.
import { useMemo, useState, type FormEvent } from 'react';
import type { BookItem } from '../game/book';
import { whatCanWeMake } from '../game/makeable';
import { useKit } from '../kit';
import { Cat } from './Cat';
import { CloseIcon, PlusIcon } from './icons';

const KEY = 'duo-have';

function loadHave(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 20) : [];
  } catch {
    return [];
  }
}

export function WhatCanWeMake({ book, onOpen }: { book: BookItem[]; onOpen: (key: string) => void }) {
  const { snap } = useKit();
  const [open, setOpen] = useState(() => loadHave().length > 0);
  const [have, setHaveRaw] = useState<string[]>(loadHave);
  const [text, setText] = useState('');
  const staples = useMemo(() => snap.groceries.filter((g) => g.kind === 'staple').map((g) => g.text), [snap.groceries]);
  const results = useMemo(() => whatCanWeMake(book, have, staples), [book, have, staples]);
  const withRecipe = book.filter((b) => b.card?.ingredients.length).length;

  const setHave = (v: string[]) => {
    setHaveRaw(v);
    // Kept while the app is open, so opening a dish and coming back doesn't lose them.
    try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ }
  };

  function add(e: FormEvent) {
    e.preventDefault();
    const parts = text.split(/,|\band\b/).map((x) => x.trim()).filter(Boolean);
    const next = [...have];
    for (const p of parts) if (!next.some((h) => h.toLowerCase() === p.toLowerCase()) && next.length < 20) next.push(p.slice(0, 40));
    setHave(next);
    setText('');
  }

  if (!open) {
    return (
      <button type="button" className="ruled row make-open" onClick={() => setOpen(true)}>
        <span className="grow stack tight">
          <span className="hand">What can we make?</span>
          <span className="small muted">Tell it what's in the fridge and the book finds dishes that use it up.</span>
        </span>
        <Cat role="dice" size={48} />
      </button>
    );
  }

  return (
    <section className="ruled make rise" aria-labelledby="make-h">
      <div className="row" style={{ gap: 8 }}>
        <span className="hand grow" id="make-h">What can we make?</span>
        <button type="button" className="x-btn" aria-label="Close what can we make" onClick={() => { setOpen(false); setHave([]); }}><CloseIcon /></button>
      </div>
      <form className="g-add" onSubmit={add}>
        <label className="vh" htmlFor="make-have">Something you have</label>
        <input
          id="make-have" className="field grow" maxLength={120} autoComplete="off" enterKeyHint="done"
          placeholder="Chicken, rice, half a lemon..." value={text} onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn small" disabled={!text.trim()} aria-label="Add it"><PlusIcon /></button>
      </form>
      {have.length > 0 && (
        <ul className="make-chips">
          {have.map((h) => (
            <li key={h}>
              <button type="button" className="course-chip make-chip" aria-label={`Take ${h} off`} onClick={() => setHave(have.filter((x) => x !== h))}>
                {h} <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {have.length === 0 ? (
        <p className="small muted">
          Add a few things, one at a time or with commas. {withRecipe ? `It looks through the ${withRecipe} ${withRecipe === 1 ? 'dish' : 'dishes'} with a recipe kept.` : 'Only dishes with a recipe kept can be matched.'}
        </p>
      ) : results.length === 0 ? (
        <p className="small muted">Nothing in the book uses {have.length === 1 ? 'that' : 'those'} yet. Try something more general, like "chicken" instead of "chicken thighs".</p>
      ) : (
        <ol className="plain-list make-results">
          {results.slice(0, 8).map((r) => (
            <li key={r.item.key}>
              <button type="button" className="make-result" onClick={() => onOpen(r.item.key)}>
                <span className="row" style={{ gap: 8 }}>
                  <span className="t grow">{r.item.recipe}</span>
                  <span className="small muted">{r.item.cuisine}</span>
                </span>
                <span className="small">
                  <b>Uses</b> {r.uses.join(', ')}
                  {' · '}
                  {r.needs.length === 0 ? <b className="make-ready">nothing else to buy</b> : <><b>also needs</b> {r.needs.length <= 4 ? r.needs.join(', ') : `${r.needs.slice(0, 3).join(', ')} and ${r.needs.length - 3} more`}</>}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
