// "Year in the kitchen": a recap of the year's dinners from the passport, and a picture of it
// to share or save.
import { useEffect, useState } from 'react';
import { recapYear, yearInReview } from '../game/year';
import { useKit } from '../kit';
import { Cat, useCats } from '../ui/Cat';
import { BackIcon } from '../ui/icons';
import { Notation } from '../ui/Notation';
import { drawYearCard } from '../ui/yearCard';
import { Paws } from './Passport';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function YearScreen() {
  const { snap, game, name, go, say, prev } = useKit();
  const { chef, dice, guard } = useCats();
  const year = recapYear(new Date());
  const s = yearInReview(snap.entries, year);
  const [pic, setPic] = useState<{ url: string; file: File } | null>(null);
  const [busy, setBusy] = useState(false);
  const max = Math.max(1, ...s.months);

  useEffect(() => () => { if (pic) URL.revokeObjectURL(pic.url); }, [pic]);

  async function makePicture() {
    setBusy(true);
    try {
      const blob = await drawYearCard(s, game.names);
      const file = new File([blob], `duo-kitchens-${year}.png`, { type: 'image/png' });
      const url = URL.createObjectURL(blob);
      setPic({ url, file });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Our ${year} in the kitchen` }).catch(() => {});
      }
    } catch (e) {
      say(e instanceof Error ? e.message : "The picture didn't work. Try again.", 'chef');
    }
    setBusy(false);
  }

  const back = (
    <button type="button" className="linkish start" onClick={() => go(prev === 'home' ? 'home' : 'passport')}>
      <BackIcon /> Back
    </button>
  );

  if (!s.dinners) {
    return (
      <>
        {back}
        <div className="card center">
          <Cat role="chef" size={84} hat />
          <h2>Your {year} starts with one dinner</h2>
          <p className="muted">Stamp your first dinner and the year in the kitchen fills in from there.</p>
        </div>
      </>
    );
  }

  return (
    <>
      {back}
      <header className="stack tight">
        <span className="hand">{name('a')} &amp; {name('b')}'s</span>
        <h1>{year} in the kitchen</h1>
      </header>
      <div className="year-tiles">
        <div className="stub big"><strong>{s.dinners}</strong><span>{s.dinners === 1 ? 'dinner' : 'dinners'}</span></div>
        <div className="stub big"><strong>{s.cuisines}</strong><span>{s.cuisines === 1 ? 'cuisine' : 'cuisines'}</span></div>
        <div className="stub big"><strong>{s.streak}</strong><span>{s.streak === 1 ? 'weekend in a row' : 'weekends in a row'}</span></div>
        <div className="stub big"><strong>{s.avgRating ?? '-'}</strong><span>{s.avgRating != null ? 'paws on average' : 'no reviews yet'}</span></div>
      </div>

      <section className="ruled" aria-label="Dinners by month">
        <span className="hand">Dinners by month</span>
        <div className="months">
          {s.months.map((m, i) => (
            <div key={i} className="month" title={`${MONTHS[i]}: ${m}`}>
              <span className="bar" style={{ height: `${Math.max(6, (m / max) * 64)}px`, opacity: m ? 1 : 0.35 }} />
              <span className="m">{MONTHS[i]![0]}</span>
            </div>
          ))}
        </div>
        <span className="vh">{s.months.map((m, i) => `${MONTHS[i]} ${m}`).join(', ')}</span>
      </section>

      {s.best && (
        <section className="soft">
          <span className="eyebrow">Best dinner</span>
          <strong style={{ fontFamily: 'var(--display)', fontSize: 20 }}>{s.best.recipe}</strong>
          <span className="row" style={{ gap: 8 }}><Paws n={s.best.rating ?? 0} size={18} /><span className="small muted">cooked by {name(s.best.chef)}, {s.best.cuisine}</span></span>
          {s.best.note && <span className="hand">"{s.best.note}"</span>}
        </section>
      )}

      <section className="ruled year-notes">
        {s.favourite && <p><span className="eyebrow">Favourite</span><br />{s.favourite.cuisine}, {s.favourite.times} times. {chef.name} approves.</p>}
        {s.firsts.length > 0 && <p><span className="eyebrow">First tries</span><br />{s.firsts.join(', ')}</p>}
        <p><span className="eyebrow">Who cooked</span><br />{name('a')} {s.byChef.a} · {name('b')} {s.byChef.b}</p>
        <p>
          <span className="eyebrow">Lifelines and wild cards</span><br />
          {s.lifelines ? `${s.lifelines} ${s.lifelines === 1 ? 'lifeline' : 'lifelines'}${s.topTask ? `, mostly ${s.topTask.toLowerCase()}` : ''}. ` : `No lifelines. ${guard.name} is impressed. `}
          {s.wild ? `${dice.name} rolled the wild card ${s.wild} ${s.wild === 1 ? 'time' : 'times'}.` : `${dice.name} never got to roll.`}
        </p>
        {s.photos > 0 && <p><span className="eyebrow">Plates</span><br />{s.photos} {s.photos === 1 ? 'photo' : 'photos'} in the passport</p>}
      </section>

      <button type="button" className="btn" disabled={busy} onClick={() => void makePicture()}>{busy ? 'Drawing...' : pic ? 'Share the picture again' : 'Make a picture to share'}</button>
      {pic && (
        <div className="stack center-text rise" style={{ gap: 8 }}>
          <img className="year-pic" src={pic.url} alt={`${year} in the kitchen: ${s.dinners} dinners, ${s.cuisines} cuisines`} />
          <Notation>press and hold the picture to save it</Notation>
        </div>
      )}
    </>
  );
}
