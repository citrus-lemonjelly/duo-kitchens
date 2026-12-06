// The picker chooses a cuisine (or rolls the wild card), then fills in and seals the envelope.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { addCustomCuisine, allCuisines, isOffMenu, LIMITS, other, rollPool, RuleError, sealRound, wildAvailable } from '../game/rules';
import type { SealFields } from '../game/types';
import { EMPTY_SEAL, errText, useKit } from '../kit';
import type { Role } from '../game/cats';
import { Cat, useCats } from '../ui/Cat';
import { DiceIcon, Paw, PlusIcon } from '../ui/icons';
import { Notation } from '../ui/Notation';
import { Postmark } from '../ui/Postmark';
import { RecipeImport } from './RecipeImport';
import { ingredientCount } from '../game/grocery';

function NotYourTurn({ cat, title, body }: { cat: Role; title: string; body: string }) {
  const { go } = useKit();
  return (
    <div className="card center">
      <Cat role={cat} size={84} />
      <h2>{title}</h2>
      <p className="muted">{body}</p>
      <button className="btn ghost" type="button" onClick={() => go('home')}>Back home</button>
    </div>
  );
}

export function PickScreen() {
  const { duo, game: g, me, name, draft, setDraft, go, say, reduced } = useKit();
  const { dice } = useCats();
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [rolling, setRolling] = useState(false);
  const [rollText, setRollText] = useState('');
  const addRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearInterval(timer.current), []);
  useEffect(() => { if (adding) addRef.current?.focus(); }, [adding]);

  if (g.round) return <NotYourTurn cat="guard" title="This weekend is set" body={`The envelope for ${g.round.cuisine} night is already sealed.`} />;
  if (g.nextPicker !== me) {
    return <NotYourTurn cat="dice" title={`${name(other(me))} picks this time`} body="You're cooking this weekend. Your envelope shows up on Home once it's sealed." />;
  }

  const wildOk = wildAvailable(g, new Date());

  function addCuisine(e: FormEvent) {
    e.preventDefault();
    setAdding(false);
    const { game: next, chosen } = addCustomCuisine(g, newName);
    setNewName('');
    if (!chosen) return;
    if (!isOffMenu(g, chosen)) setDraft({ cuisine: chosen, wild: false });
    if (next !== g) {
      duo.update((cur) => addCustomCuisine(cur, chosen).game).catch((e2) => say(errText(e2), 'dice'));
    }
  }

  function roll() {
    if (rolling || draft.wild || !wildOk) return;
    const pool = rollPool(g);
    const choice = pool[Math.floor(Math.random() * pool.length)];
    if (!choice) return;
    const land = () => {
      setRolling(false);
      setDraft({ cuisine: choice, wild: true });
      say(`The dice chose ${choice}. No take-backs.`, 'dice');
    };
    if (reduced) return land();
    setRolling(true);
    let n = 0;
    timer.current = window.setInterval(() => {
      setRollText(pool[Math.floor(Math.random() * pool.length)] ?? '');
      if (++n >= 16) {
        window.clearInterval(timer.current);
        land();
      }
    }, 85);
  }

  const rollerText = rolling ? rollText || 'Rolling...' : draft.wild ? draft.cuisine : wildOk ? 'Feeling lucky?' : 'Used this month';

  return (
    <>
      <div className="stack" style={{ gap: 4 }}>
        <span className="hand">Your turn to pick</span>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <h1>What's for dinner?</h1>
          <Notation>{name(other(me))} cooks it</Notation>
        </div>
      </div>
      <div className="chips">
        {allCuisines(g).map((c) => {
          const off = isOffMenu(g, c);
          const on = draft.cuisine === c;
          return (
            <button
              key={c} type="button" className={`chip${on ? ' on' : ''}${off ? ' off' : ''}`} aria-pressed={on}
              disabled={off || (draft.wild && !on) || rolling}
              onClick={() => setDraft({ cuisine: c, wild: false })}
            >
              <span className="nm">{c}</span>
              {off && <span className="sub">Last time</span>}
            </button>
          );
        })}
        {adding ? (
          <form className="addform" onSubmit={addCuisine}>
            <label className="vh" htmlFor="new-cuisine">Your own cuisine</label>
            <input
              ref={addRef} className="field" id="new-cuisine" maxLength={LIMITS.cuisine} autoComplete="off"
              placeholder="Filipino, Grandma's, Pub food..." value={newName} onChange={(e) => setNewName(e.target.value)}
            />
            <button className="btn" type="submit">Add</button>
          </form>
        ) : (
          <button type="button" className="chip add" disabled={draft.wild || rolling} onClick={() => setAdding(true)}>
            <PlusIcon />Add your own cuisine
          </button>
        )}
      </div>
      <div className="soft" style={{ gap: 10 }}>
        <div className="row">
          <Cat role="dice" size={52} />
          <div className="grow stack tight">
            <h3>Wild card weekend</h3>
            <span className="small muted">{dice.name} rolls the dice. One roll a month, no take-backs.</span>
          </div>
          <button type="button" className={`dice${rolling ? ' shake' : ''}`} aria-label="Roll the wild card" disabled={!wildOk || draft.wild || rolling} onClick={roll}>
            <DiceIcon />
          </button>
        </div>
        <div className="roller" aria-live="polite">{rollerText}</div>
      </div>
      <button className="btn" type="button" disabled={!draft.cuisine || rolling} onClick={() => go('seal')}>
        {draft.cuisine ? `Next: choose the ${draft.cuisine} recipe` : 'Pick a cuisine first'}
      </button>
    </>
  );
}

export function SealScreen() {
  const { duo, game: g, me, name, draft, setDraft, seal, setSeal, go, stampOverlay, hideOverlay, reduced } = useKit();
  const { chef, dice, guard } = useCats();
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const recipeRef = useRef<HTMLInputElement>(null);

  // While sealing, the saved round arrives before we leave this screen; keep the form under the overlay.
  if (!busy && (g.round || g.nextPicker !== me || !draft.cuisine)) {
    return (
      <div className="card center">
        <Cat role="dice" size={84} />
        <h2>Pick a cuisine first</h2>
        <button className="btn ghost" type="button" onClick={() => go('pick')}>Back to picking</button>
      </div>
    );
  }

  const field = (id: Exclude<keyof SealFields, 'card' | 'shareList'>, label: string, placeholder: string, area = false) => {
    const common = {
      className: 'field', id: `seal-${id}`, placeholder, value: seal[id],
      maxLength: id === 'link' ? LIMITS.link : LIMITS.recipe,
      onChange: (e: { target: { value: string } }) => setSeal({ ...seal, [id]: e.target.value }),
    };
    return (
      <div className="stack" style={{ gap: 6 }}>
        <label className="lab" htmlFor={`seal-${id}`}>{label}</label>
        {area ? <textarea {...common} /> : <input {...common} ref={id === 'recipe' ? recipeRef : undefined} autoComplete="off" />}
      </div>
    );
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setErr('');
    const now = new Date();
    const id = crypto.randomUUID();
    try {
      sealRound(g, me, draft, seal, now, id); // check before the animation
    } catch (e2) {
      setErr(errText(e2));
      if (e2 instanceof RuleError && /recipe/.test(e2.message)) recipeRef.current?.focus();
      return;
    }
    setBusy(true);
    stampOverlay('Sealed!', 1300);
    try {
      await duo.update((cur) => sealRound(cur, me, draft, seal, now, id));
      void duo.ping('sealed');
      window.setTimeout(() => {
        setDraft({ cuisine: null, wild: false });
        setSeal(EMPTY_SEAL);
        go('home');
      }, reduced ? 0 : 900);
    } catch (e2) {
      hideOverlay();
      setErr(errText(e2));
      setBusy(false);
    }
  }

  const recipeOk = seal.recipe.trim().length > 0;

  return (
    <>
      <div className="stack tight">
        <span className="hand">Your pick for {name(other(me))}</span>
        <h1>Fill the envelope</h1>
      </div>
      <div className="pick-row">
        <Postmark cuisine={draft.cuisine ?? ""} size={72}>
          <Cat role="dice" size={40} />
        </Postmark>
        <div className="grow stack tight">
          <strong style={{ fontFamily: 'var(--display)', fontSize: 19 }}>{draft.cuisine} night</strong>
          <span className="hand" style={{ fontSize: 19 }}>{draft.wild ? `rolled by ${dice.name}, no take-backs` : `${dice.name} approves the choice`}</span>
        </div>
        {!draft.wild && <button type="button" className="linkish" onClick={() => go('pick')}>Change</button>}
      </div>
      <form className="stack loose" onSubmit={submit} noValidate>
        <section className="ruled" aria-label="Recipe">
          <RecipeImport />
          {field('recipe', 'Recipe', 'What are they making?')}
          {field('link', 'Link or notes', 'Paste a link, or write the steps', true)}
          {!!seal.card?.ingredients.length && (
            <label className="switch-row">
              <span className="grow stack tight">
                <strong>Share the shopping list</strong>
                <span className="small muted">From Friday, {name(other(me))} sees the {ingredientCount(seal.card.ingredients)} ingredients (not the recipe) so they can shop ahead.</span>
              </span>
              <input type="checkbox" role="switch" className="switch" checked={seal.shareList} onChange={(e) => setSeal({ ...seal, shareList: e.target.checked })} />
            </label>
          )}
          {recipeOk && (
            <div className="approve rise">
              <span className="hand">Chef {chef.name} approves</span>
              <Cat role="chef" size={40} hat />
            </div>
          )}
        </section>
        <details className="scene">
          <summary>Set the scene (optional)</summary>
          <div>
            {field('playlist', 'Playlist', "What's playing?")}
            {field('drinks', 'Drinks', 'What are we sipping?')}
            {field('table', 'Table', 'How should it look?')}
          </div>
        </details>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="seal-foot">
          <button className="wax-btn" type="submit" disabled={busy} aria-label="Seal the envelope"><Paw size={46} color="#F7D9E0" /></button>
          <strong>Press to seal</strong>
          <span className="small muted">{name(other(me))} gets a ping. {guard.name} guards the lifeline.</span>
        </div>
      </form>
    </>
  );
}
