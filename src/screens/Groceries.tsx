// The shared grocery list: one master list you shop from. Recipes go on from the book, the calendar
// or "On this day"; the list scales each to how many you're cooking for, adds up what matches, and
// sorts everything by aisle, your own items included. Both phones see the same list and ticks as
// they happen, so you can split up in the shop.
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { plansAhead } from '../game/calendar';
import { buildList, masterList, parseServes, shareText, type ListRecipe, type Marks, type MasterLine, type ShareOptions } from '../game/grocery';
import type { GroceryRow } from '../game/types';
import { errText, useKit } from '../kit';
import { BasketCat } from '../ui/Art';
import { Cat } from '../ui/Cat';
import { CartIcon, CloseIcon, PlusIcon } from '../ui/icons';
import { COOKING_FOR } from '../ui/AddToGroceries';
import { Stepper } from '../ui/RecipesNav';
import { loadAisleOrder, ShopMode } from '../ui/ShopMode';
import { SwapTip } from '../ui/SwapTip';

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
            {r.makes ? `Makes ${r.makes} as written` : 'As written'}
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

function Line({ l, showFrom, onTick, side }: { l: MasterLine; showFrom: boolean; onTick: () => void; side?: { label: string; aria: string; run: () => void } }) {
  const from = showFrom && l.from.length > 0;
  return (
    <li className={`g-line${l.done ? ' done' : ''}`}>
      <button type="button" className="g-tick" role="checkbox" aria-checked={l.done} onClick={onTick}>
        <span className="box" aria-hidden="true" />
        <span className="stack tight grow">
          <span className="g-text">{l.text}</span>
          {(from || l.was) && (
            <span className="g-from">
              {from && l.from.join(' + ')}
              {l.was && `${from ? ' · ' : ''}recipe says ${l.was}`}
            </span>
          )}
        </span>
      </button>
      {!l.done && <SwapTip line={l.text} />}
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
  const [showRecipes, setShowRecipes] = useState(false);
  const [showOpts, setShowOpts] = useState(false);
  const [opts, setOpts] = useState<ShareOptions>(loadShare);
  const [confirm, setConfirm] = useState(false);
  const [adding, setAdding] = useState(false);
  const [shopping, setShopping] = useState(false);
  const [order, setOrder] = useState(loadAisleOrder);
  const closeShop = useCallback(() => setShopping(false), []);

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
  const master = useMemo(() => masterList(list, extras.map((x) => ({ id: x.id, text: x.text, done: x.done })), order), [list, extras, order]);

  // Planned dinners in the next week that have a recipe and aren't on the list yet.
  const onList = new Set(recipes.map((r) => r.text.toLowerCase()));
  const week = plansAhead(snap.plans, new Date(), 7).filter((p) => p.card?.ingredients.length && !onList.has(p.recipe.toLowerCase()));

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
  // With one recipe, "for Tacos" under every line is just noise.
  const showFrom = recipes.length > 1;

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
  const tick = (l: MasterLine) => (l.own ? void act(duo.updateGrocery(l.own, { done: !l.done })) : mark('got', l.key, !l.done));

  return (
    <>
      <header className="page-head art-head">
        <div className="grow stack tight">
          <span className="hand">One list, both phones</span>
          <h1>Groceries</h1>
        </div>
        <BasketCat />
      </header>

      {week.length > 0 && (
        <section className="week-plans" aria-label="This week's plans">
          <p className="small grow"><b>Planned this week:</b> {week.map((p) => p.recipe).join(', ')}</p>
          <button type="button" className="btn ghost small" disabled={adding} onClick={() => void addWeek()}>
            {week.length === 1 ? 'Add it' : `Add all ${week.length}`}
          </button>
        </section>
      )}

      <section className="card g-list" aria-label="The list">
        <div className="row">
          <h2 className="grow">The list</h2>
          {!empty && <span className="small muted" role="status">{done} of {total} in the basket{(snap.queued ?? 0) > 0 && ' · some ticks are waiting for signal'}</span>}
        </div>
        {!empty && (
          <button type="button" className="btn shop-btn" onClick={() => setShopping(true)}><CartIcon />At the store? Shop mode</button>
        )}

        <form className="g-add" onSubmit={(e) => void addOwn(e)}>
          <label className="vh" htmlFor="g-own">Add to the list</label>
          <input
            id="g-own" className="field grow" maxLength={160} autoComplete="off" enterKeyHint="done"
            placeholder="Add anything: avocados, cat food..." value={text} onChange={(e) => setText(e.target.value)}
          />
          <button type="submit" className="btn small" disabled={!text.trim()} aria-label="Add to the list"><PlusIcon /></button>
        </form>

        {recipes.length > 0 && (
          <div className="g-fold g-recipes">
            <button type="button" className="g-fold-head" aria-expanded={showRecipes} onClick={() => setShowRecipes(!showRecipes)}>
              <span className="grow">
                From {recipes.length === 1 ? 'one recipe' : `${recipes.length} recipes`}:{' '}
                <span className="muted">{recipes.map((r) => `${r.text} (for ${r.servings})`).join(', ')}</span>
              </span>
              <span className="small muted">{showRecipes ? 'Done' : 'Change'}</span>
            </button>
            {showRecipes && (
              <div className="stack rise" style={{ gap: 6 }}>
                <ul className="plain-list cook-for-list">{recipes.map((r) => <CookingFor key={r.id} r={r} />)}</ul>
                <p className="small muted">Cooking ahead? Turn it up: 6 covers three nights for two.</p>
              </div>
            )}
          </div>
        )}

        {empty ? (
          <div className="card center">
            <Cat role="guard" size={84} />
            <h2>Nothing on the list</h2>
            <p className="muted">Add things above, or tap "Add to groceries" on a recipe or a day on the calendar. It all lands here in one list, sorted by aisle.</p>
            <button type="button" className="btn ghost small" onClick={() => go('book')}>Open the recipe book</button>
          </div>
        ) : (
          master.map((g) => (
            <div key={g.aisle} className="g-aisle">
              <h3 className="eyebrow">{g.aisle}</h3>
              <ul className="plain-list">
                {g.lines.map((l) =>
                  l.own ? (
                    <Line
                      key={l.key} l={l} showFrom={showFrom} onTick={() => tick(l)}
                      side={{ label: 'Remove', aria: `Remove ${l.text}`, run: () => void act(duo.removeGrocery(l.own!)) }}
                    />
                  ) : (
                    <Line
                      key={l.key} l={l} showFrom={showFrom} onTick={() => tick(l)}
                      side={l.done ? undefined : { label: 'Have it', aria: `Already have ${l.text}`, run: () => mark('have', l.key, true) }}
                    />
                  ),
                )}
              </ul>
            </div>
          ))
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
          <button type="button" className="linkish start" onClick={() => go('settings')}>Always have salt and oil? Set your staples</button>
        ) : null}
      </section>

      {shopping && <ShopMode aisles={master} order={order} onOrder={setOrder} onTick={tick} onClose={closeShop} />}
      {!empty && (
        <section className="g-share" aria-label="Share the list">
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn small grow" onClick={() => void share()}>Share the list</button>
            <button type="button" className="btn ghost small" aria-expanded={showOpts} aria-controls="g-opts" onClick={() => setShowOpts(!showOpts)}>Options</button>
          </div>
          {showOpts && (
            <fieldset className="g-opts rise" id="g-opts">
              <legend className="vh">When sharing</legend>
              <label className="check"><input type="checkbox" checked={opts.ticked} onChange={(e) => setOpts({ ...opts, ticked: e.target.checked })} />Include ticked items</label>
              <label className="check"><input type="checkbox" checked={opts.from} onChange={(e) => setOpts({ ...opts, from: e.target.checked })} />Say which recipe each is for</label>
              <label className="check"><input type="checkbox" checked={opts.aisles} onChange={(e) => setOpts({ ...opts, aisles: e.target.checked })} />Group by aisle</label>
            </fieldset>
          )}
          <button type="button" className="linkish start" onClick={() => void clear()}>{confirm ? 'Tap again to clear everything but your staples' : 'Start a new list'}</button>
        </section>
      )}
    </>
  );
}
