// "Plan the week": one guided sweep, full screen. First the weeknights (tap an idea from the book
// or search for anything), then what those dinners and this week's menus need from the shop,
// then done. Weekends stay envelope nights.
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildBook } from '../game/book';
import { parseDay } from '../game/rules';
import type { PlanCook } from '../game/types';
import { openNights, weekIdeas, weekNights, weekShopping } from '../game/week';
import { errText, useKit } from '../kit';
import { cookLine, PlanForm, useSaveForEnvelope } from '../screens/PlanDinner';
import { Cat } from './Cat';
import { CartIcon, CloseIcon } from './icons';
import { PawConfetti } from './PawConfetti';

type Step = 'nights' | 'shop' | 'done';
const STEPS: Array<{ id: Step; label: string }> = [
  { id: 'nights', label: 'The nights' },
  { id: 'shop', label: 'Groceries' },
  { id: 'done', label: 'All set' },
];

const nightName = (day: string) => parseDay(day)!.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

export function PlanWeek({ onClose }: { onClose: () => void }) {
  const { duo, snap, me, name, say, go, reduced } = useKit();
  const [step, setStep] = useState<Step>('nights');
  const [now] = useState(() => new Date());
  const nights = useMemo(() => weekNights(now, snap.plans), [now, snap.plans]);
  const book = useMemo(() => buildBook(snap.entries, snap.saved, snap.tags), [snap.entries, snap.saved, snap.tags]);
  const ideas = useMemo(() => weekIdeas(book, nights.flatMap((n) => (n.plan ? [n.plan.recipe] : [])), now), [book, nights, now]);
  const picks = useMemo(() => weekShopping(nights, snap.menus, book, snap.groceries, now), [nights, snap.menus, book, snap.groceries, now]);
  const [open, setOpen] = useState<string | null>(() => openNights(weekNights(new Date(), snap.plans))[0]?.day ?? null);
  const [searching, setSearching] = useState(false);
  const [cook, setCook] = useState<PlanCook>(me);
  const [skip, setSkip] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(0);
  const saveForEnvelope = useSaveForEnvelope();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    document.body.classList.add('no-scroll');
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('no-scroll');
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  /** Plans an idea on the open night, then moves on to the next open one. */
  async function planIdea(day: string, i: (typeof ideas)[number]) {
    setBusy(true);
    try {
      await duo.planDinner({ day, recipe: i.recipe, cuisine: i.cuisine, link: i.link, card: i.card, cook, note: '' });
      const next = nights.find((n) => !n.plan && n.day !== day);
      setOpen(next?.day ?? null);
      setSearching(false);
    } catch (e) {
      say(errText(e), 'dice');
    }
    setBusy(false);
  }

  async function shop() {
    const list = picks.filter((p) => !skip.includes(p.title));
    setBusy(true);
    let n = 0;
    try {
      for (const p of list) {
        await duo.addGrocery({ kind: 'recipe', text: p.title, cuisine: p.cuisine, ingredients: p.ingredients, makes: p.makes, servings: p.servings });
        n++;
      }
      setAdded(n);
      setStep('done');
    } catch (e) {
      say(errText(e), 'dice');
      setAdded(n);
    }
    setBusy(false);
  }

  const planned = nights.filter((n) => n.plan && !n.envelope).length;
  const COOKS: Array<[PlanCook, string]> = [[me, 'Me'], [me === 'a' ? 'b' : 'a', name(me === 'a' ? 'b' : 'a')], ['both', 'Together']];
  const at = STEPS.findIndex((s) => s.id === step);

  return (
    <div className="step-view week-view" role="dialog" aria-modal="true" aria-label="Plan the week">
      <div className="step-top">
        <span className="hand">Plan the week</span>
        <button ref={closeRef} type="button" className="icon-btn" aria-label="Close planning" onClick={onClose}><CloseIcon /></button>
      </div>
      <ol className="week-steps" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s.id} className={i < at ? 'past' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
            <span className="dot" aria-hidden="true">{i + 1}</span>{s.label}
          </li>
        ))}
      </ol>

      {step === 'nights' && (
        <>
          <p className="muted">The weeknights coming up. Tap a night, then an idea from the book, or search for anything. Weekends are for the envelope.</p>
          <div className="stack tight">
            <span className="lab" id="week-cook">Who's cooking the nights you plan?</span>
            <div className="seg" role="group" aria-labelledby="week-cook">
              {COOKS.map(([id, l]) => <button key={id} type="button" aria-pressed={cook === id} onClick={() => setCook(id)}>{l}</button>)}
            </div>
          </div>
          <ul className="week-nights">
            {nights.map((n) => {
              const isOpen = open === n.day && !n.plan;
              return (
                <li key={n.day} className={`week-night${n.plan ? ' set' : ''}${isOpen ? ' open' : ''}`}>
                  <button type="button" className="week-night-head" disabled={!!n.plan} aria-expanded={n.plan ? undefined : isOpen} onClick={() => { setOpen(isOpen ? null : n.day); setSearching(false); }}>
                    <span className="stack tight grow">
                      <span className="eyebrow">{nightName(n.day)}</span>
                      {n.envelope ? <span className="t">Saved for the envelope</span>
                        : n.plan ? <span className="t">{n.plan.recipe}</span>
                        : <span className="muted">Nothing planned yet</span>}
                      {n.plan && !n.envelope && <span className="small muted">{cookLine(n.plan.cook, name, me)}</span>}
                    </span>
                    {n.plan ? <span className="week-tick" aria-label="Planned">✓</span> : <span className="week-plus" aria-hidden="true">+</span>}
                  </button>
                  {isOpen && (
                    <div className="week-pick rise">
                      {!searching ? (
                        <>
                          {ideas.length > 0 && (
                            <div className="week-ideas" role="group" aria-label="Ideas from the book">
                              {ideas.map((i) => (
                                <button key={i.key} type="button" className="week-idea" disabled={busy} onClick={() => void planIdea(n.day, i)}>
                                  <span className="t">{i.recipe}</span>
                                  <span className="small muted">{i.times === 0 ? 'Want to try' : i.cuisine}{i.card?.ingredients.length ? '' : ' · no recipe'}</span>
                                </button>
                              ))}
                            </div>
                          )}
                          <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
                            <button type="button" className="btn ghost small" onClick={() => setSearching(true)}>Something else</button>
                            {parseDay(n.day)!.getDay() === 5 && (
                              <button type="button" className="linkish" onClick={() => void saveForEnvelope(n.day)}>Save it for the envelope</button>
                            )}
                          </div>
                        </>
                      ) : (
                        <PlanForm day={n.day} label={nightName(n.day)} onDone={() => setSearching(false)} />
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <button type="button" className="btn" onClick={() => setStep('shop')}>
            {planned ? `Next: groceries for ${planned === 1 ? 'that dinner' : `${planned} dinners`}` : 'Next: groceries'}
          </button>
        </>
      )}

      {step === 'shop' && (
        <>
          {picks.length === 0 ? (
            <div className="card center">
              <Cat role="guard" size={72} />
              <h2>Nothing new to buy</h2>
              <p className="muted">
                {planned ? 'Everything planned with a recipe kept is already on the grocery list.' : 'Plan a dinner with a recipe kept and its ingredients can go straight on the list.'}
              </p>
            </div>
          ) : (
            <>
              <p className="muted">These need things from the shop. Untick anything you've already got covered.</p>
              <ul className="week-shop">
                {picks.map((p) => {
                  const on = !skip.includes(p.title);
                  return (
                    <li key={p.title}>
                      <button type="button" className="shop-line" role="checkbox" aria-checked={on} onClick={() => setSkip(on ? [...skip, p.title] : skip.filter((x) => x !== p.title))}>
                        <span className={`shop-box${on ? ' on' : ''}`} aria-hidden="true" />
                        <span className="stack tight grow">
                          <span className="shop-text">{p.title}</span>
                          <span className="small muted">{p.from} · {p.ingredients.length} {p.ingredients.length === 1 ? 'thing' : 'things'} · for {p.servings}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          <div className="week-actions">
            <button type="button" className="btn ghost" onClick={() => setStep('nights')}>Back</button>
            {picks.length - skip.length > 0 ? (
              <button type="button" className="btn" disabled={busy} onClick={() => void shop()}>
                <CartIcon />Add {picks.length - skip.length === 1 ? 'it' : picks.length - skip.length === 2 ? 'both' : `all ${picks.length - skip.length}`} to the list
              </button>
            ) : (
              <button type="button" className="btn" onClick={() => { setAdded(0); setStep('done'); }}>Next</button>
            )}
          </div>
        </>
      )}

      {step === 'done' && !reduced && <PawConfetti count={18} />}
      {step === 'done' && (
        <div className="card center week-done rise">
          <Cat role="chef" size={92} hat className="shop-cheer" />
          <h2>The week is planned</h2>
          <p className="muted">
            {planned === 0 ? 'No weeknight dinners yet. There is always the envelope.' : `${planned} ${planned === 1 ? 'dinner' : 'dinners'} on the calendar`}
            {added > 0 ? `, and ${added} ${added === 1 ? 'dish' : 'dishes'} on the grocery list.` : planned ? '.' : ''}
          </p>
          <div className="row" style={{ gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            {added > 0 && <button type="button" className="btn ghost" onClick={() => { onClose(); go('groceries'); }}><CartIcon />See the list</button>}
            <button type="button" className="btn" onClick={onClose}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}
