// Planning a weeknight dinner on the calendar. Either of you can plan any weeknight: pick a dish
// from the recipe book (its recipe comes along) or just type one, and say who's cooking.
// Weekends stay envelope nights, and a Friday can be saved for the envelope too.
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ALL_RECIPES, buildBook, filterBook, type BookItem } from '../game/book';
import { ENVELOPE_PLAN } from '../game/rules';
import type { Plan, PlanCook } from '../game/types';
import { errText, useKit } from '../kit';
import { AddToGroceries } from '../ui/AddToGroceries';
import { StepByStep } from '../ui/StepByStep';
import { useStepFix } from '../ui/useStepFix';

export function cookLine(cook: PlanCook, name: (s: 'a' | 'b') => string, me: 'a' | 'b'): string {
  if (cook === 'both') return 'Cooking together';
  return cook === me ? 'You’re cooking' : `${name(cook)} is cooking`;
}

export function PlanForm({ day, label, plan, onDone }: { day: string; label: string; plan?: Plan; onDone: () => void }) {
  const { duo, snap, me, them, name, say } = useKit();
  const [text, setText] = useState(plan?.recipe ?? '');
  const [pick, setPick] = useState<Pick<BookItem, 'recipe' | 'cuisine' | 'link' | 'card'> | null>(
    plan ? { recipe: plan.recipe, cuisine: plan.cuisine, link: plan.link, card: plan.card } : null,
  );
  const [cook, setCook] = useState<PlanCook>(plan?.cook ?? me);
  const [note, setNote] = useState(plan?.note ?? '');
  const [busy, setBusy] = useState(false);
  const book = useMemo(() => buildBook(snap.entries, snap.saved), [snap.entries, snap.saved]);
  const matches = useMemo(() => {
    const t = text.trim();
    if (pick && pick.recipe === t) return [];
    return filterBook(book, { ...ALL_RECIPES, text: t, sort: t ? 'best' : 'newest' }).slice(0, 5);
  }, [book, text, pick]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const chosen = pick && pick.recipe === text.trim() ? pick : null;
      await duo.planDinner({
        day, recipe: text, cook, note,
        cuisine: chosen?.cuisine ?? '', link: chosen?.link ?? '', card: chosen?.card ?? null,
      });
      say(`${text.trim()} is on the calendar for ${label}.`, 'chef');
      onDone();
    } catch (err) {
      say(errText(err), 'dice');
      setBusy(false);
    }
  }

  const COOKS: Array<[PlanCook, string]> = [[me, name(me)], [them, name(them)], ['both', 'Together']];

  return (
    <form className="plan-form stack rise" onSubmit={(e) => void save(e)}>
      <label className="stack tight">
        <span className="lab">What’s for dinner?</span>
        <input
          className="field" maxLength={120} autoComplete="off" enterKeyHint="done" placeholder="Search the book, or type a dish"
          value={text} onChange={(e) => setText(e.target.value)}
        />
      </label>
      {matches.length > 0 && (
        <div className="plan-matches" role="group" aria-label="From the recipe book">
          {matches.map((m) => (
            <button key={m.key} type="button" className="plan-match" onClick={() => { setPick(m); setText(m.recipe); }}>
              <span className="grow">{m.recipe}</span>
              <span className="small muted">{m.cuisine}{m.card ? '' : ' · name only'}</span>
            </button>
          ))}
        </div>
      )}
      {pick && pick.recipe === text.trim() && (
        <p className="small muted">{pick.card ? 'The recipe comes along, so it’s ready to cook step by step and shop for.' : 'From the book, without a recipe kept.'}</p>
      )}
      <div className="stack tight">
        <span className="lab" id={`cook-${day}`}>Who’s cooking?</span>
        <div className="seg" role="group" aria-labelledby={`cook-${day}`}>
          {COOKS.map(([id, l]) => <button key={id} type="button" aria-pressed={cook === id} onClick={() => setCook(id)}>{l}</button>)}
        </div>
      </div>
      <label className="stack tight">
        <span className="lab">Note <span className="small muted" style={{ fontWeight: 400 }}>(optional)</span></span>
        <input className="field" maxLength={200} autoComplete="off" placeholder="Leftovers from Sunday, eat by 7..." value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className="row" style={{ gap: 8 }}>
        <button type="submit" className="btn small" disabled={busy || !text.trim()}>{plan ? 'Save the plan' : 'Plan it'}</button>
        <button type="button" className="linkish" disabled={busy} onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

/** Saves a Friday for the envelope, so neither of you plans a dinner over it. */
export function useSaveForEnvelope() {
  const { duo, say } = useKit();
  return async (day: string) => {
    try {
      await duo.planDinner({ day, recipe: ENVELOPE_PLAN, cuisine: '', link: '', card: null, cook: 'both', note: '' });
      say('Friday is saved for the envelope.', 'guard');
    } catch (e) {
      say(errText(e), 'dice');
    }
  };
}

/** A Friday saved for the envelope: free it up, or plan a dinner instead. */
export function EnvelopeFriday({ p, label, upcoming }: { p: Plan; label: string; upcoming: boolean }) {
  const { duo, me, name, say } = useKit();
  const [planning, setPlanning] = useState(false);
  if (planning) return <PlanForm day={p.day} label={label} onDone={() => setPlanning(false)} />;
  async function free() {
    try {
      await duo.removePlan(p.id);
      say('Friday is free to plan.', 'dice');
    } catch (e) {
      say(errText(e), 'dice');
    }
  }
  return (
    <article className="cal-dinner env-friday">
      <div className="stack tight">
        <span className="eyebrow">Envelope night</span>
        <span className="small muted">Saved for the envelope by {p.addedBy === me ? 'you' : name(p.addedBy)}.</span>
      </div>
      {upcoming && (
        <div className="cal-actions">
          <button type="button" className="btn ghost small" onClick={() => setPlanning(true)}>Plan a dinner instead</button>
          <button type="button" className="linkish" onClick={() => void free()}>Free it up</button>
        </div>
      )}
    </article>
  );
}

/** A planned dinner on the calendar or Home: what it is, who's cooking, and what you can do with it. */
export function PlannedDinner({ p, label, editable = true }: { p: Plan; label: string; editable?: boolean }) {
  const { duo, me, name, say } = useKit();
  const [editing, setEditing] = useState(false);
  const [steps, setSteps] = useState(false);
  const fixed = useStepFix(p.recipe, p.card);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (!confirm) return;
    const t = window.setTimeout(() => setConfirm(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirm]);

  async function remove() {
    if (!confirm) return setConfirm(true);
    try {
      await duo.removePlan(p.id);
      say(`${p.recipe} is off the calendar.`, 'dice');
    } catch (e) {
      say(errText(e), 'dice');
    }
  }

  if (editing) return <PlanForm day={p.day} label={label} plan={p} onDone={() => setEditing(false)} />;

  return (
    <article className="cal-dinner planned">
      <div className="stack tight">
        <span className="eyebrow">Planned{p.cuisine ? ` · ${p.cuisine}` : ''}</span>
        <h3 className="t">{p.recipe}</h3>
        <span className="small muted">{cookLine(p.cook, name, me)} · planned by {p.addedBy === me ? 'you' : name(p.addedBy)}</span>
      </div>
      {p.note && <p className="hand">"{p.note}"</p>}
      <div className="cal-actions">
        {p.card && p.card.steps.length > 0 && <button type="button" className="btn small" onClick={() => setSteps(true)}>Step by step</button>}
        <AddToGroceries title={p.recipe} cuisine={p.cuisine} card={p.card} />
        {editable && <button type="button" className="linkish" onClick={() => setEditing(true)}>Change</button>}
        <button type="button" className="linkish" onClick={() => void remove()}>{confirm ? 'Tap again to remove' : 'Remove'}</button>
      </div>
      {steps && fixed.card && <StepByStep id={`plan-${p.id}`} title={p.recipe} link={p.link} card={fixed.card} onFix={fixed.onFix} onClose={() => setSteps(false)} />}
    </article>
  );
}
