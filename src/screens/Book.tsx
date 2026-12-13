// The recipe book: every dish you've cooked for each other, with its recipe, its paws and its
// notes, plus recipes saved to try some day. Search it, filter by shelf, course, cuisine or paws,
// and cook a favourite again or pick a saved one for the envelope. Course tags (appetizer,
// entrée, dessert...) live here only; a dish tagged without "Entrée" stays out of the envelope.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ALL_RECIPES, bookCuisines, buildBook, filterBook, type BookItem, type BookQuery, type BookSort, type PawFilter, type Shelf,
} from '../game/book';
import { COURSES, courseLabel, isCourse, isDinner, type Course } from '../game/courses';
import { CaptionOnly } from '../game/caption';
import { ingredientCount } from '../game/grocery';
import type { RecipeCard } from '../game/types';
import { clearFocusDish, peekFocusDish, peekSharedLink, takeSharedLink } from '../handoff';
import { errText, useKit } from '../kit';
import { bookHome, canSortAgain, sortAgain } from '../resort';
import { AddToGroceries } from '../ui/AddToGroceries';
import { BookCat } from '../ui/Art';
import { Cat } from '../ui/Cat';
import { AddRecipe } from '../ui/AddRecipe';
import { BackIcon, CloseIcon, DotsIcon, FilterIcon, NextIcon, Paw, PenIcon, PlusIcon } from '../ui/icons';
import { Overlay, useOverlay } from '../ui/Overlay';
import { PawConfetti } from '../ui/PawConfetti';
import { BringIn } from '../ui/BringIn';
import { RecipeLink } from '../ui/RecipeLink';
import { factsLine, RecipeSections, useSections } from '../ui/RecipeSections';
import { DishArt } from '../ui/DishArt';
import { usePhoto } from '../ui/usePhoto';
import { coverTint, DISHES, dishKind, type DishKind } from '../game/dishArt';
import { setCover } from '../game/rules';
import { recipeText } from '../game/sendRecipe';
import { ResortSheet, sortable } from '../ui/Resort';
import { StepByStep } from '../ui/StepByStep';
import { Paws, useCookAgain } from './Passport';
import { WhatCanWeMake, pantryCount } from '../ui/WhatCanWeMake';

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
      course: isCourse(v.course) ? v.course : '',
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

/** The course toggles on an open page. Either of you can tag any dish. */
function CourseTags({ it }: { it: BookItem }) {
  const { duo, say } = useKit();
  const flip = (c: Course) => {
    const next = it.courses.includes(c) ? it.courses.filter((x) => x !== c) : [...it.courses, c];
    duo.tagDish(it.key, next).catch((e) => say(errText(e), 'dice'));
  };
  return (
    <div className="course-tags" role="group" aria-label={`Courses for ${it.recipe}`}>
      <span className="small muted">Course</span>
      {COURSES.map((c) => (
        <button key={c.id} type="button" className={`course-chip${it.courses.includes(c.id) ? ' on' : ''}`} aria-pressed={it.courses.includes(c.id)} onClick={() => flip(c.id)}>
          {c.label}
        </button>
      ))}
    </div>
  );
}

const coursesLine = (it: BookItem) =>
  it.courses.length > 0 && !(it.courses.length === 1 && it.courses[0] === 'entree' && it.times > 0) ? ` · ${it.courses.map(courseLabel).join(', ')}` : '';

/** Everything you need now and then, so the page keeps one main button. */
function MoreSheet({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useOverlay(onClose, closeRef);
  return (
    <Overlay>
      <div className="video-dim no-swipe" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="video-sheet sheet-up" role="dialog" aria-modal="true" aria-label={`More for ${title}`}>
          <div className="video-top">
            <strong className="grow">{title}</strong>
            <button ref={closeRef} type="button" className="pill-btn" aria-label="Close" onClick={onClose}><CloseIcon />Close</button>
          </div>
          {children}
        </div>
      </div>
    </Overlay>
  );
}

/** The recipe page's cover: the same picture as on the shelf, bigger. */
function PageCover({ it }: { it: BookItem }) {
  const { duo, game } = useKit();
  const photo = usePhoto(duo, it.entries.find((e) => e.photoPath)?.photoPath ?? null);
  return (
    <div className={`page-cover cover-${coverTint(it.cuisine)}${photo ? ' has-photo' : ''}`} aria-hidden="true">
      {photo ? <img src={photo} alt="" /> : <DishArt title={it.recipe} courses={it.courses} kind={game.covers?.[it.key]} />}
    </div>
  );
}

/** One dish, full screen: Back stays at the top, "Cook step by step" stays at the bottom. */
function RecipePage({ it, onClose }: { it: BookItem; onClose: () => void }) {
  const { duo, name, setHighlight, go, say } = useKit();
  const [steps, setSteps] = useState(false);
  const [more, setMore] = useState(false);
  const [picking, setPicking] = useState(false);
  const [sure, setSure] = useState(false);
  const backRef = useRef<HTMLButtonElement>(null);
  const { can, again } = useCookAgain();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const has = !!it.card || !!it.link;
  const latest = it.entries[0];
  const s = it.saved;
  const isUrl = /^https?:\/\/\S+$/.test(it.link);
  // A caption it kept, Instagram, TikTok and recipe pages can be sorted again; other videos (YouTube...) have nothing to read.
  const canReread = canSortAgain(it.card, it.link);
  const [redone, setRedone] = useState<{ before: RecipeCard; ing: number; steps: number } | null>(null);

  useEffect(() => {
    if (!confirm) return;
    const t = window.setTimeout(() => setConfirm(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirm]);

  // Where a brought-in recipe is kept: the newest stamp with a recipe (or the newest stamp), else the save.
  const view = bookHome(it, duo);

  async function remove() {
    if (!s) return;
    if (!confirm) return setConfirm(true);
    setBusy(true);
    try {
      await duo.removeSaved(s.id);
      say(`${it.recipe} is off the shelf.`, 'dice');
      onClose();
    } catch (e) {
      say(errText(e), 'dice');
      setBusy(false);
      setConfirm(false);
    }
  }

  /** Sorts it again with today's sorting (from the caption it kept, or its link), and keeps the old version for Undo. */
  async function reread() {
    if (!view || !it.card) return;
    setMore(false);
    setBusy(true);
    try {
      const next = await sortAgain(duo, it.link, it.card);
      if (!next) throw new Error('That came back without any ingredients or steps, so the recipe stays as it was.');
      await view.save(it.link, next);
      setRedone({ before: it.card, ing: ingredientCount(next.ingredients), steps: next.steps.length });
    } catch (e) {
      say(e instanceof CaptionOnly ? 'The post’s caption has no ingredients or steps to sort, so the recipe stays as it was.' : errText(e), 'dice');
    }
    setBusy(false);
  }

  /** The recipe as text, to the share sheet (or copied, where there's no share sheet). */
  async function send() {
    setMore(false);
    const text = recipeText(it.recipe, it.cuisine, it.card, it.link);
    try {
      if (navigator.share) {
        await navigator.share({ title: it.recipe, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      say('The recipe is copied. Paste it into a message or Notes.', 'chef');
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') say("Couldn't send the recipe from this phone.", 'dice');
    }
  }

  async function undoRedo() {
    if (!view || !redone) return;
    setBusy(true);
    try {
      await view.save(it.link, redone.before);
      setRedone(null);
      say('Back the way it was.', 'chef');
    } catch (e) {
      say(errText(e), 'dice');
    }
    setBusy(false);
  }

  const st = useSections(it.card, async (c) => {
    await view!.save(it.link, c);
    say(`${it.recipe} is updated.`, 'chef');
  });
  // While a section is being edited, Back becomes Cancel, and asks twice before losing changes.
  const back = () => {
    if (!st.edit) return onClose();
    if (st.dirty && !sure) return setSure(true);
    setSure(false);
    st.cancel();
  };
  useOverlay(back, backRef);
  useEffect(() => {
    if (!sure) return;
    const t = window.setTimeout(() => setSure(false), 4000);
    return () => window.clearTimeout(t);
  }, [sure]);

  const canCook = !!it.card?.steps.length && !!view;
  return (
    <Overlay>
      <div className="step-view recipe-page" role="dialog" aria-modal="true" aria-label={it.recipe}>
        <div className="step-bar">
          {st.edit
            ? <button ref={backRef} type="button" className="pill-btn" disabled={st.busy} onClick={back}><CloseIcon />{sure ? 'Tap again to discard' : 'Cancel'}</button>
            : <button ref={backRef} type="button" className="pill-btn" aria-label="Back to the recipe book" onClick={back}><BackIcon />Recipes</button>}
          <span className="grow" />
          {!it.times && <span className="tag rose">Want to try</span>}
          {it.times > 0 && it.rating != null && <Paws n={Math.round(it.rating)} size={18} />}
          {!st.edit && view && <button type="button" className="pill-btn" onClick={st.start}><PenIcon />Edit</button>}
          {!st.edit && <button type="button" className="pill-btn round" aria-haspopup="dialog" aria-label="More" onClick={() => setMore(true)}><DotsIcon /></button>}
        </div>
        <div className="recipe-scroll">
          <header className="stack tight">
            {!st.edit && <PageCover it={it} />}
            <span className="eyebrow">{it.cuisine}{coursesLine(it)}</span>
            <h1>{it.recipe}</h1>
            <span className="small muted">
              {it.times
                ? `${it.times === 1 ? 'Made once' : `Made ${it.times} times`} · last ${fmtDate(it.last)} · cooked by ${it.chefs.map(name).join(' and ')}`
                : `Saved by ${name(s!.addedBy)} · ${fmtDate(it.last)}`}
            </span>
            {!st.edit && factsLine(it.card) && <span className="small facts">{factsLine(it.card)}</span>}
          </header>
          {st.edit && (
            <section className="card stack edit-extras" aria-label="Course and picture">
              <CourseTags it={it} />
              {!it.entries.some((e) => e.photoPath) && (
                <button type="button" className="linkish start" aria-haspopup="dialog" onClick={() => setPicking(true)}>Change the cover picture</button>
              )}
            </section>
          )}
          {!has && it.times > 0 && <p className="small muted">This one was stamped before recipes were kept. Paste the recipe below and it stays in the book.</p>}
          {!st.edit && <div className="recipe-doors">
            {isUrl && <RecipeLink link={it.link} small />}
            <AddToGroceries title={it.recipe} cuisine={it.cuisine} card={it.card} remember={view ? (c) => view.save(it.link, c) : undefined} />
          </div>}
          {it.link && !isUrl && <p className="small" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{it.link}</p>}
          {view && !it.card && !st.edit && <BringIn id={view.id} link={it.link} save={view.save} />}
          {busy && !more && <p className="small muted" role="status">Sorting it again...</p>}
          {redone && !st.edit && (
            <div className="reread-note row" role="status">
              <span className="grow small">Brought in again: {redone.ing} ingredients, {redone.steps} steps. Your notes stayed.</span>
              <button type="button" className="btn small ghost" disabled={busy} onClick={() => void undoRedo()}>Undo</button>
              <button type="button" className="pill-btn" aria-label="Dismiss" onClick={() => setRedone(null)}><CloseIcon /></button>
            </div>
          )}
          {view && (
            <RecipeSections
              id={view.id} title={it.recipe} card={it.card} st={st} noteCount={it.notes.length + (s?.note ? 1 : 0)}
              notes={(it.notes.length > 0 || s?.note) && (
                <ul className="book-notes">
                  {s?.note && <li><span className="hand">"{s.note}"</span> <span className="small muted">{name(s.addedBy)}</span></li>}
                  {it.notes.map((n, i) => (
                    <li key={i}><span className="hand">"{n.text}"</span> <span className="small muted">{name(n.by)}, {fmtDate(n.at)}</span></li>
                  ))}
                </ul>
              )}
            />
          )}
        </div>
        {st.edit ? (
          <div className="recipe-cta">
            <button type="button" className="btn" disabled={st.busy} onClick={() => { setSure(false); void st.commit(); }}>{st.busy ? 'Saving...' : st.dirty ? 'Save' : 'Done'}</button>
          </div>
        ) : canCook && (
          <div className="recipe-cta">
            <button type="button" className="btn" onClick={() => setSteps(true)}>Cook step by step<NextIcon /></button>
          </div>
        )}
      </div>
      {steps && it.card && view && <StepByStep id={view.id} title={it.recipe} link={isUrl ? it.link : ''} card={it.card} onFix={(uses) => view.save(it.link, { ...it.card!, uses })} onClose={() => setSteps(false)} />}
      {picking && <CoverPicker it={it} onClose={() => setPicking(false)} />}
      {more && (
        <MoreSheet title={it.recipe} onClose={() => setMore(false)}>
          <div className="more-list">
            {can && isDinner(it.courses) && (
              <button type="button" onClick={() => again({ cuisine: it.cuisine, recipe: it.recipe, link: it.link, card: it.card })}>
                <span className="grow">{it.times ? 'Cook it again' : 'Pick it for the envelope'}</span><NextIcon />
              </button>
            )}
            {latest && <button type="button" onClick={() => { setHighlight(latest.id); go('passport'); }}><span className="grow">See it in the passport</span><NextIcon /></button>}
            {has && (
              <button type="button" onClick={() => void send()}>
                <span className="grow">Send this recipe<span className="sub">To a message or Notes: the ingredients, steps and your notes{isUrl ? ', with the link' : ''}.</span></span><NextIcon />
              </button>
            )}
            {canReread && view && (
              <button type="button" disabled={busy} onClick={() => void reread()}>
                <span className="grow">Bring it in again<span className="sub">{it.card?.source ? 'Sorts the caption it came with again' : 'Reads the link again and re-sorts it'}, with the newest sorting. Your notes stay.</span></span><NextIcon />
              </button>
            )}
            {!it.times && s && (
              <button type="button" className="danger" disabled={busy} onClick={() => void remove()}>
                <span className="grow">{confirm ? 'Tap again to remove it' : 'Remove from the book'}</span>
              </button>
            )}
          </div>
          {!view && <CourseTags it={it} />}
        </MoreSheet>
      )}
    </Overlay>
  );
}

/** A dish on the shelf: its plate photo if one was taken, otherwise a drawing made from its name. */
function Cover({ it, onOpen }: { it: BookItem; onOpen: () => void }) {
  const { duo, game } = useKit();
  const photo = usePhoto(duo, it.entries.find((e) => e.photoPath)?.photoPath ?? null);
  const rated = it.times > 0 && it.rating != null;
  const label = [
    it.recipe,
    it.cuisine,
    !it.times ? 'want to try' : rated ? `${it.rating} ${it.rating === 1 ? 'paw' : 'paws'}` : '',
    it.times === 1 ? 'made once' : it.times > 1 ? `made ${it.times} times` : '',
  ].filter(Boolean).join(', ');
  return (
    <button
      type="button" id={`page-${it.key}`} className={`cover cover-${coverTint(it.cuisine)}${it.times ? '' : ' to-try'}`}
      aria-haspopup="dialog" aria-label={label} onClick={onOpen}
    >
      {!it.times && <span className="ribbon" aria-hidden="true" />}
      <span className="cover-art">
        {photo ? <img src={photo} alt="" /> : <DishArt title={it.recipe} courses={it.courses} kind={game.covers?.[it.key]} />}
        {it.times > 0 && <span className="made-stamp" aria-hidden="true">Made ×{it.times}</span>}
      </span>
      <span className="cover-name">{it.recipe}</span>
      <span className="cover-meta" aria-hidden="true">
        <span className="cuis">{it.cuisine}</span>
        {rated && <span className="pw"><Paw size={11} color="currentColor" />{it.rating}</span>}
      </span>
    </button>
  );
}

/** How the shelves are grouped: one run of shelves, or a labelled shelf for each cuisine or course. */
export type ShelfGroup = 'none' | 'cuisine' | 'course';
const GROUP_KEY = 'duo-book-shelves';
const loadGroup = (): ShelfGroup => {
  try {
    const v = localStorage.getItem(GROUP_KEY);
    return v === 'cuisine' || v === 'course' ? v : 'none';
  } catch {
    return 'none';
  }
};

/** The dishes split into labelled shelves, keeping their order inside each. */
function groupShelves(items: BookItem[], by: ShelfGroup): Array<{ label: string; items: BookItem[] }> {
  if (by === 'none') return [{ label: '', items }];
  const groups = new Map<string, { label: string; items: BookItem[]; order: number | string }>();
  for (const it of items) {
    let key: string;
    let label: string;
    let order: number | string;
    if (by === 'cuisine') {
      label = it.cuisine.trim() || 'Other';
      key = label.toLowerCase();
      order = key;
    } else {
      const c = COURSES.findIndex((x) => it.courses.includes(x.id));
      key = c < 0 ? 'none' : COURSES[c]!.id;
      label = c < 0 ? 'No course yet' : COURSES[c]!.plural;
      order = c < 0 ? 99 : c;
    }
    const g = groups.get(key) ?? { label, items: [], order };
    g.items.push(it);
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => (typeof a.order === 'number' ? (a.order as number) - (b.order as number) : String(a.order).localeCompare(String(b.order))));
}

/** Three to a shelf, each shelf with its plank underneath, and a label on each group's first shelf. */
function Shelves({ items, by, onOpen }: { items: BookItem[]; by: ShelfGroup; onOpen: (key: string) => void }) {
  return (
    <div className="shelves">
      {groupShelves(items, by).map((g) => {
        const rows: BookItem[][] = [];
        for (let i = 0; i < g.items.length; i += 3) rows.push(g.items.slice(i, i + 3));
        return (
          <section key={g.label || 'all'} className="shelf-group" aria-label={g.label || undefined}>
            {g.label && <h3 className="shelf-label"><span>{g.label}</span><span className="n">{g.items.length}</span></h3>}
            {rows.map((row) => (
              <div key={row[0]!.key} className="shelf-row">
                <div className="shelf">{row.map((it) => <Cover key={it.key} it={it} onOpen={() => onOpen(it.key)} />)}</div>
                <div className="plank" aria-hidden="true" />
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}

/** Pick the drawing for a dish whose name the drawing guessed wrong. Both phones see the choice. */
function CoverPicker({ it, onClose }: { it: BookItem; onClose: () => void }) {
  const { duo, game, say } = useKit();
  const closeRef = useRef<HTMLButtonElement>(null);
  useOverlay(onClose, closeRef);
  const picked = game.covers?.[it.key] ?? null;
  const guess = dishKind(it.recipe, it.courses);
  async function pick(kind: DishKind | null) {
    try {
      await duo.update((g) => setCover(g, it.key, kind === guess ? null : kind));
      onClose();
    } catch (e) {
      say(errText(e), 'dice');
    }
  }
  return (
    <Overlay>
      <div className="video-dim no-swipe" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="video-sheet sheet-up cover-picker" role="dialog" aria-modal="true" aria-label={`Picture for ${it.recipe}`}>
          <div className="video-top">
            <strong className="grow">Picture for {it.recipe}</strong>
            <button ref={closeRef} type="button" className="pill-btn" aria-label="Close" onClick={onClose}><CloseIcon />Close</button>
          </div>
          <div className={`picker-grid cover-${coverTint(it.cuisine)}`} role="group" aria-label="Drawings">
            {DISHES.map(([kind, label]) => (
              <button key={kind} type="button" className="pick-dish" aria-pressed={(picked ?? guess) === kind} onClick={() => void pick(kind)}>
                <DishArt title={it.recipe} kind={kind} />
                <span>{label}</span>
              </button>
            ))}
          </div>
          {picked && <button type="button" className="linkish start" onClick={() => void pick(null)}>Let the name choose again</button>}
        </div>
      </div>
    </Overlay>
  );
}

export function BookScreen() {
  const { snap, duo, go } = useKit();
  const [q, setQ] = useState<BookQuery>(loadQuery);
  // A dish handed over from a menu or "What can we make?", and a link shared in from another app.
  const [focus] = useState(peekFocusDish);
  const [shared] = useState(peekSharedLink);
  useEffect(() => {
    clearFocusDish();
    takeSharedLink();
  }, []);
  const [open, setOpen] = useState<string | null>(focus);
  const [adding, setAdding] = useState(!!shared);
  const [firstLink, setFirstLink] = useState(shared ?? undefined);
  const [more, setMore] = useState(false);
  const [making, setMaking] = useState(false);
  const [resort, setResort] = useState(false);
  const [group, setGroup] = useState<ShelfGroup>(loadGroup);
  useEffect(() => {
    try { localStorage.setItem(GROUP_KEY, group); } catch { /* private mode */ }
  }, [group]);
  // Paws fly when a new recipe lands.
  const [cheer, setCheer] = useState(0);
  useEffect(() => {
    if (!cheer) return;
    const t = window.setTimeout(() => setCheer(0), 2800);
    return () => window.clearTimeout(t);
  }, [cheer]);
  const book = useMemo(() => buildBook(snap.entries, snap.saved, snap.tags), [snap.entries, snap.saved, snap.tags]);
  const cuisines = useMemo(() => bookCuisines(book), [book]);
  // A remembered cuisine that's no longer in the book (its stamp was removed) shouldn't hide everything.
  const base = focus ? { ...ALL_RECIPES, sort: q.sort } : q;
  const query = cuisines.some((c) => c.key === base.cuisine) ? base : { ...base, cuisine: '' };
  const shown = useMemo(() => filterBook(book, query), [book, query]);
  const filtered = query.text.trim() !== '' || query.cuisine !== '' || query.paws !== 'all' || query.shelf !== 'all' || query.course !== '';
  // How many of the tucked-away filters are on, for the Filters button.
  const extra = (query.cuisine ? 1 : 0) + (q.shelf === 'cooked' ? 1 : 0) + (query.paws !== 'all' && q.shelf !== 'try' ? 1 : 0) + (q.sort !== 'newest' ? 1 : 0) + (group !== 'none' ? 1 : 0);
  const page = open ? book.find((b) => b.key === open) : undefined;
  const cooked = book.filter((b) => b.times > 0).length;
  const canResort = useMemo(() => sortable(book, duo).length > 0, [book, duo]);
  const toTry = book.length - cooked;

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* private mode */ }
  }, [q]);
  useEffect(() => {
    if (!focus) return;
    setQ((x) => ({ ...ALL_RECIPES, sort: x.sort }));
    window.setTimeout(() => document.getElementById(`page-${focus}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }, [focus]);

  const set = (patch: Partial<BookQuery>) => setQ((x) => ({ ...x, ...patch }));

  /** Opens one dish's page, clearing filters so it shows. */
  function jump(key: string) {
    setQ((x) => ({ ...ALL_RECIPES, sort: x.sort }));
    setOpen(key);
    window.setTimeout(() => document.getElementById(`page-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }

  function saved(key: string | null) {
    setAdding(false);
    if (!key) return;
    setQ({ ...ALL_RECIPES, sort: 'newest', shelf: 'try' });
    setOpen(key);
  }

  // One short header: the title, its little cat, and + to add a recipe.
  const head = (
    <header className="page-head book-head">
      <h1 className="grow">Recipe book</h1>
      <span className="book-head-cat" aria-hidden="true"><BookCat /></span>
      <button type="button" className="round-add" aria-label="Add a recipe" aria-haspopup="dialog" onClick={() => { setAdding(true); setMaking(false); }}>
        <PlusIcon />
      </button>
    </header>
  );
  const adder = adding && (
    <AddRecipe
      book={book} cuisines={cuisines.map((c) => c.label)} initial={firstLink} onClose={() => { setAdding(false); setFirstLink(undefined); }}
      onDone={(key, isNew) => { setFirstLink(undefined); if (isNew) setCheer(Date.now()); if (book.some((b) => b.key === key)) { setAdding(false); setOpen(key); } else saved(key); }}
    />
  );

  if (!book.length) {
    return (
      <>
        {head}
        {adder}
          <div className="card center">
            <Cat role="chef" size={84} hat />
            <h2>The book is empty</h2>
            <p className="muted">Every dinner you stamp lands here with its recipe and its paws. Found something you'd like to try? Save it here too.</p>
            <button type="button" className="btn small" onClick={() => setAdding(true)}><PlusIcon />Add a recipe</button>
          </div>
      </>
    );
  }

  return (
    <>
      {head}
      {/* Search and filters on one row, then a single row of chips; the shelves start right under them. */}
      <section className="book-filters" aria-label="Find a recipe">
        <div className="row" style={{ gap: 8 }}>
          <label className="vh" htmlFor="book-search">Search the recipe book</label>
          <input
            id="book-search" className="field grow" type="search" enterKeyHint="search" autoComplete="off" maxLength={80}
            placeholder="Search dishes or ingredients" value={q.text} onChange={(e) => set({ text: e.target.value })}
          />
          <button type="button" className="filter-btn" aria-label={extra ? `Filters, ${extra} on` : 'Filters'} aria-expanded={more} aria-controls="book-more" onClick={() => setMore(!more)}>
            <FilterIcon />{extra > 0 && <span className="nav-count">{extra}</span>}
          </button>
        </div>
        {more && (
        <div className="stack rise" id="book-more" style={{ gap: 10 }}>
        <div className="book-selects">
          <label className="stack tight">
            <span className="lab">Shelf</span>
            <select className="field" value={q.shelf} onChange={(e) => set({ shelf: e.target.value as Shelf })}>
              <option value="all">Everything ({book.length})</option>
              <option value="cooked">Cooked ({cooked})</option>
              <option value="try">Want to try ({toTry})</option>
            </select>
          </label>
          <label className="stack tight">
            <span className="lab">Cuisine</span>
            <select className="field" value={query.cuisine} onChange={(e) => set({ cuisine: e.target.value })}>
              <option value="">Every cuisine</option>
              {cuisines.map((c) => <option key={c.key} value={c.key}>{c.label} ({c.count})</option>)}
            </select>
          </label>
          <label className="stack tight">
            <span className="lab">Group shelves</span>
            <select className="field" value={group} onChange={(e) => setGroup(e.target.value as ShelfGroup)}>
              <option value="none">All together</option>
              <option value="cuisine">By cuisine</option>
              <option value="course">By course</option>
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
        {canResort && (
          <button type="button" className="linkish start resort-door" aria-haspopup="dialog" onClick={() => setResort(true)}>
            Sort imported recipes again
          </button>
        )}
        </div>
        )}
        {resort && <ResortSheet book={book} onClose={() => setResort(false)} />}
      </section>

      {adder}
      {making && <WhatCanWeMake book={book} onOpen={jump} onClose={() => setMaking(false)} />}

      <div className="course-row" role="group" aria-label="Shelf and course">
        <button type="button" className="course-pick" aria-pressed={q.shelf === 'all' && !q.course} onClick={() => set({ shelf: 'all', course: '' })}>
          All<span className="n">{book.length}</span>
        </button>
        <button type="button" className="course-pick" aria-pressed={q.shelf === 'try'} onClick={() => set({ shelf: q.shelf === 'try' ? 'all' : 'try' })}>
          Want to try<span className="n">{toTry}</span>
        </button>
        <button type="button" className="course-pick" aria-pressed={making} onClick={() => { setMaking(!making); setAdding(false); }}>
          What can we make?{pantryCount() > 0 && <span className="n">{pantryCount()}</span>}
        </button>
        <button type="button" className="course-pick door" onClick={() => go('menus')}>
          Menus<NextIcon />
        </button>
        {COURSES.map((c) => {
          const n = book.filter((b) => b.courses.includes(c.id)).length;
          return (
            <button key={c.id} type="button" className="course-pick" aria-pressed={q.course === c.id} onClick={() => set({ course: q.course === c.id ? '' : c.id })}>
              {c.plural}{n > 0 && <span className="n">{n}</span>}
            </button>
          );
        })}
      </div>


      {/* The count only when it says something: how many of the book a search or filter left. */}
      <div className="row book-count" style={{ gap: 8 }} role="status" aria-live="polite">
        {filtered && (
          <>
            <span className="small muted grow">{`${shown.length} of ${book.length} ${book.length === 1 ? 'dish' : 'dishes'}`}</span>
            <button type="button" className="linkish" onClick={() => setQ({ ...ALL_RECIPES, sort: q.sort })}>Clear filters</button>
          </>
        )}
      </div>

      {page && <RecipePage key={page.key} it={page} onClose={() => setOpen(null)} />}
      {cheer > 0 && <Overlay><PawConfetti key={cheer} /></Overlay>}
      {shown.length === 0 ? (
        <div className="card center">
          <Cat role="dice" size={72} />
          {q.shelf === 'try' && !toTry ? (
            <>
              <h2>Nothing to try yet</h2>
              <p className="muted">Saw a recipe you'd like to make some day? Tap "Add a recipe" and it waits here.</p>
            </>
          ) : (
            <>
              <h2>Nothing on this page</h2>
              <p className="muted">No dish matches all of that. Try fewer filters.</p>
            </>
          )}
        </div>
      ) : (
        <Shelves items={shown} by={group} onOpen={setOpen} />
      )}
    </>
  );
}
