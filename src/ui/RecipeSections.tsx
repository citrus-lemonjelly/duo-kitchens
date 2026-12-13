// A recipe as four small sections: Ingredients, Steps, Time and Notes. One opens at a time, and each
// has a pencil that edits only that part. The screen around them holds Save and Cancel.
import { useState, type ReactNode } from 'react';
import { LIMITS } from '../game/rules';
import { moveLine, patchCard, type CardPatch } from '../game/tidy';
import type { RecipeCard } from '../game/types';
import { errText } from '../kit';
import { LineEditor } from './LineEditor';
import { NextIcon, PenIcon } from './icons';
import { StepList } from './RecipeBits';
import { SwapTip } from './SwapTip';
import { ScaleRow, useScale } from './Scale';
import { ingredientCount, isGroupLine } from '../game/grocery';

export type Section = 'ingredients' | 'steps' | 'time' | 'notes';
const NAMES: Record<Section, string> = { ingredients: 'Ingredients', steps: 'Steps', time: 'Time', notes: 'Notes' };
const EMPTY: RecipeCard = { ingredients: [], steps: [], minutes: null, serves: '', site: '' };

const draftOf = (s: Section, c: RecipeCard): CardPatch =>
  s === 'time' ? { minutes: c.minutes ? String(c.minutes) : '', serves: c.serves } : { [s]: s === 'notes' ? c.notes ?? [] : c[s] };

/** What's open, what's being edited, and saving it. */
export function useSections(card: RecipeCard | null, save: (card: RecipeCard) => Promise<void>) {
  const [open, setOpen] = useState<Section | null>('ingredients');
  const [edit, setEdit] = useState<{ s: Section; draft: CardPatch; was: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const dirty = !!edit && JSON.stringify(edit.draft) !== edit.was;

  /** Saves the section being edited. False if it couldn't. */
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
  async function start(s: Section) {
    if (busy || !(await commit())) return;
    const draft = draftOf(s, card ?? EMPTY);
    setOpen(s);
    setEdit({ s, draft, was: JSON.stringify(draft) });
  }
  return {
    open, edit, busy, err, dirty, commit, start,
    cancel: () => { setEdit(null); setErr(''); },
    change: (patch: CardPatch) => setEdit((e) => e && { ...e, draft: { ...e.draft, ...patch } }),
    toggle: async (s: Section) => { if (!busy && (await commit())) setOpen((o) => (o === s ? null : s)); },
  };
}

/** In a section being edited, a line can go to the other list; both are saved together. */
function moveFor(s: 'ingredients' | 'steps', c: RecipeCard, ed: CardPatch, change: (p: CardPatch) => void) {
  const to = s === 'ingredients' ? 'steps' : 'ingredients';
  const other = ed[to] ?? c[to];
  return {
    to,
    full: other.length >= LIMITS.cardItems,
    go: (line: string, rest: string[]) => change(moveLine({ ingredients: c.ingredients, steps: c.steps, [to]: other }, s, line, rest)),
  } as const;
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
  const sum: Record<Section, string> = {
    ingredients: c.ingredients.length ? `${ingredientCount(c.ingredients)}` : 'none yet',
    steps: c.steps.length ? `${c.steps.length}` : 'none yet',
    time: [c.minutes ? `${c.minutes} min` : '', c.serves ? `makes ${c.serves}` : ''].filter(Boolean).join(' · ') || 'not set',
    notes: count ? `${count}` : 'none yet',
  };
  const view: Record<Section, () => ReactNode> = {
    ingredients: () => (c.ingredients.length ? <ul className="fold-list">{sc.ingredients.map((x, i) => <li key={i} className={isGroupLine(x) ? 'group' : undefined}>{x}{!isGroupLine(x) && <SwapTip line={x} />}</li>)}</ul> : <p className="muted">Tap the pencil to add them.</p>),
    steps: () => (c.steps.length ? <StepList steps={sc.steps} timers /> : <p className="muted">Tap the pencil to add them.</p>),
    time: () => (
      <ul className="fold-list">
        <li>{c.minutes ? `Takes ${c.minutes} minutes` : 'No time set'}</li>
        <li>{c.serves ? `Makes ${c.serves} as written` : 'No servings set'}</li>
        {c.site && <li>From {c.site}</li>}
      </ul>
    ),
    notes: () => (
      <>
        {own.length > 0 && <ul className="fold-list">{own.map((x, i) => <li key={i}>{x}</li>)}</ul>}
        {notes}
        {!count && <p className="muted">{card ? 'Tap the pencil to add one.' : 'Add the ingredients or steps first.'}</p>}
      </>
    ),
  };
  return (
    <div className="stack" style={{ gap: 10 }}>
      {c.ingredients.length > 0 && !st.edit && <ScaleRow sc={sc} />}
      {(Object.keys(NAMES) as Section[]).map((s) => {
        const on = st.open === s;
        const ed = st.edit?.s === s ? st.edit.draft : null;
        return (
          <section key={s} className={`fold${on ? ' open' : ''}${ed ? ' editing' : ''}`} aria-label={NAMES[s]}>
            <div className="fold-head">
              <button type="button" className="fold-open" aria-expanded={on} onClick={() => void st.toggle(s)}>
                <NextIcon /><span className="t grow">{NAMES[s]}</span><span className="small muted">{sum[s]}</span>
              </button>
              {!ed && (s !== 'notes' || card) && <button type="button" className="fold-pen" aria-label={`Edit ${NAMES[s].toLowerCase()}`} onClick={() => void st.start(s)}><PenIcon /></button>}
            </div>
            {on && (
              <div className="fold-body">
                {!ed ? view[s]() : s === 'time' ? (
                  <div className="fold-two">
                    <label className="stack tight">
                      <span className="lab">Minutes</span>
                      <input className="field" inputMode="numeric" maxLength={5} autoComplete="off" placeholder="30" value={ed.minutes ?? ''} onChange={(e) => st.change({ minutes: e.target.value.replace(/\D/g, '') })} />
                    </label>
                    <label className="stack tight">
                      <span className="lab">Makes</span>
                      <input className="field" maxLength={LIMITS.serves} autoComplete="off" placeholder="4" value={ed.serves ?? ''} onChange={(e) => st.change({ serves: e.target.value })} />
                    </label>
                  </div>
                ) : (
                  <LineEditor
                    kind={s} lines={ed[s] ?? []} onChange={(l) => st.change({ [s]: l })}
                    moveTo={s === 'notes' ? undefined : moveFor(s, c, ed, st.change)}
                  />
                )}
              </div>
            )}
          </section>
        );
      })}
      {st.err && <p className="small err" role="alert">{st.err}</p>}
    </div>
  );
}
