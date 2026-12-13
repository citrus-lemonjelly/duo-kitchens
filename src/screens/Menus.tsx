// Dinner party menus: a few dishes from the recipe book, course by course (appetizers, entrées,
// sides, desserts, drinks), for a night with guests or a date night. "Shop for it" puts every
// dish with a recipe on the grocery list, scaled to how many it's for. Menus live in the Recipes
// tab, apart from envelope nights.
import { useEffect, useMemo, useState } from 'react';
import { buildBook, dishKey, type BookItem } from '../game/book';
import { COURSES, type Course } from '../game/courses';
import { parseServes } from '../game/grocery';
import { MENU_MAX_ITEMS, parseDay } from '../game/rules';
import type { Menu, MenuItem } from '../game/types';
import { focusDish } from '../handoff';
import { errText, useKit } from '../kit';
import { MenuCat } from '../ui/Art';
import { Cat } from '../ui/Cat';
import { BackIcon, CartIcon, CloseIcon, PlusIcon } from '../ui/icons';
import { Stepper } from '../ui/RecipesNav';

const fmtDay = (day: string) => {
  const d = parseDay(day);
  return d ? d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : day;
};

function MenuForm({ menu, book, onDone }: { menu?: Menu; book: BookItem[]; onDone: () => void }) {
  const { duo, say } = useKit();
  const [name, setName] = useState(menu?.name ?? '');
  const [day, setDay] = useState(menu?.day ?? '');
  const [serves, setServes] = useState(menu?.serves ?? 4);
  const [note, setNote] = useState(menu?.note ?? '');
  const [items, setItems] = useState<MenuItem[]>(menu?.items ?? []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const sorted = useMemo(() => [...book].sort((x, y) => x.recipe.localeCompare(y.recipe)), [book]);
  const chosen = (it: BookItem) => items.some((i) => dishKey(i.cuisine, i.recipe) === it.key);

  function add(course: Course, key: string) {
    const it = book.find((b) => b.key === key);
    if (!it || chosen(it) || items.length >= MENU_MAX_ITEMS) return;
    setItems([...items, { recipe: it.recipe, cuisine: it.cuisine, course }]);
    setErr('');
  }

  async function save() {
    setBusy(true);
    setErr('');
    try {
      await duo.saveMenu({ name, day: day || null, serves, items, note }, menu?.id);
      say(menu ? 'Menu saved.' : `${name.trim()} is on the menu board.`, 'chef');
      onDone();
    } catch (e) {
      setErr(errText(e));
      setBusy(false);
    }
  }

  return (
    <section className="ruled menu-form rise" aria-label={menu ? 'Change the menu' : 'A new menu'}>
      <span className="hand">{menu ? 'Change the menu' : 'A new menu'}</span>
      <label className="stack tight">
        <span className="lab">Name</span>
        <input className="field" maxLength={60} autoComplete="off" placeholder="Date night, Friendsgiving..." value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="menu-when">
        <label className="stack tight grow">
          <span className="lab">Night <span className="small muted" style={{ fontWeight: 400 }}>(optional)</span></span>
          <input className="field" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
        </label>
        <div className="stack tight">
          <span className="lab" id="menu-serves">For</span>
          <Stepper value={serves} onChange={setServes} label="How many it's for" />
        </div>
      </div>
      {COURSES.map((c) => {
        const mine = items.filter((i) => i.course === c.id);
        const tagged = sorted.filter((b) => b.courses.includes(c.id) && !chosen(b));
        const rest = sorted.filter((b) => !b.courses.includes(c.id) && !chosen(b));
        return (
          <div key={c.id} className="menu-course">
            <span className="eyebrow">{c.plural}</span>
            {mine.length > 0 && (
              <ul className="plain-list menu-picked">
                {mine.map((i) => (
                  <li key={`${i.cuisine}|${i.recipe}`} className="row">
                    <span className="grow">{i.recipe} <span className="small muted">{i.cuisine}</span></span>
                    <button type="button" className="x-btn" aria-label={`Take ${i.recipe} off the menu`} onClick={() => setItems(items.filter((x) => x !== i))}><CloseIcon /></button>
                  </li>
                ))}
              </ul>
            )}
            <label className="vh" htmlFor={`add-${c.id}`}>Add {c.label.toLowerCase()}</label>
            <select id={`add-${c.id}`} className="field menu-add" value="" onChange={(e) => add(c.id, e.target.value)}>
              <option value="">+ Add {c.id === 'appetizer' || c.id === 'entree' ? 'an' : 'a'} {c.label.toLowerCase()}...</option>
              {tagged.length > 0 && (
                <optgroup label={`Tagged ${c.plural.toLowerCase()}`}>
                  {tagged.map((b) => <option key={b.key} value={b.key}>{b.recipe} ({b.cuisine})</option>)}
                </optgroup>
              )}
              {rest.length > 0 && (
                <optgroup label="Everything else in the book">
                  {rest.map((b) => <option key={b.key} value={b.key}>{b.recipe} ({b.cuisine})</option>)}
                </optgroup>
              )}
            </select>
          </div>
        );
      })}
      <p className="small muted">Not in the book yet? Save it to the book first, and tag its course while you're there.</p>
      <label className="stack tight">
        <span className="lab">Note <span className="small muted" style={{ fontWeight: 400 }}>(optional)</span></span>
        <input className="field" maxLength={200} autoComplete="off" placeholder="Candles, the good plates..." value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {err && <p className="small err" role="alert">{err}</p>}
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn small" disabled={busy || !name.trim() || !items.length} onClick={() => void save()}>{menu ? 'Save the menu' : 'Make the menu'}</button>
        <button type="button" className="linkish" disabled={busy} onClick={onDone}>Cancel</button>
      </div>
    </section>
  );
}

function MenuCard({ m, book }: { m: Menu; book: BookItem[] }) {
  const { duo, snap, go, say, name, me } = useKit();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!confirm) return;
    const t = window.setTimeout(() => setConfirm(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirm]);

  if (editing) return <MenuForm menu={m} book={book} onDone={() => setEditing(false)} />;

  const page = (i: MenuItem) => book.find((b) => b.key === dishKey(i.cuisine, i.recipe));
  const onList = (title: string) => snap.groceries.some((g) => g.kind === 'recipe' && g.text.toLowerCase() === title.toLowerCase());
  const shoppable = m.items.filter((i) => page(i)?.card?.ingredients.length);
  const toAdd = shoppable.filter((i) => !onList(i.recipe));
  const noRecipe = m.items.filter((i) => !page(i)?.card?.ingredients.length);

  async function shop() {
    setBusy(true);
    try {
      for (const i of toAdd) {
        const card = page(i)!.card!;
        await duo.addGrocery({ kind: 'recipe', text: i.recipe, cuisine: i.cuisine, ingredients: card.ingredients, makes: parseServes(card.serves), servings: m.serves });
      }
      say(toAdd.length === 1 ? `${toAdd[0]!.recipe} is on the grocery list, for ${m.serves}.` : `${toAdd.length} dishes are on the grocery list, for ${m.serves}.`, 'chef');
    } catch (e) {
      say(errText(e), 'dice');
    }
    setBusy(false);
  }

  async function remove() {
    if (!confirm) return setConfirm(true);
    try {
      await duo.removeMenu(m.id);
      say(`${m.name} is off the menu board.`, 'dice');
    } catch (e) {
      say(errText(e), 'dice');
    }
  }

  function open(i: MenuItem) {
    focusDish(dishKey(i.cuisine, i.recipe));
    go('book');
  }

  return (
    <article className="menu-card">
      <div className="menu-top">
        <span className="eyebrow">{m.day ? fmtDay(m.day) : 'Some day'} · for {m.serves}</span>
        <h2 className="menu-name">{m.name}</h2>
        {m.note && <p className="hand menu-note">"{m.note}"</p>}
      </div>
      {COURSES.filter((c) => m.items.some((i) => i.course === c.id)).map((c) => (
        <div key={c.id} className="menu-section">
          <span className="menu-course-name">{c.plural}</span>
          {m.items.filter((i) => i.course === c.id).map((i) => (
            <button key={`${i.cuisine}|${i.recipe}`} type="button" className="menu-dish" onClick={() => open(i)}>
              {i.recipe}
              <span className="small muted">{page(i) ? i.cuisine : `${i.cuisine} · no longer in the book`}</span>
            </button>
          ))}
        </div>
      ))}
      <div className="menu-foot">
        {shoppable.length > 0 && (
          toAdd.length ? (
            <button type="button" className="btn small" disabled={busy} onClick={() => void shop()}><CartIcon />Shop for it</button>
          ) : (
            <button type="button" className="btn ghost small" onClick={() => go('groceries')}><CartIcon />On the list</button>
          )
        )}
        <span className="grow" />
        <button type="button" className="linkish" onClick={() => setEditing(true)}>Change</button>
        <button type="button" className="linkish" onClick={() => void remove()}>{confirm ? 'Tap again to remove' : 'Remove'}</button>
      </div>
      {noRecipe.length > 0 && shoppable.length > 0 && (
        <p className="small muted">{noRecipe.map((i) => i.recipe).join(', ')} {noRecipe.length === 1 ? "has" : 'have'} no recipe kept, so {noRecipe.length === 1 ? "it isn't" : "they aren't"} on the list.</p>
      )}
      <span className="small muted">Made by {m.addedBy === me ? 'you' : name(m.addedBy)}</span>
    </article>
  );
}

export function MenusScreen() {
  const { snap, go } = useKit();
  const [making, setMaking] = useState(false);
  const book = useMemo(() => buildBook(snap.entries, snap.saved, snap.tags), [snap.entries, snap.saved, snap.tags]);
  const tagged = book.some((b) => b.courses.some((c) => c !== 'entree'));

  return (
    <>
      <button type="button" className="linkish start row back-link" onClick={() => go('book')}>
        <BackIcon />Recipe book
      </button>
      <header className="page-head art-head">
        <div className="grow stack tight">
          <span className="hand">Guests, dates and feasts</span>
          <h1>Menus</h1>
        </div>
        <MenuCat />
      </header>
      {making ? (
        <MenuForm book={book} onDone={() => setMaking(false)} />
      ) : (
        <button type="button" className="btn ghost small save-btn" disabled={!book.length} onClick={() => setMaking(true)}><PlusIcon />Make a menu</button>
      )}
      {!making && !snap.menus.length && (
        <div className="card center">
          <Cat role="chef" size={84} hat />
          <h2>No menus yet</h2>
          <p className="muted">
            Having people over, or planning a date night? Put together an appetizer, a main, a side and a dessert from the book,
            then shop for the lot in one tap, scaled to how many are coming.
          </p>
          {!tagged && <p className="small muted">Tip: tag dishes in the book as appetizers, sides, desserts or drinks and they're offered first.</p>}
          {!book.length && <p className="small muted">The recipe book is empty for now. Stamp a dinner or save a recipe to try first.</p>}
        </div>
      )}
      <div className="stack" style={{ gap: 12 }}>
        {snap.menus.map((m) => <MenuCard key={m.id} m={m} book={book} />)}
      </div>
    </>
  );
}
