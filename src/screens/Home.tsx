import { useState } from 'react';
import { DEFAULT_CATS } from '../game/cats';
import { wildAvailable } from '../game/rules';
import type { Entry } from '../game/types';
import { useKit } from '../kit';
import { Cat, CatRow, useCats } from '../ui/Cat';
import { Paw } from '../ui/icons';
import { usePhoto } from '../ui/usePhoto';

function Tile({ e }: { e: Entry }) {
  const { duo } = useKit();
  const url = usePhoto(duo, e.photoPath);
  return url ? (
    <div className="tile pic"><img src={url} alt={`${e.cuisine}: ${e.recipe}`} /></div>
  ) : (
    <div className="tile">{e.cuisine}</div>
  );
}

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
        <button className="btn ghost" type="button" onClick={nudge} disabled={busy}>{busy ? 'Sending...' : `Nudge ${name(r.cook)}`}</button>
      )}
      {(showText || duo.kind === 'practice') && (
        <>
          <div className="soft"><p className="small" style={{ userSelect: 'all' }}>{text}</p></div>
          <button className="linkish" type="button" onClick={copy}>Copy nudge text</button>
        </>
      )}
    </>
  );
}

export function HomeScreen() {
  const { game: g, me, them, name, go, snap } = useKit();
  const { dice } = useCats();
  const r = g.round;
  let hero;

  if (!r) {
    hero =
      g.nextPicker === me ? (
        <div className="card center">
          <Cat role="chef" size={92} hat />
          <p className="eyebrow">This weekend</p>
          <h2>Your turn to pick</h2>
          <p className="muted">{name(them)} cooks whatever you choose.</p>
          <button className="btn" type="button" onClick={() => go('pick')}>Pick a cuisine</button>
        </div>
      ) : (
        <div className="card center">
          <div className="breathe"><Cat role="dice" size={92} /></div>
          <p className="eyebrow">This weekend</p>
          <h2>{name(them)} is picking</h2>
          <p className="muted">Your envelope will show up here once it's sealed. Keep an apron handy.</p>
        </div>
      );
  } else if (r.status === 'sealed') {
    hero =
      r.cook === me ? (
        <button type="button" className="card center hero-btn" onClick={() => go('envelope')}>
          <p className="eyebrow">New</p>
          <div className="mini-env" aria-hidden="true">
            <div className="b" /><div className="f" /><div className="s"><Paw size={20} /></div>
          </div>
          <h2>Your envelope has arrived</h2>
          <p className="muted">{name(r.picker)} picked this weekend's dinner. You're cooking.</p>
          <span className="btn">Open it</span>
        </button>
      ) : (
        <div className="card">
          <div className="row">
            <Cat role="guard" size={64} />
            <div className="grow stack tight"><p className="eyebrow">Sealed</p><h2>Waiting for {name(r.cook)}</h2></div>
          </div>
          <p className="muted">{r.cuisine} night is in the envelope. {name(r.cook)} opens it when they're ready to cook.</p>
          <Nudge />
        </div>
      );
  } else {
    hero =
      r.cook === me ? (
        <div className="card center">
          <Cat role="guard" size={84} hat />
          <p className="eyebrow">Cook night</p>
          <h2>{r.recipe}</h2>
          <p className="muted">{r.cuisine} night. The kitchen is yours.</p>
          <button className="btn" type="button" onClick={() => go('cook')}>Let's cook</button>
        </div>
      ) : (
        <div className="card">
          <div className="row">
            <Cat role="chef" size={64} />
            <div className="grow stack tight"><p className="eyebrow">Opened</p><h2>{name(r.cook)} is cooking</h2></div>
          </div>
          <p className="muted">{r.recipe}, {r.cuisine} night.</p>
          {r.lifeline && (
            <div className="soft">
              <strong>Lifeline called: {r.lifeline.task}.</strong>
              <span className="small muted">You're up, sous-chef.</span>
            </div>
          )}
          <button className="btn ghost" type="button" onClick={() => go('cook')}>See tonight's plan</button>
        </div>
      );
  }

  const wildOk = wildAvailable(g, new Date());
  const recent = snap.entries.slice(0, 4);

  return (
    <>
      <div className="stack tight">
        <p className="eyebrow">Duo Kitchens</p>
        <h1>Hi {name(me)}</h1>
      </div>
      {!snap.partnerJoined && (
        <button type="button" className="banner" style={{ textAlign: 'left', font: 'inherit', cursor: 'pointer' }} onClick={() => go('kitchen')}>
          {name(them)} hasn't joined yet. Tap here for your kitchen code.
        </button>
      )}
      {hero}
      {JSON.stringify(g.cats) === JSON.stringify(DEFAULT_CATS) && (
        <button type="button" className="soft row" style={{ font: 'inherit', color: 'inherit', textAlign: 'left', border: 'none', cursor: 'pointer' }} onClick={() => go('cats')}>
          <CatRow size={40} />
          <span className="stack tight">
            <strong>Have cats of your own?</strong>
            <span className="small muted">Make the kitchen cats look like yours. Tap to change them.</span>
          </span>
        </button>
      )}
      {g.lastCuisine && (
        <div className="soft">
          <strong>{g.lastCuisine} is off the menu</strong>
          <span className="small muted">That was last time's cuisine.</span>
        </div>
      )}
      <div className="soft row">
        <Cat role="dice" size={48} />
        <div className="stack tight">
          <strong>Wild card</strong>
          <span className="small muted">{wildOk ? `Ready. One roll a month, and ${dice.name} rolls the dice.` : 'Used this month. It comes back next month.'}</span>
        </div>
      </div>
      <div className="card">
        <div className="row">
          <h3 className="grow">Our passport</h3>
          <button type="button" className="linkish" onClick={() => go('passport')}>See all</button>
        </div>
        {recent.length ? (
          <div className="tiles">{recent.map((e) => <Tile key={e.id} e={e} />)}</div>
        ) : (
          <p className="muted small">Your first stamp lands after your first dinner.</p>
        )}
      </div>
    </>
  );
}
