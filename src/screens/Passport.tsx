// Every dinner you've cooked, stamped, with a photo of the plate, the picker's review, and the
// recipe kept so it can be cooked again.
import { StickerSheet } from '../ui/Stickers';
import { useEffect, useState, type ReactNode } from 'react';
import { afterStampRemoved, isOffMenu, LIMITS, neverBeen, other } from '../game/rules';
import type { Entry, RecipeCard } from '../game/types';
import { EMPTY_SEAL, errText, useKit } from '../kit';
import { shrinkPhoto } from '../photo';
import { Cat, PeekCat, useCats } from '../ui/Cat';
import { CameraIcon, Paw } from '../ui/icons';
import { BringIn } from '../ui/BringIn';
import { RecipeLink } from '../ui/RecipeLink';
import { ScaleRow, useScale } from '../ui/Scale';
import { StepByStep } from '../ui/StepByStep';
import { cardMeta, StepList } from '../ui/RecipeBits';
import { recapYear } from '../game/year';
import { Notation } from '../ui/Notation';
import { Postmark } from '../ui/Postmark';
import { usePhoto } from '../ui/usePhoto';
import { isGroupLine } from '../game/grocery';

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '';
  }
};

/** A row of paws, filled up to the rating. */
export function Paws({ n, size = 20 }: { n: number; size?: number }) {
  return (
    <span className="paws" role="img" aria-label={`${n} out of 5 paws`}>
      {[1, 2, 3, 4, 5].map((k) => <span key={k} className={k <= n ? 'on' : ''}><Paw size={size} color="currentColor" /></span>)}
    </span>
  );
}

/** The picker rates the cook's dinner: 1 to 5 paws and a short note. */
function Review({ e }: { e: Entry }) {
  const { duo, me, name, say } = useKit();
  const mine = me === e.picker;
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(e.rating ?? 0);
  const [note, setNote] = useState(e.note);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!rating) return say('Tap the paws to rate it first.', 'chef');
    setBusy(true);
    try {
      const first = e.rating == null;
      await duo.rateEntry(e.id, rating, note);
      setEditing(false);
      say(first ? `Review sent to ${name(e.chef)}.` : 'Review updated.', 'chef');
      if (first) void duo.ping('rated', e.id);
    } catch (err) {
      say(errText(err), 'chef');
    }
    setBusy(false);
  }

  if (e.rating && !editing) {
    return (
      <div className="review">
        <div className="row" style={{ gap: 8 }}>
          <Paws n={e.rating} />
          <span className="grow" />
          {mine && <button type="button" className="linkish" onClick={() => { setRating(e.rating ?? 0); setNote(e.note); setEditing(true); }}>Change</button>}
        </div>
        {e.note && <p className="hand">"{e.note}" <span className="small muted">- {name(e.picker)}</span></p>}
      </div>
    );
  }
  if (!mine) return <p className="small muted">Waiting for {name(e.picker)}'s review.</p>;
  return (
    <div className="review edit">
      <span className="lab" id={`rate-${e.id}`}>How was {name(e.chef)}'s cooking?</span>
      <div className="paw-pick" role="radiogroup" aria-labelledby={`rate-${e.id}`}>
        {[1, 2, 3, 4, 5].map((k) => (
          <button
            key={k} type="button" role="radio" aria-checked={rating === k} aria-label={`${k} ${k === 1 ? 'paw' : 'paws'}`}
            className={k <= rating ? 'on' : ''} onClick={() => setRating(k)}
          >
            <Paw size={30} color="currentColor" />
          </button>
        ))}
      </div>
      <label className="vh" htmlFor={`note-${e.id}`}>A note for {name(e.chef)} (optional)</label>
      <input
        className="field" id={`note-${e.id}`} maxLength={LIMITS.note} autoComplete="off" placeholder={`A note for ${name(e.chef)} (optional)`}
        value={note} onChange={(ev) => setNote(ev.target.value)}
      />
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn small" disabled={busy} onClick={() => void save()}>{busy ? 'Saving...' : 'Send the review'}</button>
        {editing && <button type="button" className="linkish" onClick={() => setEditing(false)}>Cancel</button>}
      </div>
    </div>
  );
}

/** "Cook it again": puts a past dinner's recipe in the envelope when it's your turn to pick. */
export function useCookAgain() {
  const { game, me, name, setDraft, setSeal, go, say } = useKit();
  const can = !game.round && game.nextPicker === me;
  function again(e: Pick<Entry, 'cuisine' | 'recipe' | 'link' | 'card'>) {
    if (isOffMenu(game, e.cuisine)) {
      say(`${e.cuisine} was last time's cuisine. It's back on the menu next weekend.`, 'dice');
      return;
    }
    setDraft({ cuisine: e.cuisine, wild: false });
    setSeal({ ...EMPTY_SEAL, recipe: e.recipe, link: e.link, card: e.card });
    say(`${e.recipe} is in the envelope. Check it over, then seal it for ${name(other(me))}.`, 'chef');
    go('seal');
  }
  return { can, again };
}

/** The card itself: servings, ingredients scaled to them, and the steps. */
function CardBody({ id, title, link, card, save }: {
  id: string;
  title: string;
  link: string;
  card: RecipeCard;
  save?: (link: string, card: RecipeCard) => Promise<void>;
}) {
  const [steps, setSteps] = useState(false);
  const sc = useScale(id, title, card);
  return (
    <div className="ruled recipe-card">
      {cardMeta(card) && <span className="hand" style={{ fontSize: 18 }}>{cardMeta(card)}</span>}
      {card.ingredients.length > 0 && (
        <>
          <ScaleRow sc={sc} />
          <h3>Ingredients</h3>
          <ul className="plain-list">{sc.ingredients.map((x, i) => <li key={i} className={isGroupLine(x) ? 'group' : undefined}>{x}</li>)}</ul>
        </>
      )}
      {card.steps.length > 0 && (
        <>
          <div className="row" style={{ gap: 8 }}>
            <h3 className="grow">Steps</h3>
            <button type="button" className="btn small" onClick={() => setSteps(true)}>Cook it step by step</button>
          </div>
          <StepList steps={card.steps} timers />
        </>
      )}
      {card.notes && (
        <>
          <h3>Notes</h3>
          <ul className="plain-list">{card.notes.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </>
      )}
      {steps && (
        <StepByStep
          id={id} title={title} link={link} card={card} onClose={() => setSteps(false)}
          onFix={save && ((uses) => save(link, { ...card, uses }))}
        />
      )}
    </div>
  );
}

/**
 * A saved recipe: the link (or pasted text) and the imported card. `id` keeps your place and servings
 * on this phone. A recipe that only kept its link can be brought into the app.
 */
function RecipeView({ link, card, id, save, title }: {
  link: string;
  card: RecipeCard | null;
  id: string;
  save: (link: string, card: RecipeCard) => Promise<void>;
  title: string;
}) {
  const isUrl = /^https?:\/\/\S+$/.test(link);
  return (
    <div className="stack rise" style={{ gap: 10 }}>
      {isUrl ? <RecipeLink link={link} small /> : (
        link && <p className="small" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{link}</p>
      )}
      {!card && <BringIn id={id} link={link} save={save} />}
      {card && <CardBody id={id} title={title} link={link} card={card} save={save} />}
    </div>
  );
}

/** The saved recipe, "Cook it again" when it's your turn to pick, and whatever else goes in the row. */
function SavedRecipe({ e, extra }: { e: Entry; extra?: ReactNode }) {
  const { duo } = useKit();
  const { can, again } = useCookAgain();
  const [open, setOpen] = useState(false);
  const link = e.link.trim();
  const has = !!e.card || !!link;

  return (
    <div className="saved">
      <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
        {has && (
          <button type="button" className="linkish" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Hide the recipe' : 'See the recipe'}
          </button>
        )}
        {extra}
        <span className="grow" />
        {can && <button type="button" className="btn ghost small" onClick={() => again(e)}>Cook it again</button>}
      </div>
      {open && <RecipeView link={link} card={e.card} title={e.recipe} id={`book-${e.id}`} save={(l, c) => duo.setRecipe(e.id, l, c)} />}
    </div>
  );
}

function EntryCard({ e, fresh }: { e: Entry; fresh: boolean }) {
  const { duo, name, say, snap } = useKit();
  const url = usePhoto(duo, e.photoPath);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (!confirm) return;
    const t = window.setTimeout(() => setConfirm(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirm]);

  async function remove() {
    if (!confirm) return setConfirm(true);
    setBusy(true);
    try {
      const remaining = snap.entries.filter((x) => x.id !== e.id);
      await duo.removeEntry(e.id);
      // If this was the latest dinner, its cuisine goes back on the menu.
      await duo.update((g) => afterStampRemoved(g, e, remaining)).catch(() => {});
      say(`${e.cuisine} is off the passport.`, 'dice');
    } catch (err) {
      say(errText(err), 'dice');
      setBusy(false);
      setConfirm(false);
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const small = await shrinkPhoto(file);
      await duo.setPhoto(e.id, small);
      say('Photo added to the passport.', 'chef');
    } catch (err) {
      say(err instanceof Error && /photo|file/i.test(err.message) ? err.message : "That photo didn't save. Try again.", 'chef');
    }
    setBusy(false);
  }

  const input = (
    <input className="vh" type="file" accept="image/*" onChange={(ev) => { void onFile(ev.target.files?.[0]); ev.target.value = ''; }} />
  );

  return (
    <article className={`entry${fresh ? ' fresh' : ''}`} id={`entry-${e.id}`}>
      {e.photoPath ? (
        <div className="photo">
          {url && <img src={url} alt={`${e.cuisine}: ${e.recipe}`} />}
          <label className="replace">{busy ? 'Saving...' : 'Replace photo'}{input}</label>
        </div>
      ) : (
        <label className="add-photo"><CameraIcon />{busy ? 'Saving the photo...' : 'Add a photo of the plate'}{input}</label>
      )}
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="grow stack tight">
          <h2>{e.cuisine}</h2>
          <p>{e.recipe}</p>
          <p className="small muted">Cooked by {name(e.chef)} · picked by {name(e.picker)} · {fmtDate(e.cookedAt)}</p>
          {(e.wild || e.lifeline) && (
            <div className="tags" style={{ marginTop: 6 }}>
              {e.wild && <span className="tag rose">Wild card</span>}
              {e.lifeline && <span className="tag">Lifeline: {e.lifeline}</span>}
            </div>
          )}
        </div>
        <span className={fresh ? 'stamp-in' : ''} aria-hidden="true"><Postmark cuisine={e.cuisine} date={e.cookedAt} size={68} /></span>
      </div>
      <Review e={e} />
      <SavedRecipe
        e={e}
        extra={
          <button type="button" className="linkish quiet" disabled={busy} onClick={() => void remove()}>
            {confirm ? 'Tap again to remove it for good' : 'Remove'}
          </button>
        }
      />
    </article>
  );
}

export function PassportScreen() {
  const { snap, highlight, setHighlight, name, me, them, go } = useKit();
  const { guard } = useCats();
  const es = snap.entries;
  const distinct = new Set(es.map((e) => e.cuisine.toLowerCase())).size;
  const next = neverBeen(es.map((e) => e.cuisine)).slice(0, 3);
  // Fill the last row of the booklet with empty slots, always leaving at least one.
  const empty = Math.max(1, (3 - (es.length % 3)) % 3 || (es.length ? 0 : 3));

  useEffect(() => {
    if (!highlight) return;
    // A review prompt from Home, or "See it in the passport", points at a dinner below the stamps and stickers.
    document.getElementById(`entry-${highlight}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const t = window.setTimeout(() => setHighlight(null), 2500);
    return () => window.clearTimeout(t);
  }, [highlight, setHighlight]);

  const show = (id: string) => document.getElementById(`entry-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <>
      <header className="page-head" style={{ alignItems: 'flex-end' }}>
        <div className="grow stack tight">
          <span className="hand">{name(me)} &amp; {name(them)}'s</span>
          <h1>Passport</h1>
        </div>
        <div className="stack tight small muted" style={{ alignItems: 'flex-end', fontWeight: 700 }}>
          <span>{es.length} {es.length === 1 ? 'stamp' : 'stamps'}</span>
          <span>{distinct} {distinct === 1 ? 'cuisine' : 'cuisines'}</span>
        </div>
      </header>
      {es.length > 0 && (
        <button type="button" className="ruled row" onClick={() => go('year')}>
          <span className="grow stack tight">
            <span className="hand">Year in the kitchen</span>
            <span className="t">Our {recapYear(new Date())} so far</span>
            <span className="small muted">Dinners, firsts, the best-rated plate, and a picture to share.</span>
          </span>
          <Cat role="chef" size={52} hat />
        </button>
      )}
      <section className="booklet" aria-label="Stamps">
        <PeekCat role="dice" size={62} />
        {es.map((e) => (
          <Postmark key={e.id} cuisine={e.cuisine} date={e.cookedAt} size={92} onClick={() => show(e.id)} label={`${e.cuisine}, ${e.recipe}. Show this dinner.`} />
        ))}
        {Array.from({ length: empty }, (_, k) => (
          <span key={k} className={`slot${k === 0 ? '' : ' paw'}`} aria-hidden="true">
            {k === 0 ? 'next?' : <Paw size={30} color="currentColor" />}
          </span>
        ))}
      </section>
      {next.length > 0 && (
        <section className="never" aria-label="Cuisines you haven't tried">
          <div className="grow stack tight">
            <span className="small muted" style={{ fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', fontSize: 11 }}>Never been</span>
            <strong>{next.join(' · ')}</strong>
            <span className="hand" style={{ color: 'var(--pm-rose)', fontSize: 18 }}>{guard.name} is curious about these</span>
          </div>
          <Cat role="guard" size={60} />
        </section>
      )}
      <StickerSheet entries={es} />
      {es.length === 0 ? (
        <div className="card center">
          <Cat role="chef" size={84} hat />
          <h2>No stamps yet</h2>
          <p className="muted">After your first dinner, tap "Dinner's done" and it lands here. Then add a photo of the plate.</p>
        </div>
      ) : (
        <>
          <div className="row" style={{ marginTop: 6, gap: 8, flexWrap: 'wrap' }}>
            <h2>Our plates</h2>
            <Notation>tap a stamp to find its plate</Notation>
          </div>
          {es.map((e) => <EntryCard key={e.id} e={e} fresh={highlight === e.id} />)}
        </>
      )}
    </>
  );
}
