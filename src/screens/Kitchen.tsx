// Kitchen settings: your partner's invite code, notifications, names, and your account.
import { useEffect, useState, type FormEvent } from 'react';
import type { PushState } from '../backend/types';
import { renameCooks } from '../game/rules';
import { errText, useKit } from '../kit';
import { Cat } from '../ui/Cat';
import { BellIcon } from '../ui/icons';

const PUSH_TEXT: Record<PushState, string> = {
  on: "On. This phone gets a ping when your partner seals, opens, or calls for help.",
  off: 'Get a ping on this phone when your partner seals an envelope, opens it, or calls the lifeline.',
  blocked: 'Notifications are blocked for this app. Turn them on in your phone settings, then come back.',
  'needs-install': 'On iPhone, add this app to your Home Screen first: tap Share, then "Add to Home Screen". Open it from there and turn notifications on.',
  unsupported: "This browser can't show notifications. Try Chrome on Android, or the Home Screen app on iPhone.",
  'not-configured': 'Notifications aren’t set up for this kitchen yet.',
};

function Notifications() {
  const { duo, say } = useKit();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    duo.pushState().then((s) => { if (live) setState(s); }, () => { if (live) setState('unsupported'); });
    return () => { live = false; };
  }, [duo]);

  async function enable() {
    setBusy(true);
    try {
      const s = await duo.enablePush();
      setState(s);
      if (s === 'on') say("Notifications are on. You'll hear about your envelope.", 'cleo');
    } catch (e) {
      say(errText(e), 'cleo');
    }
    setBusy(false);
  }

  if (!state) return null;
  return (
    <section className="card">
      <div className="row"><BellIcon /><h3 className="grow">Notifications</h3></div>
      <p className="small muted">{PUSH_TEXT[state]}</p>
      {state === 'off' && <button className="btn" type="button" disabled={busy} onClick={enable}>{busy ? 'One moment...' : 'Turn on notifications'}</button>}
    </section>
  );
}

function Invite() {
  const { snap, name, them, say } = useKit();
  const code = snap.inviteCode;
  if (!code) return null;
  async function copy() {
    try {
      await navigator.clipboard.writeText(code!);
      say('Code copied.', 'maple');
    } catch {
      say('Press and hold the code to copy it.', 'maple');
    }
  }
  return (
    <section className="card center">
      <Cat kind="maple" size={64} />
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
      say('Names saved.', 'nellie');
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

export function KitchenScreen() {
  const { duo, snap, me, them, name, go } = useKit();
  const [confirmReset, setConfirmReset] = useState(false);
  const practice = duo.kind === 'practice';

  return (
    <>
      <div className="stack tight">
        <p className="eyebrow">Settings</p>
        <h1>Our kitchen</h1>
      </div>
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
        <>
          <Invite />
          <Notifications />
        </>
      )}
      <Names />
      {!practice && (
        <section className="card">
          <h3>Account</h3>
          <p className="small muted">Signed in as {snap.email ?? 'you'}. You're {name(me)} in this kitchen.</p>
          <button className="btn ghost" type="button" onClick={() => void duo.signOut()}>Sign out</button>
        </section>
      )}
      <p className="small muted" style={{ textAlign: 'center' }}>Duo Kitchens {__APP_VERSION__}</p>
    </>
  );
}
