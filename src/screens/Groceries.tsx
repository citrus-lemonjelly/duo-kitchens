// The shared grocery list. Recipes go on from the book, the calendar or "On this day"; the list
// scales each to how many you're cooking for, adds up what matches, and sorts it by aisle. Both
// phones see the same list and ticks as they happen, so you can split up in the shop.
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { plansAhead } from '../game/calendar';
import { buildList, parseServes, shareText, type ListLine, type ListRecipe, type Marks, type ShareOptions } from '../game/grocery';
import type { GroceryRow } from '../game/types';
import { errText, useKit } from '../kit';
import { Cat } from '../ui/Cat';
import { CloseIcon, PlusIcon } from '../ui/icons';
import { COOKING_FOR } from '../ui/AddToGroceries';
import { RecipesNav, Stepper } from '../ui/RecipesNav';

const SHARE_KEY = 'duo-share-options';
const SHARE_DEFAULT: ShareOptions = { ticked: false, from: true, aisles: true };

function loadShare(): ShareOptions {
  try {
    const v = JSON.parse(localStorage.getItem(SHARE_KEY) ?? 'null') as Partial<ShareOptions> | null;
    if (!v || typeof v !== 'object') return SHARE_DEFAULT;
    return { ticked: v.ticked === true, from: v.from !== false, aisles: v.aisles !== false };
  } catch {
    return SHARE_DEFAULT;
  }
}

/** Runs a list change, and says what went wrong if it fails (usually no signal in the shop). */
function useAct() {
  const { say } = useKit();
  return (p: Promise<unknown>) => p.catch((e) => say(errText(e), 'dice'));
}

function CookingFor({ r }: { r: GroceryRow }) {
  const { duo } = useKit();
  const act = useAct();
  const [changing, setChanging] = useState(false);
  return (
    <li className="cook-for">
      <div className="row" style={{ gap: 10 }}>
        <span className="stack tight grow">
          <span className="t">{r.text}</span>
          <span className="small muted">
            {r.makes ? `The recipe makes ${r.makes}` : "The recipe doesn't say how many, so it's as written"}
            {' · '}
            <button type="button" className="linkish inline" aria-expanded={changing} onClick={() => setChanging(!changing)}>{changing ? 'Done' : 'Change'}</button>
          </span>
        </span>
        <Stepper value={r.servings} label={`Cooking ${r.text} for`} onChange={(n) => void act(duo.updateGrocery(r.id, { servings: n }))} />
        <button type="button" className="x-btn" aria-label={`Take ${r.text} off the list`} onClick={() => void act(duo.removeGrocery(r.id))}><CloseIcon /></button>
      </div>
      {changing && (
        <div className="row rise" style={{ gap: 10 }}>
          <span className="small grow">How many the recipe makes as written</span>
          <Stepper value={r.makes ?? r.servings} label={`${r.text} makes`} onChange={(n) => void act(duo.updateGrocery(r.id, { makes: n }))} />
        </div>
      )}
    </li>
  );
}

function Line({ l, onTick, side }: { l: ListLine; onTick: () => void; side?: { label: string; aria: string; run: () => void } }) {
  return (
    <li className={`g-line${l.done ? ' done' : ''}`}>
      <button type="button" className="g-tick" role="checkbox" aria-checked={l.done} onClick={onTick}>
        <span className="box" aria-hidden="true" />
        <span className="stack tight grow">
          <span className="g-text">{l.text}</span>
          {(l.from.length > 0 || l.was) && (
            <span className="g-from">
              {l.from.length > 0 && `for ${l.from.join(', ')}`}
              {l.was && `${l.from.length ? ' · ' : ''}${l.from.length > 1 ? 'the recipes say' : 'the recipe says'} ${l.was}`}
            </span>
          )}
        </span>
      </button>
      {side && <button type="button" className="linkish g-side" aria-label={side.aria} onClick={side.run}>{side.label}</button>}
    </li>
  );
}

export function GroceriesScreen() {
  const { duo, snap, go, say } = useKit();
  const act = useAct();
  const [text, setText] = useState('');
  const [showStaples, setShowStaples] = useState(false);
  const [showHave, setShowHave] = useState(false);
  const [opts, setOpts] = useState<ShareOptions>(loadShare);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    try { localStorage.setItem(SHARE_KEY, JSON.stringify(opts)); } catch { /* private mode */ }
  }, [opts]);
  useEffect(() => {
    if (!confirm) return;
    const t = window.setTimeout(() => setConfirm(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirm]);

  const rows = snap.groceries;
  const recipes = rows.filter((g) => g.kind === 'recipe');
  const extras = rows.filter((g) => g.kind === 'extra');
  const staples = rows.filter((g) => g.kind === 'staple').map((g) => g.text);
  const list = useMemo(() => {
    const marks: Marks = { got: new Set(), have: new Set(), need: new Set() };
    for (const g of rows) if (g.kind === 'got' || g.kind === 'have' || g.kind === 'need') marks[g.kind].add(g.text);
    const rs: ListRecipe[] = rows.filter((g) => g.kind === 'recipe').map((g) => ({ id: g.id, title: g.text, ingredients: g.ingredients, makes: g.makes, servings: g.servings }));
    return buildList(rs, marks, rows.filter((g) => g.kind === 'staple').map((g) => g.text));
  }, [rows]);

  // Planned dinners in the next week that have a recipe and aren't on the list yet.
  const onList = new Set(recipes.map((r) => r.text.toLowerCase()));
  const week = plansAhead(snap.plans, new Date(), 7).filter((p) => p.card?.ingredients.length && !onList.has(p.recipe.toLowerCase()));
  const [adding, setAdding] = useState(false);

  async function addWeek() {
    setAdding(true);
    try {
      for (const p of week) {
        await duo.addGrocery({ kind: 'recipe', text: p.recipe, cuisine: p.cuisine, ingredients: p.card!.ingredients, makes: parseServes(p.card!.serves), servings: COOKING_FOR });
      }
      say(week.length === 1 ? `${week[0]!.recipe} is on the list.` : `${week.length} planned dinners are on the list.`, 'chef');
    } catch (e) {
      say(errText(e), 'dice');
    } finally {
      setAdding(false);
    }
  }

  const total = list.count + extras.length;
  const done = list.done + extras.filter((x) => x.done).length;
  const empty = !recipes.length && !extras.length;

  async function addOwn(e: FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    try {
      await duo.addGrocery({ kind: 'extra', text: t });
      setText('');
    } catch (err) {
      say(errText(err), 'dice');
    }
  }

  async function share() {
    const body = shareText('Groceries', list, extras.map((x) => ({ text: x.text, done: x.done })), opts);
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Groceries', text: body });
        return;
      }
      await navigator.clipboard.writeText(body);
      say('The list is copied. Paste it into Notes or a message.', 'chef');
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') say("Couldn't share the list from this phone.", 'dice');
    }
  }

  async function clear() {
    if (!confirm) return setConfirm(true);
    setConfirm(false);
    await act(duo.clearGroceries());
  }

  const mark = (kind: 'got' | 'have' | 'need', key: string, on: boolean) => void act(duo.markGrocery(kind, key, on));

  return (
    <>
      <header className="page-head">
        <div className="grow stack tight">
          <span className="hand">One list, both phones</span>
          <h1>Groceries</h1>
        </div>
      </header>
      <RecipesNav on="groceries" />

      {week.length > 0 && (
        <section className="card week-plans" aria-label="This week's plans">
          <p className="small"><b>Planned this week:</b> {week.map((p) => p.recipe).join(', ')}</p>
          <button type="button" className="btn ghost small" disabled={adding} onClick={() => void addWeek()}>
            {week.length === 1 ? 'Add it to the list' : `Add all ${week.length} to the list`}
          </button>
        </section>
      )}

      {empty ? (
        <div className="card center">
          <Cat role="chef" size={84} hat />
          <h2>The list is empty</h2>
          <p className="muted">Tap "Add to groceries" on a recipe in the book or a day on the calendar. Everything you need lands here, sorted by aisle.</p>
          <button type="button" className="btn ghost small" onClick={() => go('book')}>Open the recipe book</button>
        </div>
      ) : (
        <>
          {recipes.length > 0 && (
            <section className="card" aria-label="Cooking for">
              <h2>Cooking for</h2>
              <ul className="plain-list cook-for-list">{recipes.map((r) => <CookingFor key={r.id} r={r} />)}</ul>
              <p className="small muted">Cooking ahead? Turn it up: 6 covers three nights for two.</p>
            </section>
          )}

          <section className="card g-list" aria-label="To buy">
            <div className="row">
              <h2 className="grow">To buy</h2>
              <span className="small muted" role="status">{done} of {total} in the basket</span>
            </div>
            {list.aisles.map((g) => (
              <div key={g.aisle} className="g-aisle">
                <h3 className="eyebrow">{g.aisle}</h3>
                <ul className="plain-list">
                  {g.lines.map((l) => (
                    <Line
                      key={l.key} l={l} onTick={() => mark('got', l.key, !l.done)}
                      side={l.done ? undefined : { label: 'Have it', aria: `Already have ${l.text}`, run: () => mark('have', l.key, true) }}
                    />
                  ))}
                </ul>
              </div>
            ))}
            {extras.length > 0 && (
              <div className="g-aisle">
                <h3 className="eyebrow">Also</h3>
                <ul className="plain-list">
                  {extras.map((x) => (
                    <Line
                      key={x.id} l={{ key: x.id, text: x.text, was: null, from: [], aisle: 'Pantry', done: x.done }}
                      onTick={() => void act(duo.updateGrocery(x.id, { done: !x.done }))}
                      side={{ label: 'Remove', aria: `Remove ${x.text}`, run: () => void act(duo.removeGrocery(x.id)) }}
                    />
                  ))}
                </ul>
              </div>
            )}

            {list.have.length > 0 && (
              <div className="g-fold">
                <button type="button" className="g-fold-head" aria-expanded={showHave} onClick={() => setShowHave(!showHave)}>
                  <span className="grow">Already in the kitchen <span className="muted">({list.have.length})</span></span>
                  <span className="small muted">{showHave ? 'Hide' : 'Show'}</span>
                </button>
                {showHave && (
                  <ul className="plain-list">
                    {list.have.map((l) => (
                      <li key={l.key} className="row g-folded">
                        <span className="grow">{l.text}</span>
                        <button type="button" className="linkish" aria-label={`Put ${l.text} back on the list`} onClick={() => mark('have', l.key, false)}>Put it back</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {list.staples.length > 0 ? (
              <div className="g-fold">
                <button type="button" className="g-fold-head" aria-expanded={showStaples} onClick={() => setShowStaples(!showStaples)}>
                  <span className="grow">Staples you always have: <span className="muted">{list.staples.map((s) => s.text).join(', ')}</span></span>
                  <span className="small muted">{showStaples ? 'Hide' : 'Show'}</span>
                </button>
                {showStaples && (
                  <ul className="plain-list">
                    {list.staples.map((l) => (
                      <li key={l.key} className="row g-folded">
                        <span className="grow">{l.text}</span>
                        <button type="button" className="linkish" aria-label={`Out of ${l.text}: add it to the list`} onClick={() => mark('need', l.key, true)}>Out of it</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : !staples.length && recipes.length > 0 ? (
              <button type="button" className="linkish start" onClick={() => go('settings')}>Always have salt and oil? Set your staples in Settings</button>
            ) : null}
          </section>
        </>
      )}

      <form className="card g-add" onSubmit={(e) => void addOwn(e)}>
        <label className="lab" htmlFor="g-own">Add your own</label>
        <div className="row" style={{ gap: 8 }}>
          <input
            id="g-own" className="field grow" maxLength={160} autoComplete="off" enterKeyHint="done"
            placeholder="Cat food, paper towels..." value={text} onChange={(e) => setText(e.target.value)}
          />
          <button type="submit" className="btn small" disabled={!text.trim()}><PlusIcon />Add</button>
        </div>
      </form>

      {!empty && (
        <section className="card" aria-label="Share the list">
          <button type="button" className="btn" onClick={() => void share()}>Share the list</button>
          <fieldset className="g-opts">
            <legend className="small muted">When sharing</legend>
            <label className="check"><input type="checkbox" checked={opts.ticked} onChange={(e) => setOpts({ ...opts, ticked: e.target.checked })} />Include ticked items</label>
            <label className="check"><input type="checkbox" checked={opts.from} onChange={(e) => setOpts({ ...opts, from: e.target.checked })} />Say which recipe each is for</label>
            <label className="check"><input type="checkbox" checked={opts.aisles} onChange={(e) => setOpts({ ...opts, aisles: e.target.checked })} />Group by aisle</label>
          </fieldset>
          <button type="button" className="linkish start" onClick={() => void clear()}>{confirm ? 'Tap again to clear everything but your staples' : 'Start a new list'}</button>
        </section>
      )}
    </>
  );
}
