// Home fits on one screen: this weekend's envelope, three ticket stubs, a note from the dice cat, and the passport strip.
import { useEffect, useState, type ReactNode } from 'react';
import { newsLine, partnerSince } from '../game/news';
import { LATEST } from '../changelog';
import { dayKey, onThisDay, plansAhead } from '../game/calendar';
import { isEnvelopePlan, parseDay } from '../game/rules';
import { DEFAULT_CATS } from '../game/cats';
import { initials, shoppingOpen, shoppingOpens, weekStreak, wildAvailable } from '../game/rules';
import { useKit } from '../kit';
import { recapSeason, recapYear } from '../game/year';
import { getPrefs, setPrefs, usePrefs } from '../prefs';
import type { Entry, Plan } from '../game/types';
import { Cat, NapCat, PeekCat, useCats } from '../ui/Cat';
import { CartIcon, GearIcon, Paw } from '../ui/icons';
import { Notation } from '../ui/Notation';
import { Postmark } from '../ui/Postmark';
import { AddToGroceries } from '../ui/AddToGroceries';
import { usePhoto } from '../ui/usePhoto';
import { Paws, useCookAgain } from './Passport';
import { cookLine } from './PlanDinner';
import { StepByStep } from '../ui/StepByStep';
import { useStepFix } from '../ui/useStepFix';
import { PlanWeek } from '../ui/PlanWeek';
import { openNights, weekNights } from '../game/week';

function Nudge() {
  const { duo, game, name, say } = useKit();
  const r = game.round!;
  const [busy, setBusy] = useState(false);
  const [showText, setShowText] = useState(false);
  const text = `Your Duo Kitchens envelope is sealed and waiting, ${name(r.cook)}. Open the app when you're ready to cook.`;

  async function nudge() {
    setBusy(true);
    const sent = await duo.ping('nudge');
    setBusy(false);
    if (sent > 0) say(`Nudge sent to ${name(r.cook)}'s phone.`, 'guard');
    else {
      setShowText(true);
      say(`${name(r.cook)} hasn't turned on notifications yet. Send the text instead.`, 'guard');
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      say('Copied. Paste it into a text.', 'guard');
    } catch {
      say('Select the text and copy it.', 'guard');
    }
  }

  return (
    <>
      {duo.kind === 'cloud' && (
        <div className="env-actions">
          <button className="btn ghost small" type="button" onClick={nudge} disabled={busy}>{busy ? 'Sending...' : `Nudge ${name(r.cook)}`}</button>
        </div>
      )}
      {(showText || duo.kind === 'practice') && (
        <>
          <div className="soft"><p className="small" style={{ userSelect: 'all' }}>{text}</p></div>
          <button className="linkish start" type="button" onClick={copy}>Copy nudge text</button>
        </>
      )}
    </>
  );
}

/** The kraft envelope at the top of Home. The head chef always peeks over it. */
function Envelope({ wax, post, eyebrow, title, note, children }: {
  wax: boolean; post: string; eyebrow: string; title: string; note?: string; children?: ReactNode;
}) {
  return (
    <section className={`paper-env${wax ? '' : ' plain'}`} aria-label="This weekend's envelope">
      <svg className="flap" viewBox="0 0 354 92" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,0 354,0 177,88" /></svg>
      <PeekCat role="chef" size={62} hat className="env-peek" />
      {wax && <span className="wax" aria-hidden="true"><Paw size={30} color="#F7D9E0" /></span>}
      <span className="post" aria-hidden="true">{post}</span>
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      {note && <p className="hand">{note}</p>}
      {children}
    </section>
  );
}

function Hero() {
  const { game: g, me, them, name, go } = useKit();
  const { guard } = useCats();
  const r = g.round;
  if (!r) {
    return g.nextPicker === me ? (
      <Envelope wax={false} post="?" eyebrow="This weekend" title="Your turn to pick" note={`${name(them)} cooks whatever you choose.`}>
        <div className="env-actions"><button className="btn" type="button" onClick={() => go('pick')}>Pick a cuisine</button></div>
      </Envelope>
    ) : (
      <Envelope wax={false} post="?" eyebrow="This weekend" title={`${name(them)} is picking`} note="Your envelope lands here once it's sealed." />
    );
  }
  if (r.status === 'sealed') {
    const shopNow = shoppingOpen(r, new Date());
    const opensDay = shoppingOpens(r.sealedAt).toLocaleDateString(undefined, { weekday: 'long' });
    return r.cook === me ? (
      <Envelope wax post="?" eyebrow="This weekend" title={`${name(r.picker)} sealed your envelope`} note={`${guard.name} has been guarding it. Your lifeline is ready.`}>
        <div className="env-actions">
          <button className="btn" type="button" onClick={() => go('envelope')}>Break the seal</button>
          {shopNow && <button className="btn ghost small" type="button" onClick={() => go('shop')}><CartIcon />Shopping list</button>}
        </div>
        {r.shareList && !shopNow && <p className="small">{name(r.picker)} is sharing the shopping list. It opens on {opensDay}.</p>}
      </Envelope>
    ) : (
      <Envelope wax post={initials(r.cuisine)} eyebrow="Sealed" title={`Waiting for ${name(r.cook)}`} note={`${r.cuisine} night is tucked inside.`}>
        {r.shareList && <p className="small">{shopNow ? `${name(r.cook)} can see the shopping list now.` : `${name(r.cook)} gets the shopping list on ${opensDay}.`}</p>}
        <Nudge />
      </Envelope>
    );
  }
  return r.cook === me ? (
    <Envelope wax={false} post={initials(r.cuisine)} eyebrow={`Cook night · ${r.cuisine}`} title={r.recipe} note="The kitchen is yours.">
      <div className="env-actions"><button className="btn" type="button" onClick={() => go('cook')}>Let's cook</button></div>
    </Envelope>
  ) : (
    <Envelope wax={false} post={initials(r.cuisine)} eyebrow="Opened" title={`${name(r.cook)} is cooking`} note={`${r.recipe}, ${r.cuisine} night.`}>
      {r.lifeline && (
        <div className="soft">
          <strong>Lifeline called: {r.lifeline.task}.</strong>
          <span className="small muted">You're up, sous-chef.</span>
        </div>
      )}
      <div className="env-actions"><button className="btn ghost small" type="button" onClick={() => go('cook')}>See tonight's plan</button></div>
    </Envelope>
  );
}

/** A note from the dice cat: set up your own cats, or what's up with the wild card. */
function DiceNote() {
  const { game: g, me, go } = useKit();
  const { dice } = useCats();
  const defaults = JSON.stringify(g.cats) === JSON.stringify(DEFAULT_CATS);
  const wildOk = wildAvailable(g, new Date());
  const myPick = !g.round && g.nextPicker === me;

  let title: string;
  let body: string;
  let onClick: (() => void) | undefined;
  if (defaults) {
    title = 'Have cats of your own?';
    body = 'Tap to make the kitchen cats look like yours.';
    onClick = () => go('cats');
  } else if (myPick && wildOk) {
    title = 'Feeling lucky?';
    body = `Let ${dice.name} roll the wild card when you pick. Once a month, no take-backs.`;
    onClick = () => go('pick');
  } else if (wildOk) {
    title = 'The wild card is ready';
    body = `Whoever picks next can let ${dice.name} roll the dice.`;
  } else {
    title = 'Wild card used';
    body = `${dice.name} gets the dice back next month.`;
  }

  const inner = (
    <>
      <span className="grow stack tight">
        <span className="hand">{dice.name}'s note</span>
        <span className="t">{title}</span>
        <span className="small muted">{body}</span>
      </span>
      <Cat role="dice" size={58} />
    </>
  );
  return onClick ? (
    <button type="button" className="ruled row" onClick={onClick}>{inner}</button>
  ) : (
    <section className="ruled row" aria-label={`${dice.name}'s note`}>{inner}</section>
  );
}

/** After dinner, the picker is asked to review it; in December, the year's recap. Takes the dice cat's place. */
function usePrompt() {
  const { snap, me, name, go, setHighlight } = useKit();
  const now = new Date();
  const latest = snap.entries[0];
  const fresh = latest && now.getTime() - new Date(latest.cookedAt).getTime() < 21 * 86_400_000;
  if (latest && fresh && latest.picker === me && latest.rating == null) {
    return (
      <button type="button" className="ruled row" onClick={() => { setHighlight(latest.id); go('passport'); }}>
        <span className="grow stack tight">
          <span className="hand">How was it?</span>
          <span className="t">Review {name(latest.chef)}'s {latest.recipe || latest.cuisine}</span>
          <span className="small muted">Give it 1 to 5 paws and a note for the chef.</span>
        </span>
        <Paw size={40} color="var(--accent)" />
      </button>
    );
  }
  if (recapSeason(now) && snap.entries.some((e) => new Date(e.cookedAt).getFullYear() === recapYear(now))) {
    return (
      <button type="button" className="ruled row" onClick={() => go('year')}>
        <span className="grow stack tight">
          <span className="hand">Year in the kitchen</span>
          <span className="t">Your {recapYear(now)}, on one page</span>
          <span className="small muted">Every dinner, your firsts and the best-rated plate.</span>
        </span>
        <Cat role="chef" size={52} hat />
      </button>
    );
  }
  return null;
}

/** What the head chef says about a review of your cooking. */
function reactionLine(e: Entry, reviewer: string, chefCat: string): string {
  const dish = e.recipe || `${e.cuisine} dinner`;
  if (e.rating === 5) return `Five paws from ${reviewer} for your ${dish}! ${chefCat} is doing a little victory loaf.`;
  if (e.rating === 4) return `Four paws for your ${dish}. ${chefCat} is purring approvingly.`;
  if (e.rating === 3) return `Three paws for your ${dish}. ${chefCat} says every great chef has a solid night.`;
  return `${reviewer} gave your ${dish} ${e.rating} ${e.rating === 1 ? 'paw' : 'paws'}. ${chefCat} is licking a paw thoughtfully. Next weekend's yours.`;
}

/** A fresh review of a dinner you cooked that the head chef hasn't reacted to yet. */
function useReview(): Entry | null {
  const { snap, me } = useKit();
  const prefs = usePrefs();
  const now = Date.now();
  return snap.entries.find((x) => x.chef === me && x.rating != null && !prefs.reacted.includes(x.id) && now - new Date(x.cookedAt).getTime() < 21 * 86_400_000) ?? null;
}

/** The head chef reacts once to a fresh review of a dinner you cooked. */
function Reaction({ e }: { e: Entry }) {
  const { snap, me, name, go, setHighlight } = useKit();
  const { chef } = useCats();
  const prefs = usePrefs();
  const reviewed = snap.entries.filter((x) => x.chef === me && x.rating != null);
  // Dismissing covers every review so far, so old ones never pile up.
  const done = () => setPrefs({ reacted: [...new Set([...prefs.reacted, ...reviewed.map((x) => x.id)])].slice(-200) });
  const happy = (e.rating ?? 0) >= 4;
  return (
    <section className={`ruled reaction${happy ? ' happy' : ''}`} aria-label="A new review">
      <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
        <span className="reaction-cat"><Cat role="chef" size={64} hat /></span>
        <div className="grow stack tight">
          <span className="hand">{name(e.picker)} reviewed your dinner</span>
          <Paws n={e.rating ?? 0} size={18} />
          <span className="small">{reactionLine(e, name(e.picker), chef.name)}</span>
          {e.note.trim() && <span className="reaction-note">"{e.note.trim()}"</span>}
        </div>
      </div>
      <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
        <button type="button" className="linkish" onClick={() => { done(); setHighlight(e.id); go('passport'); }}>See the stamp</button>
        <button type="button" className="btn small" onClick={done}>{happy ? 'Purr' : 'Thanks'}</button>
      </div>
    </section>
  );
}

/** The next planned weeknight dinner in the coming week. */
function useNextPlan(): Plan | null {
  const { snap } = useKit();
  return plansAhead(snap.plans, new Date(), 7).filter((x) => !isEnvelopePlan(x))[0] ?? null;
}

const planWhen = (p: Plan) => (p.day === dayKey(new Date()) ? 'Tonight' : parseDay(p.day)!.toLocaleDateString(undefined, { weekday: 'long' }));

/** Tonight's planned dinner, or the next one this week. */
function NextUp({ p }: { p: Plan }) {
  const { name, me, go } = useKit();
  const [steps, setSteps] = useState(false);
  const fixed = useStepFix(p.recipe, p.card);
  const when = planWhen(p);
  return (
    <section className="card next-up" aria-label={`${when}'s dinner`}>
      <div className="stack tight">
        <span className="eyebrow">{when}{p.cuisine ? ` · ${p.cuisine}` : ''}</span>
        <span className="t">{p.recipe}</span>
        <span className="small muted">{cookLine(p.cook, name, me)}{p.note ? ` · ${p.note}` : ''}</span>
      </div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {p.card && p.card.steps.length > 0 && <button type="button" className="btn small" onClick={() => setSteps(true)}>Step by step</button>}
        <AddToGroceries title={p.recipe} cuisine={p.cuisine} card={p.card} />
        <button type="button" className="linkish" onClick={() => go('calendar')}>Calendar</button>
      </div>
      {steps && fixed.card && <StepByStep id={`plan-${p.id}`} title={p.recipe} link={p.link} card={fixed.card} onFix={fixed.onFix} onClose={() => setSteps(false)} />}
    </section>
  );
}

/** A dinner cooked on this date in an earlier year, with a way to cook it again or shop for it. */
function OnThisDay({ e }: { e: Entry }) {
  const { duo, go } = useKit();
  const { can, again } = useCookAgain();
  const src = usePhoto(duo, e.photoPath);
  const years = new Date().getFullYear() - new Date(e.cookedAt).getFullYear();
  return (
    <section className="card otd" aria-label="On this day">
      <div className="row" style={{ gap: 12 }}>
        {src ? <img className="otd-photo" src={src} alt="" /> : <Postmark cuisine={e.cuisine} size={64} />}
        <span className="stack tight grow">
          <span className="eyebrow">On this day · {years === 1 ? 'a year ago' : `${years} years ago`}</span>
          <span className="t">{e.recipe}</span>
          {e.rating ? <Paws n={e.rating} size={14} /> : <span className="small muted">{e.cuisine}</span>}
        </span>
      </div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {can && <button type="button" className="btn small" onClick={() => again(e)}>Cook it again</button>}
        <AddToGroceries title={e.recipe} cuisine={e.cuisine} card={e.card} remember={(c) => duo.setRecipe(e.id, e.link.trim(), c)} />
        <button type="button" className="linkish" onClick={() => go('calendar')}>Calendar</button>
      </div>
    </section>
  );
}

/** What your partner did since you were last on Home. Shown once; leaving Home marks it seen. */
function SinceYouLooked() {
  const { snap, them, name, go } = useKit();
  const [since] = useState(() => getPrefs().homeSeenAt);
  useEffect(() => () => setPrefs({ homeSeenAt: new Date().toISOString() }), []);
  const n = partnerSince(them, since, { groceries: snap.groceries, saved: snap.saved, menus: snap.menus, plans: snap.plans, entries: snap.entries });
  if (!n) return null;
  const to = n.groceries ? 'groceries' : n.recipes ? 'book' : n.plans ? 'calendar' : n.menus ? 'menus' : 'passport';
  return (
    <button type="button" className="since rise" onClick={() => go(to)}>
      <span className="since-dot" aria-hidden="true" />
      <span className="grow"><b>Since you last looked:</b> {newsLine(name(them), n)}</span>
    </button>
  );
}

export function HomeScreen() {
  const { game: g, me, them, name, go, snap } = useKit();
  const prefs = usePrefs();
  const prompt = usePrompt();
  const review = useReview();
  const plan = useNextPlan();
  const otd = onThisDay(snap.entries, new Date())[0] ?? null;
  const [week, setWeek] = useState(false);
  const open = openNights(weekNights(new Date(), snap.plans)).length;
  const news = prefs.seenVersion !== LATEST;
  const now = new Date();
  const tonight = plan?.day === dayKey(now);
  const spot = review ? 'review' : prompt ? 'prompt' : plan && tonight ? 'plan' : otd ? 'otd' : plan ? 'plan' : 'dice';
  const wildOk = wildAvailable(g, now);
  const streak = weekStreak(snap.entries.map((e) => e.cookedAt), now);
  const recent = snap.entries.slice(0, 3);
  const weekend = snap.entries.length + 1;
  const today = now.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  // Your job this weekend: whoever picks (or is due to pick) the envelope, or whoever cooks it.
  const role = (g.round ? g.round.picker === me : g.nextPicker === me) ? 'picker' : 'cook';

  return (
    <>
      <header className="page-head">
        <div className="grow stack tight" style={{ alignItems: 'flex-start' }}>
          <p className="hand">Weekend no. {weekend} · {today}</p>
          <div className="luggage">
            <svg className="string" width="40" height="30" viewBox="0 0 40 30" aria-hidden="true"><path d="M38 16C26 4 14 28 2 10" /></svg>
            <div className="tag-edge">
              <div className="tag-body">
                <span className="hole" aria-hidden="true" />
                <span className={`tag-role ${role}`}>This week · {role === 'picker' ? 'Picker' : 'Cook'}</span>
                <h1>Hi, {name(me)}!</h1>
              </div>
            </div>
            <PeekCat role="guard" size={42} className="tag-cat" />
          </div>
        </div>
        <button type="button" className="icon-btn" aria-label={news ? 'Kitchen and settings, with new updates' : 'Kitchen and settings'} onClick={() => go('kitchen')}>
          <GearIcon />
          {news && <span className="dot" />}
        </button>
      </header>
      {!snap.partnerJoined && (
        <button type="button" className="banner" style={{ textAlign: 'left', font: 'inherit', color: 'inherit', cursor: 'pointer' }} onClick={() => go('kitchen')}>
          {name(them)} hasn't joined yet. Tap here for your kitchen code.
        </button>
      )}
      <SinceYouLooked />
      <Hero />
      {/* One thing in the spotlight, the most pressing first; the rest wait in the line below. */}
      {spot === 'review' ? <Reaction e={review!} /> : spot === 'prompt' ? prompt : spot === 'plan' ? <NextUp p={plan!} /> : spot === 'otd' ? <OnThisDay e={otd!} /> : <DiceNote />}
      <div className="week-line" aria-label="This week">
        {open > 0 && (
          <button type="button" className="week-chip go" onClick={() => setWeek(true)}><b>Plan the week</b> {open} {open === 1 ? 'night' : 'nights'} open</button>
        )}
        {plan && spot !== 'plan' && (
          <button type="button" className="week-chip" onClick={() => go('calendar')}><b>{planWhen(plan)}</b> {plan.recipe}</button>
        )}
        {otd && spot !== 'otd' && (
          <button type="button" className="week-chip" onClick={() => go('calendar')}><b>On this day</b> {otd.recipe}</button>
        )}
        <span className="week-chip plain"><b>Off the menu</b> {g.lastCuisine ?? 'None'}</span>
        <span className="week-chip plain"><b>Wild card</b> {wildOk ? 'ready' : 'used'}</span>
        <span className="week-chip plain"><b>Streak</b> {streak ? `${streak} ${streak === 1 ? 'weekend' : 'weekends'}` : 'starts now'}</span>
      </div>
      {week && <PlanWeek onClose={() => setWeek(false)} />}
      <section className="strip" aria-label="Passport">
        <div className="row" style={{ gap: 8 }}>
          <h2>Passport</h2>
          <span className="grow"><Notation>{snap.entries.length} {snap.entries.length === 1 ? 'stamp' : 'stamps'} so far</Notation></span>
          <button type="button" className="linkish" onClick={() => go('passport')}>See all</button>
        </div>
        <div className="pm-row">
          {recent.map((e) => <Postmark key={e.id} cuisine={e.cuisine} date={e.cookedAt} size={68} />)}
          {!recent.length && <p className="small muted grow">Your first stamp lands after your first dinner.</p>}
          <NapCat role="guard" size={42} />
        </div>
      </section>
    </>
  );
}
