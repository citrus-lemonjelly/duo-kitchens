// The dinner calendar: each month with a plate photo on every night you cooked for each other (or a
// postmark ring when there's no photo). Tap a day to see the dinner, cook it again or shop for it, or
// plan a weeknight dinner ahead. Weekends stay envelope nights. The month's tally sits underneath.
import { useMemo, useState } from 'react';
import { byDay, dayKey, monthGrid, monthSummary } from '../game/calendar';
import { isEnvelopeNight, isEnvelopePlan, isFriday, parseDay } from '../game/rules';
import type { Entry, Plan } from '../game/types';
import { useKit } from '../kit';
import { AddToGroceries } from '../ui/AddToGroceries';
import { CalendarCat } from '../ui/Art';
import { Cat } from '../ui/Cat';
import { BackIcon, NextIcon } from '../ui/icons';
import { PlanWeek } from '../ui/PlanWeek';
import { RecipesNav } from '../ui/RecipesNav';
import { StepByStep } from '../ui/StepByStep';
import { usePhoto } from '../ui/usePhoto';
import { Paws, useCookAgain } from './Passport';
import { cookLine, EnvelopeFriday, PlanForm, PlannedDinner, useSaveForEnvelope } from './PlanDinner';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const monthName = (y: number, m: number) => new Date(y, m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
const dayName = (key: string) => {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
};

/** How many months ahead the calendar goes, for planning. */
const MONTHS_AHEAD = 3;

function DayCell({ k, day, inMonth, dinners, plan, today, future, picked, onPick }: {
  k: string;
  day: number;
  inMonth: boolean;
  dinners: Entry[] | undefined;
  plan: Plan | undefined;
  today: boolean;
  future: boolean;
  picked: boolean;
  onPick: () => void;
}) {
  const { duo } = useKit();
  const first = dinners?.[0];
  const withPhoto = dinners?.find((e) => e.photoPath);
  const src = usePhoto(duo, withPhoto?.photoPath ?? null);
  if (!inMonth) return <span className="cal-day out" aria-hidden="true">{day}</span>;
  const env = !!plan && isEnvelopePlan(plan);
  const label = `${dayName(k)}${first ? `: ${dinners!.map((e) => e.recipe).join(' and ')}` : env ? ': saved for the envelope' : plan ? `: planned, ${plan.recipe}` : ''}`;
  return (
    <button
      type="button"
      className={`cal-day${first ? ' has' : ''}${plan && !first ? (env ? ' env-saved' : ' planned') : ''}${today ? ' today' : ''}${picked ? ' picked' : ''}${future ? ' future' : ''}`}
      aria-label={label}
      aria-pressed={picked}
      onClick={onPick}
    >
      {first && (src ? <img className="cal-plate" src={src} alt="" /> : <span className="cal-ring" aria-hidden="true" />)}
      <span className="cal-num">{day}</span>
      {dinners && dinners.length > 1 && <span className="cal-more" aria-hidden="true">+{dinners.length - 1}</span>}
      {plan && !first && <span className={env ? 'cal-env' : 'cal-plan'} aria-hidden="true" />}
    </button>
  );
}

function Dinner({ e }: { e: Entry }) {
  const { duo, name, go, setHighlight } = useKit();
  const { can, again } = useCookAgain();
  const src = usePhoto(duo, e.photoPath);
  const [steps, setSteps] = useState(false);
  const link = e.link.trim();
  return (
    <article className="cal-dinner">
      {src && <img className="cal-photo" src={src} alt={`${e.recipe}, the plate`} />}
      <div className="stack tight">
        <span className="eyebrow">{e.cuisine}{e.wild ? ' · wild card' : ''}</span>
        <h3 className="t">{e.recipe}</h3>
        <span className="small muted">Cooked by {name(e.chef)} · picked by {name(e.picker)}</span>
      </div>
      {e.rating ? (
        <div className="row" style={{ gap: 8 }}>
          <Paws n={e.rating} size={16} />
          {e.note && <span className="hand grow">"{e.note}"</span>}
        </div>
      ) : (
        <span className="small muted">No review yet</span>
      )}
      <div className="cal-actions">
        {can && <button type="button" className="btn small" onClick={() => again(e)}>Cook it again</button>}
        {e.card && e.card.steps.length > 0 && <button type="button" className="btn ghost small" onClick={() => setSteps(true)}>Step by step</button>}
        <AddToGroceries title={e.recipe} cuisine={e.cuisine} card={e.card} remember={(c) => duo.setRecipe(e.id, link, c)} />
        <button type="button" className="linkish" onClick={() => { setHighlight(e.id); go('passport'); }}>Passport</button>
      </div>
      {steps && e.card && <StepByStep id={`book-${e.id}`} title={e.recipe} link={link} card={e.card} onFix={(uses) => duo.setRecipe(e.id, link, { ...e.card!, uses })} onClose={() => setSteps(false)} />}
    </article>
  );
}

function TopPlate({ e }: { e: Entry }) {
  const { duo } = useKit();
  const src = usePhoto(duo, e.photoPath);
  return (
    <div className="row" style={{ gap: 12 }}>
      {src ? <img className="cal-top-photo" src={src} alt="" /> : <span className="cal-ring big" aria-hidden="true">{e.cuisine.trim().slice(0, 2)}</span>}
      <span className="stack tight grow">
        <span className="t">{e.recipe}</span>
        <span className="row" style={{ gap: 6 }}><Paws n={e.rating ?? 0} size={14} /><span className="small muted">{e.cuisine}</span></span>
      </span>
    </div>
  );
}

export function CalendarScreen() {
  const { snap, name, me } = useKit();
  const now = new Date();
  const [planning, setPlanning] = useState(false);
  const [week, setWeek] = useState(false);
  const todayKey = dayKey(now);
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [picked, setPicked] = useState<string | null>(todayKey);
  const days = useMemo(() => byDay(snap.entries), [snap.entries]);
  const plans = useMemo(() => new Map(snap.plans.map((p) => [p.day, p])), [snap.plans]);
  const grid = useMemo(() => monthGrid(ym.y, ym.m), [ym]);
  const sum = useMemo(() => monthSummary(snap.entries, ym.y, ym.m), [snap.entries, ym]);
  const earliest = snap.entries.reduce<string | null>((min, e) => (!min || e.cookedAt < min ? e.cookedAt : min), null);
  const first = earliest ? new Date(earliest) : now;
  const canBack = ym.y > first.getFullYear() || (ym.y === first.getFullYear() && ym.m > first.getMonth());
  const last = new Date(now.getFullYear(), now.getMonth() + MONTHS_AHEAD, 1);
  const canNext = ym.y < last.getFullYear() || (ym.y === last.getFullYear() && ym.m < last.getMonth());

  function move(by: number) {
    const d = new Date(ym.y, ym.m + by, 1);
    setYm({ y: d.getFullYear(), m: d.getMonth() });
    // Open the latest dinner of the month you land on, so there's something to look at.
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    setPlanning(false);
    const latest = [...days.keys()].filter((x) => x.startsWith(k)).sort().pop();
    const nextPlan = snap.plans.find((p) => p.day.startsWith(k) && p.day >= todayKey)?.day;
    setPicked(k === todayKey.slice(0, 7) ? todayKey : k > todayKey ? nextPlan ?? null : latest ?? null);
  }

  function pick(k: string) {
    setPlanning(false);
    setPicked(picked === k ? null : k);
  }

  const dinners = picked ? days.get(picked) : undefined;
  const plan = picked ? plans.get(picked) : undefined;
  const pickedDate = picked ? parseDay(picked) : null;
  const upcoming = !!picked && picked >= todayKey;
  const envelope = !!pickedDate && isEnvelopeNight(pickedDate);
  const friday = !!pickedDate && isFriday(pickedDate);
  const saveForEnvelope = useSaveForEnvelope();
  const label = pickedDate ? pickedDate.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }) : '';
  const month = new Date(ym.y, ym.m, 1).toLocaleDateString(undefined, { month: 'long' });

  return (
    <>
      <header className="page-head art-head">
        <div className="grow stack tight">
          <span className="hand">Every dinner, day by day</span>
          <h1>Calendar</h1>
        </div>
        <CalendarCat />
      </header>
      <RecipesNav on="calendar" />
      <button type="button" className="btn ghost small plan-week-btn" onClick={() => setWeek(true)}>Plan the week ahead</button>
      {week && <PlanWeek onClose={() => setWeek(false)} />}

      <section className="card cal" aria-label={monthName(ym.y, ym.m)}>
        <div className="row cal-head">
          <button type="button" className="icon-btn" aria-label="Month before" disabled={!canBack} onClick={() => move(-1)}><BackIcon /></button>
          <h2 className="grow center-text">{monthName(ym.y, ym.m)}</h2>
          <button type="button" className="icon-btn" aria-label="Month after" disabled={!canNext} onClick={() => move(1)}><NextIcon /></button>
        </div>
        <div className="cal-grid" role="grid" aria-label={`Dinners in ${monthName(ym.y, ym.m)}`}>
          <div className="cal-week" role="row">
            {WEEKDAYS.map((d, i) => <span key={i} className="cal-wd" role="columnheader" aria-label={WEEKDAY_NAMES[i]}>{d}</span>)}
          </div>
          {grid.map((week, i) => (
            <div key={i} className="cal-week" role="row">
              {week.map((c) => (
                <span key={c.key} role="gridcell">
                  <DayCell
                    k={c.key} day={c.day} inMonth={c.inMonth} dinners={days.get(c.key)} plan={plans.get(c.key)} today={c.key === todayKey}
                    future={c.key > todayKey} picked={picked === c.key} onPick={() => pick(c.key)}
                  />
                </span>
              ))}
            </div>
          ))}
        </div>
      </section>

      {picked && (
        <section className="card cal-card rise" aria-live="polite" aria-label={dayName(picked)}>
          <span className="lab">{dayName(picked)}{picked === todayKey ? ' · today' : ''}</span>
          {dinners?.map((e) => <Dinner key={e.id} e={e} />)}
          {plan && !dinners?.length && (
            isEnvelopePlan(plan) ? <EnvelopeFriday p={plan} label={label} upcoming={upcoming} /> : upcoming ? <PlannedDinner p={plan} label={label} /> : (
              <div className="stack tight">
                <span className="eyebrow">Planned{plan.cuisine ? ` · ${plan.cuisine}` : ''}</span>
                <span className="t">{plan.recipe}</span>
                <span className="small muted">{cookLine(plan.cook, name, me)}</span>
              </div>
            )
          )}
          {!dinners?.length && !plan && (
            envelope ? (
              <p className="muted">{upcoming ? 'Envelope night. Weekends are for the envelope, so there’s nothing to plan.' : 'No dinner stamped on this day.'}</p>
            ) : upcoming ? (
              planning ? <PlanForm day={picked} label={label} onDone={() => setPlanning(false)} /> : (
                <div className="stack tight">
                  <p className="muted">{friday ? 'Nothing planned yet. Fridays can be envelope night too.' : 'Nothing planned yet.'}</p>
                  <div className="cal-actions">
                    <button type="button" className="btn small" onClick={() => setPlanning(true)}>Plan a dinner</button>
                    {friday && <button type="button" className="btn ghost small" onClick={() => void saveForEnvelope(picked)}>Save it for the envelope</button>}
                  </div>
                </div>
              )
            ) : (
              <p className="muted">No dinner stamped on this day.</p>
            )
          )}
        </section>
      )}

      <section className="card cal-sum" aria-label={`${month} in the kitchen`}>
        <h2>{month} in the kitchen</h2>
        {sum.dinners === 0 ? (
          <div className="row" style={{ gap: 12 }}>
            <Cat role="chef" size={56} />
            <p className="muted grow">No dinners stamped in {month} yet.</p>
          </div>
        ) : (
          <>
            <div className="cal-stats">
              <span><b>{sum.dinners}</b>{sum.dinners === 1 ? 'dinner' : 'dinners'}</span>
              <span><b>{sum.newCuisines.length}</b>{sum.newCuisines.length === 1 ? 'new cuisine' : 'new cuisines'}</span>
              <span><b>{sum.paws ?? '–'}</b>average paws</span>
            </div>
            {sum.top && (
              <div className="stack tight">
                <span className="lab">Top plate</span>
                <TopPlate e={sum.top} />
              </div>
            )}
            <p className="small">
              {name('a')} cooked {sum.cooked.a} · {name('b')} cooked {sum.cooked.b}
            </p>
            {sum.newCuisines.length > 0 && <p className="small"><b>First time cooking:</b> {sum.newCuisines.join(', ')}</p>}
            {sum.firsts.length > 0 && <p className="small"><b>New dishes:</b> {sum.firsts.join(', ')}</p>}
          </>
        )}
      </section>
    </>
  );
}
