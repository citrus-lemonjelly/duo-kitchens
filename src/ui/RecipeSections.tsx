// A recipe laid out to read: how long and how many on one line, then Ingredients, Steps and Notes, all open.
// "Edit recipe" makes the whole thing editable at once; the screen around it holds Save and Cancel.
import { useState, type ReactNode } from 'react';
import { LIMITS } from '../game/rules';
import { moveLine, patchCard, type CardPatch } from '../game/tidy';
import type { RecipeCard } from '../game/types';
import { errText } from '../kit';
import { LineEditor } from './LineEditor';
import { StepList } from './RecipeBits';
import { SwapTip } from './SwapTip';
import { ScaleRow, useScale } from './Scale';
import { ingredientCount, isGroupLine } from '../game/grocery';

const EMPTY: RecipeCard = { ingredients: [], steps: [], minutes: null, serves: '', site: '' };

const draftOf = (c: RecipeCard): Required<CardPatch> => ({
  ingredients: c.ingredients, steps: c.steps, notes: c.notes ?? [], minutes: c.minutes ? String(c.minutes) : '', serves: c.serves,
});

/** Whether the recipe is being edited, its draft, and saving it. */
export function useSections(card: RecipeCard | null, save: (card: RecipeCard) => Promise<void>) {
  const [edit, setEdit] = useState<{ draft: Required<CardPatch>; was: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const dirty = !!edit && JSON.stringify(edit.draft) !== edit.was;

  /** Saves the draft. False if it couldn't. */
  async function commit(): Promise<boolean> {
    if (!edit || !dirty) {
      setEdit(null);
      setErr('');
      return true;
    }
    const next = patchCard(card, edit.draft);
    if (!next) {
      setErr('A recipe needs at least one ingredient or step.');
      return false;
    }
    setBusy(true);
    setErr('');
    try {
      await save(next);
      setEdit(null);
      return true;
    } catch (e) {
      setErr(errText(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  function start() {
    const draft = draftOf(card ?? EMPTY);
    setEdit({ draft, was: JSON.stringify(draft) });
  }
  return {
    edit, busy, err, dirty, commit, start,
    cancel: () => { setEdit(null); setErr(''); },
    change: (patch: CardPatch) => setEdit((e) => e && { ...e, draft: { ...e.draft, ...patch } }),
  };
}

/** While editing, a line can go to the other list; both are saved together. */
function moveFor(s: 'ingredients' | 'steps', ed: Required<CardPatch>, change: (p: CardPatch) => void) {
  const to = s === 'ingredients' ? 'steps' : 'ingredients';
  return {
    to,
    full: ed[to].length >= LIMITS.cardItems,
    go: (line: string, rest: string[]) => change(moveLine({ ingredients: ed.ingredients, steps: ed.steps }, s, line, rest)),
  } as const;
}

/** "45 min · makes 4 · from example.com", or nothing if none of it is known. */
export function factsLine(c: RecipeCard | null): string {
  if (!c) return '';
  return [c.minutes ? `${c.minutes} min` : '', c.serves ? `makes ${c.serves}` : '', c.site ? `from ${c.site}` : ''].filter(Boolean).join(' · ');
}

function Part({ title, n, editing, children }: { title: string; n?: string; editing?: boolean; children: ReactNode }) {
  return (
    <section className={`fold open recipe-part${editing ? ' editing' : ''}`} aria-label={title}>
      <h2 className="part-head"><span className="grow">{title}</span>{n && <span className="small muted">{n}</span>}</h2>
      <div className="fold-body">{children}</div>
    </section>
  );
}

export function RecipeSections({ id, title, card, st, notes, noteCount }: {
  id: string;
  title: string;
  card: RecipeCard | null;
  st: ReturnType<typeof useSections>;
  /** Reviews and why you saved it: shown with your own notes. */
  notes?: ReactNode;
  noteCount: number;
}) {
  const c = card ?? EMPTY;
  const sc = useScale(id, title, c);
  const own = c.notes ?? [];
  const count = own.length + noteCount;
  const ed = st.edit?.draft;

  if (ed) {
    return (
      <div className="stack" style={{ gap: 10 }}>
        <Part title="Time and servings" editing>
          <div className="fold-two">
            <label className="stack tight">
              <span className="lab">Minutes</span>
              <input className="field" inputMode="numeric" maxLength={5} autoComplete="off" placeholder="30" value={ed.minutes} onChange={(e) => st.change({ minutes: e.target.value.replace(/\D/g, '') })} />
            </label>
            <label className="stack tight">
              <span className="lab">Makes</span>
              <input className="field" maxLength={LIMITS.serves} autoComplete="off" placeholder="4" value={ed.serves} onChange={(e) => st.change({ serves: e.target.value })} />
            </label>
          </div>
        </Part>
        <Part title="Ingredients" editing>
          <LineEditor kind="ingredients" lines={ed.ingredients} onChange={(l) => st.change({ ingredients: l })} moveTo={moveFor('ingredients', ed, st.change)} />
        </Part>
        <Part title="Steps" editing>
          <LineEditor kind="steps" lines={ed.steps} onChange={(l) => st.change({ steps: l })} moveTo={moveFor('steps', ed, st.change)} />
        </Part>
        <Part title="Your notes" editing>
          <LineEditor kind="notes" lines={ed.notes} onChange={(l) => st.change({ notes: l })} />
        </Part>
        {st.err && <p className="small err" role="alert">{st.err}</p>}
      </div>
    );
  }

  const empty = <p className="muted">None yet. Tap Edit at the top to add them.</p>;
  return (
    <div className="stack" style={{ gap: 10 }}>
      {c.ingredients.length > 0 && <ScaleRow sc={sc} />}
      <Part title="Ingredients" n={c.ingredients.length ? `${ingredientCount(c.ingredients)}` : undefined}>
        {c.ingredients.length
          ? <ul className="fold-list">{sc.ingredients.map((x, i) => <li key={i} className={isGroupLine(x) ? 'group' : undefined}>{x}{!isGroupLine(x) && <SwapTip line={x} />}</li>)}</ul>
          : empty}
      </Part>
      <Part title="Steps" n={c.steps.length ? `${c.steps.length}` : undefined}>
        {c.steps.length ? <StepList steps={sc.steps} timers /> : empty}
      </Part>
      {count > 0 && (
        <Part title="Notes" n={`${count}`}>
          {own.length > 0 && <ul className="fold-list">{own.map((x, i) => <li key={i}>{x}</li>)}</ul>}
          {notes}
        </Part>
      )}
    </div>
  );
}
