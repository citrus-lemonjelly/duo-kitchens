// Every dinner you've cooked, stamped, with a photo of the plate.
import { useEffect, useState } from 'react';
import { afterStampRemoved, neverBeen } from '../game/rules';
import type { Entry } from '../game/types';
import { errText, useKit } from '../kit';
import { shrinkPhoto } from '../photo';
import { Cat, PeekCat, useCats } from '../ui/Cat';
import { CameraIcon, Paw } from '../ui/icons';
import { Notation } from '../ui/Notation';
import { Postmark } from '../ui/Postmark';
import { usePhoto } from '../ui/usePhoto';

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '';
  }
};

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
      <div className="photo">
        {e.photoPath ? (
          <>
            {url && <img src={url} alt={`${e.cuisine}: ${e.recipe}`} />}
            <label className="replace">{busy ? 'Saving...' : 'Replace photo'}{input}</label>
          </>
        ) : (
          <label className="add"><CameraIcon />{busy ? 'Saving the photo...' : 'Add a photo of the plate'}{input}</label>
        )}
      </div>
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
      <button type="button" className="linkish start" disabled={busy} onClick={() => void remove()}>
        {confirm ? 'Tap again to remove it for good' : 'Remove from passport'}
      </button>
    </article>
  );
}

export function PassportScreen() {
  const { snap, highlight, setHighlight, name, me, them } = useKit();
  const { guard } = useCats();
  const es = snap.entries;
  const distinct = new Set(es.map((e) => e.cuisine.toLowerCase())).size;
  const next = neverBeen(es.map((e) => e.cuisine)).slice(0, 3);
  // Fill the last row of the booklet with empty slots, always leaving at least one.
  const empty = Math.max(1, (3 - (es.length % 3)) % 3 || (es.length ? 0 : 3));

  useEffect(() => {
    if (!highlight) return;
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
