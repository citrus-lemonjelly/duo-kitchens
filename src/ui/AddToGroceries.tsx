// "Add to groceries" for any recipe with ingredients. The list scales by how many the recipe makes,
// so when the recipe doesn't say, this asks once (with a rule-of-thumb guess) and remembers it on the recipe.
import { useState } from 'react';
import { guessServes, parseServes } from '../game/grocery';
import type { RecipeCard } from '../game/types';
import { errText, useKit } from '../kit';
import { CartIcon } from './icons';
import { Stepper } from './RecipesNav';

export const COOKING_FOR = 2;

export function AddToGroceries({ title, cuisine, card, remember, className = 'btn ghost small' }: {
  title: string;
  cuisine: string;
  card: RecipeCard | null;
  /** Saves the answer to "how many does it make?" back onto the recipe. */
  remember?: (card: RecipeCard) => Promise<void>;
  className?: string;
}) {
  const { duo, snap, go, say } = useKit();
  const [asking, setAsking] = useState(false);
  const [makes, setMakes] = useState(2);
  const [busy, setBusy] = useState(false);
  if (!card?.ingredients.length) return null;
  const onList = snap.groceries.some((g) => g.kind === 'recipe' && g.text.toLowerCase() === title.trim().toLowerCase());

  if (onList && !asking) {
    return <button type="button" className={className} onClick={() => go('groceries')}><CartIcon />On the list</button>;
  }

  async function add(n: number | null, keep: boolean) {
    setBusy(true);
    try {
      await duo.addGrocery({ kind: 'recipe', text: title, cuisine, ingredients: card!.ingredients, makes: n, servings: COOKING_FOR });
      if (keep && n && remember) await remember({ ...card!, serves: String(n) }).catch(() => {});
      say(`${title} is on the grocery list, for ${COOKING_FOR}.`, 'chef');
      setAsking(false);
    } catch (e) {
      say(errText(e), 'dice');
    } finally {
      setBusy(false);
    }
  }

  function start() {
    const n = parseServes(card!.serves);
    if (n) return void add(n, false);
    setMakes(guessServes(card!.ingredients) ?? 2);
    setAsking(true);
  }

  if (!asking) {
    return <button type="button" className={className} disabled={busy} onClick={start}><CartIcon />Add to groceries</button>;
  }

  const guess = guessServes(card.ingredients);
  return (
    <div className="ask-serves rise" role="group" aria-label="How many it makes">
      <p className="lab">How many does {title} make?</p>
      <p className="small muted">
        The recipe doesn't say, and the list scales it for {COOKING_FOR}.
        {guess ? ` Going by the main ingredient, it looks like about ${guess}.` : ''}
      </p>
      <div className="row" style={{ gap: 12 }}>
        <Stepper value={makes} onChange={setMakes} label="Servings the recipe makes" busy={busy} />
        <span className="small muted grow">servings</span>
      </div>
      <p className="small muted">Rule of thumb: about ½ lb of meat or fish, or 3 oz of dry pasta or rice, a person.</p>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn small" disabled={busy} onClick={() => void add(makes, true)}>Add it</button>
        <button type="button" className="linkish" disabled={busy} onClick={() => void add(null, false)}>Not sure, use it as written</button>
        <span className="grow" />
        <button type="button" className="linkish" disabled={busy} onClick={() => setAsking(false)}>Cancel</button>
      </div>
    </div>
  );
}
