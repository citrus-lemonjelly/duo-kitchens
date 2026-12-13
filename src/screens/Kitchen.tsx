// The kitchen page, behind the gear on Home. The top half is shared by you both: the invite code, your cats,
// names, whose turn it is and your own cuisines. The bottom half is this phone: looks, staples, alerts, account.
import { useEffect, useState, type FormEvent } from 'react';
import { ROLE_LABEL, ROLES, catForRole } from '../game/cats';
import { cancelRound, removeCustomCuisine, renameCooks, setNextPicker } from '../game/rules';
import type { GameState, Slot } from '../game/types';
import { errText, useKit } from '../kit';
import { Cat, CatRow } from '../ui/Cat';
import { Notation } from '../ui/Notation';
import { BackTo, PhoneSettings } from './Settings';

function Invite() {
  const { snap, name, them, say } = useKit();
  const code = snap.inviteCode;
  if (!code) return null;
  async function copy() {
    try {
      await navigator.clipboard.writeText(code!);
      say('Code copied.', 'guard');
    } catch {
      say('Press and hold the code to copy it.', 'guard');
    }
  }
  return (
    <section className="card center">
      <Cat role="guard" size={64} />
      <h3>{snap.partnerJoined ? 'Your kitchen code' : `Invite ${name(them)}`}</h3>
      <p className="invite" aria-label={`Kitchen code ${code.split('').join(' ')}`}>{code}</p>
      <p className="small muted">
        {snap.partnerJoined
          ? `${name(them)} has joined. You both see the same envelope and passport.`
          : `Send ${name(them)} the link to this app and this code. They make their own account, then choose "I have a code".`}
      </p>
      <button className="btn ghost" type="button" onClick={copy}>Copy code</button>
    </section>
  );
}

function OurCats() {
  const { game, go } = useKit();
  return (
    <section className="card">
      <div className="row">
        <h3 className="grow">Our cats</h3>
        <CatRow size={40} />
      </div>
      <ul className="small muted" style={{ margin: 0, paddingLeft: 20 }}>
        {ROLES.map((r) => <li key={r}>{ROLE_LABEL[r]}: <strong>{catForRole(game.cats, r).name}</strong></li>)}
      </ul>
      <button className="btn ghost" type="button" onClick={() => go('cats')}>Change our cats</button>
    </section>
  );
}

function Names() {
  const { duo, game, say } = useKit();
  const [a, setA] = useState(game.names.a);
  const [b, setB] = useState(game.names.b);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const changed = a.trim() !== game.names.a || b.trim() !== game.names.b;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      await duo.update((cur) => renameCooks(cur, { a, b }));
      say('Names saved.', 'dice');
    } catch (e2) {
      setErr(errText(e2));
    }
    setBusy(false);
  }

  return (
    <section className="card">
      <h3>Names</h3>
      <form className="stack loose" onSubmit={submit} noValidate>
        <div className="stack">
          <label className="lab" htmlFor="name-a">First cook</label>
          <input className="field" id="name-a" maxLength={24} value={a} onChange={(e) => setA(e.target.value)} />
        </div>
        <div className="stack">
          <label className="lab" htmlFor="name-b">Second cook</label>
          <input className="field" id="name-b" maxLength={24} value={b} onChange={(e) => setB(e.target.value)} />
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn ghost" type="submit" disabled={busy || !changed}>Save names</button>
      </form>
    </section>
  );
}

/** Fix-ups for tests and changes of plan: whose turn it is, or calling off an envelope. */
function Turns() {
  const { duo, game, name, say } = useKit();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const r = game.round;

  async function run(fn: (g: GameState) => GameState, done: string) {
    setBusy(true);
    try {
      await duo.update(fn);
      say(done, 'dice');
    } catch (e) {
      say(errText(e), 'dice');
    }
    setBusy(false);
    setConfirm(false);
  }

  return (
    <section className="card">
      <h3>Turns</h3>
      {r ? (
        <>
          <p className="small muted">
            {r.cuisine} night is {r.status === 'sealed' ? 'sealed' : 'open'}. Calling it off clears the envelope without a passport stamp,
            and {name(r.picker)} picks again.{r.wild ? ' The wild card comes back too.' : ''}
          </p>
          {confirm ? (
            <button className="btn ghost" type="button" disabled={busy} onClick={() => run(cancelRound, 'Envelope called off.')}>
              Tap again to call off {r.cuisine} night
            </button>
          ) : (
            <button className="linkish start" type="button" onClick={() => setConfirm(true)}>Call off this weekend's envelope</button>
          )}
        </>
      ) : (
        <div className="stack">
          <span className="lab">Who picks next?</span>
          <div className="seg" role="group" aria-label="Who picks next">
            {(['a', 'b'] as Slot[]).map((s) => (
              <button key={s} type="button" disabled={busy} aria-pressed={game.nextPicker === s}
                onClick={() => game.nextPicker !== s && run((g) => setNextPicker(g, s), `${name(s)} picks next.`)}>
                {name(s)}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function OwnCuisines() {
  const { duo, game, say } = useKit();
  const [confirm, setConfirm] = useState<string | null>(null);
  if (!game.customCuisines.length) return null;

  async function remove(c: string) {
    if (confirm !== c) return setConfirm(c);
    setConfirm(null);
    try {
      await duo.update((g) => removeCustomCuisine(g, c));
      say(`${c} is off your list.`, 'dice');
    } catch (e) {
      say(errText(e), 'dice');
    }
  }

  return (
    <section className="card">
      <h3>Your own cuisines</h3>
      <p className="small muted">Cuisines you added on the Pick screen. Removing one doesn't touch your passport.</p>
      <div className="stack">
        {game.customCuisines.map((c) => (
          <div key={c} className="row">
            <span className="grow" style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{c}</span>
            <button type="button" className="linkish" onClick={() => void remove(c)}>{confirm === c ? 'Tap to remove' : 'Remove'}</button>
          </div>
        ))}
      </div>
    </section>
  );
}

export function KitchenScreen({ jump }: { jump?: 'staples' }) {
  const { duo, name, them, go } = useKit();
  const [confirmReset, setConfirmReset] = useState(false);
  const practice = duo.kind === 'practice';
  // Sent here for one thing (the staples, from Groceries): go straight to it.
  useEffect(() => {
    if (!jump) return;
    const t = window.setTimeout(() => document.getElementById(jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    return () => window.clearTimeout(t);
  }, [jump]);

  return (
    <>
      <div className="stack tight">
        <BackTo />
        <h1>Kitchen &amp; settings</h1>
      </div>
      <nav className="row jump-row" aria-label="On this page">
        <a className="course-pick" href="#shared" onClick={(e) => { e.preventDefault(); document.getElementById('shared')?.scrollIntoView({ behavior: 'smooth' }); }}>Shared by you both</a>
        <a className="course-pick" href="#phone" onClick={(e) => { e.preventDefault(); document.getElementById('phone')?.scrollIntoView({ behavior: 'smooth' }); }}>This phone</a>
      </nav>
      <span id="shared" style={{ marginTop: 4 }}><Notation arrow={false}>shared by you both</Notation></span>
      {practice ? (
        <section className="card">
          <h3>Practice mode</h3>
          <p className="small muted">This kitchen lives on this device only. To play, pass the phone and switch cooks.</p>
          <button className="btn" type="button" onClick={() => { duo.switchMe?.(); go('home'); }}>Switch to {name(them)}</button>
          {confirmReset ? (
            <button className="btn ghost" type="button" onClick={() => duo.reset?.()}>Tap again to erase the practice kitchen</button>
          ) : (
            <button className="linkish" type="button" onClick={() => setConfirmReset(true)}>Start over</button>
          )}
        </section>
      ) : (
        <Invite />
      )}
      <OurCats />
      <Turns />
      <OwnCuisines />
      <Names />
      <h2 id="phone" className="kitchen-split">This phone</h2>
      <PhoneSettings />
    </>
  );
}
