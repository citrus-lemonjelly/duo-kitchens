// "Sort imported recipes again": every recipe that came from a link or a caption, sorted again with
// today's sorting in one go. Untick any you fixed by hand. Afterwards it says what changed, and each
// change (or all of them) can be undone.
import { useRef, useState } from 'react';
import type { BookItem } from '../game/book';
import { ingredientCount } from '../game/grocery';
import type { RecipeCard } from '../game/types';
import { errText, useKit } from '../kit';
import { bookHome, canSortAgain, sameRecipe, sortAgain } from '../resort';
import { CloseIcon } from './icons';
import { Overlay, useOverlay } from './Overlay';

interface Changed { key: string; recipe: string; was: RecipeCard; now: RecipeCard; undo: () => Promise<void> }
interface Result { changed: Changed[]; same: number; failed: string[]; stopped: boolean }

/** The dishes that can be sorted again. */
export const sortable = (book: BookItem[], duo: Parameters<typeof bookHome>[1]) =>
  book.filter((b) => canSortAgain(b.card, b.link) && bookHome(b, duo));

export function ResortSheet({ book, onClose }: { book: BookItem[]; onClose: () => void }) {
  const { duo, say } = useKit();
  // The list as it was when the sheet opened: saving changes the book underneath.
  const [items] = useState(() => sortable(book, duo));
  const [off, setOff] = useState<string[]>([]);
  const [run, setRun] = useState<{ at: number; of: number; name: string } | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [undone, setUndone] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const stop = useRef(false);
  const running = useRef(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  // While it runs, Close stops it after the recipe it's on, so the changes can still be undone.
  const close = () => { stop.current = true; if (!running.current) onClose(); };
  useOverlay(close, closeRef);
  const chosen = items.filter((b) => !off.includes(b.key));

  async function go() {
    stop.current = false;
    running.current = true;
    const out: Result = { changed: [], same: 0, failed: [], stopped: false };
    for (let k = 0; k < chosen.length; k++) {
      if (stop.current) {
        out.stopped = true;
        break;
      }
      const it = chosen[k]!;
      const home = bookHome(it, duo)!;
      setRun({ at: k + 1, of: chosen.length, name: it.recipe });
      try {
        const was = it.card!;
        const now = await sortAgain(duo, it.link, was);
        if (!now) {
          out.failed.push(it.recipe);
          continue;
        }
        if (sameRecipe(was, now)) {
          // Nothing to see, but keep the caption it came from, so next time needs no post.
          if (now.source && !was.source) await home.save(it.link, now);
          out.same++;
          continue;
        }
        await home.save(it.link, now);
        out.changed.push({ key: it.key, recipe: it.recipe, was, now, undo: () => home.save(it.link, was) });
      } catch {
        out.failed.push(it.recipe);
      }
    }
    running.current = false;
    setRun(null);
    setRes(out);
  }

  async function undo(list: Changed[]) {
    setBusy(true);
    const done: string[] = [];
    try {
      for (const c of list) {
        await c.undo();
        done.push(c.key);
      }
      say(list.length === 1 ? `${list[0]!.recipe} is back the way it was.` : 'All back the way they were.', 'chef');
    } catch (e) {
      say(errText(e), 'dice');
    }
    setUndone((u) => [...u, ...done]);
    setBusy(false);
  }

  const left = res?.changed.filter((c) => !undone.includes(c.key)) ?? [];
  const count = (c: RecipeCard) => `${ingredientCount(c.ingredients)} ingredients, ${c.steps.length} steps`;

  return (
    <Overlay>
      <div className="video-dim no-swipe" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
        <div className="video-sheet sheet-up resort" role="dialog" aria-modal="true" aria-label="Sort imported recipes again">
          <div className="video-top">
            <strong className="grow">Sort recipes again</strong>
            <button ref={closeRef} type="button" className="pill-btn" aria-label="Close" onClick={close}><CloseIcon />Close</button>
          </div>

          {!run && !res && (items.length === 0 ? (
            <p className="muted">Nothing to sort again yet. Recipes brought in from a link or a caption show up here.</p>
          ) : (
            <>
              <p className="small">
                Sorts the ingredients and steps again with the newest sorting. A recipe from a caption is sorted from the
                caption it kept; the rest read their link again. Your notes stay, and you can undo it after.
              </p>
              <p className="small muted">Fixed one by hand? Untick it, so your fix stays.</p>
              <div className="resort-list" role="group" aria-label="Recipes to sort again">
                {items.map((b) => (
                  <label key={b.key} className="check">
                    <input type="checkbox" checked={!off.includes(b.key)} onChange={(e) => setOff(e.target.checked ? off.filter((k) => k !== b.key) : [...off, b.key])} />
                    <span className="grow">{b.recipe}<span className="small muted"> · {b.card?.source ? 'caption' : b.card?.site || 'link'}</span></span>
                  </label>
                ))}
              </div>
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn small" disabled={!chosen.length} onClick={() => void go()}>
                  Sort {chosen.length} {chosen.length === 1 ? 'recipe' : 'recipes'}
                </button>
                {items.length > 1 && (
                  <button type="button" className="linkish" onClick={() => setOff(off.length ? [] : items.map((b) => b.key))}>{off.length ? 'Tick them all' : 'Untick them all'}</button>
                )}
              </div>
            </>
          ))}

          {run && (
            <div className="stack tight" role="status">
              <span>Sorting {run.at} of {run.of}: <strong>{run.name}</strong></span>
              <progress className="resort-bar" max={run.of} value={run.at - 1} />
              <button type="button" className="linkish start" onClick={() => { stop.current = true; }}>Stop after this one</button>
            </div>
          )}

          {res && (
            <div className="stack" style={{ gap: 8 }} role="status">
              <strong>
                {[
                  res.changed.length ? `${res.changed.length} changed` : 'Nothing changed',
                  res.same ? `${res.same} already right` : '',
                  res.failed.length ? `${res.failed.length} couldn't be read` : '',
                ].filter(Boolean).join(' · ')}
                {res.stopped ? ' (stopped early)' : ''}
              </strong>
              {res.changed.length > 0 && (
                <ul className="resort-done">
                  {res.changed.map((c) => (
                    <li key={c.key} className="row">
                      <span className="grow stack tight">
                        <span>{c.recipe}</span>
                        <span className="small muted">{undone.includes(c.key) ? 'Put back' : `Now ${count(c.now)} (was ${count(c.was)})`}</span>
                      </span>
                      {!undone.includes(c.key) && <button type="button" className="linkish" disabled={busy} onClick={() => void undo([c])}>Undo</button>}
                    </li>
                  ))}
                </ul>
              )}
              {res.failed.length > 0 && <p className="small muted">Couldn't read: {res.failed.join(', ')}. They stay as they were.</p>}
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn small" onClick={close}>Done</button>
                {left.length > 1 && <button type="button" className="btn ghost small" disabled={busy} onClick={() => void undo(left)}>Undo all</button>}
              </div>
            </div>
          )}
        </div>
      </div>
    </Overlay>
  );
}
