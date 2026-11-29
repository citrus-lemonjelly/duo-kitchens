// Signed in but no kitchen yet: start one (and get a code for your partner) or join theirs.
import { useState, type FormEvent } from 'react';
import type { Duo } from '../backend/types';
import type { Slot } from '../game/types';
import { errText } from '../kit';
import { Cat } from '../ui/Cat';

export function SetupScreen({ duo, email }: { duo: Duo; email: string | null }) {
  const practice = duo.kind === 'practice';
  const [mode, setMode] = useState<'start' | 'join'>('start');
  const [mine, setMine] = useState('');
  const [theirs, setTheirs] = useState('');
  const [first, setFirst] = useState<Slot>('b');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr('');
    if (mode === 'start' && (!mine.trim() || !theirs.trim())) return setErr('Add both names to start.');
    if (mode === 'join' && code.replace(/[^a-z0-9]/gi, '').length !== 6) return setErr('The code has 6 letters and numbers.');
    setBusy(true);
    try {
      if (mode === 'start') await duo.createKitchen(mine, theirs, first);
      else await duo.joinKitchen(code);
    } catch (e2) {
      setErr(errText(e2));
      setBusy(false);
    }
  }

  return (
    <div className="wrap bare">
      {practice && <div className="banner">Practice mode. Everything stays on this device. Pass the phone back and forth to play.</div>}
      <div className="card">
        <div className="cats">
          <Cat kind="nellie" size={64} />
          <Cat kind="cleo" size={64} hat />
          <Cat kind="maple" size={64} />
        </div>
        <div className="stack">
          <h1>Set up your kitchen</h1>
          <p className="muted">
            Two cooks, one envelope. One of you picks the recipe, the other cooks it, and you switch every weekend.
          </p>
        </div>
        {!practice && (
          <div className="seg" role="group" aria-label="Kitchen">
            <button type="button" aria-pressed={mode === 'start'} onClick={() => { setMode('start'); setErr(''); }}>Start a kitchen</button>
            <button type="button" aria-pressed={mode === 'join'} onClick={() => { setMode('join'); setErr(''); }}>I have a code</button>
          </div>
        )}
        <form className="stack loose" onSubmit={submit} noValidate>
          {mode === 'start' ? (
            <>
              <div className="stack">
                <label className="lab" htmlFor="setup-me">{practice ? 'First cook' : 'Your name'}</label>
                <input className="field" id="setup-me" maxLength={24} autoComplete="given-name" value={mine} onChange={(e) => setMine(e.target.value)} />
              </div>
              <div className="stack">
                <label className="lab" htmlFor="setup-them">{practice ? 'Second cook' : "Your partner's name"}</label>
                <input className="field" id="setup-them" maxLength={24} autoComplete="off" value={theirs} onChange={(e) => setTheirs(e.target.value)} />
              </div>
              <fieldset>
                <legend>Who picks first?</legend>
                <label className="radio">
                  <input type="radio" name="first" checked={first === 'b'} onChange={() => setFirst('b')} />
                  {theirs.trim() ? `${theirs.trim()} picks` : practice ? 'Second cook picks' : 'My partner picks'}
                </label>
                <label className="radio">
                  <input type="radio" name="first" checked={first === 'a'} onChange={() => setFirst('a')} />
                  {practice ? (mine.trim() ? `${mine.trim()} picks` : 'First cook picks') : 'I pick'}
                </label>
              </fieldset>
            </>
          ) : (
            <div className="stack">
              <label className="lab" htmlFor="setup-code">Kitchen code from your partner</label>
              <input
                className="field code" id="setup-code" maxLength={8} autoComplete="off" autoCapitalize="characters" spellCheck={false}
                value={code} onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
            </div>
          )}
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn" type="submit" disabled={busy}>
            {busy ? 'One moment...' : mode === 'start' ? 'Start cooking' : 'Join the kitchen'}
          </button>
        </form>
      </div>
      {!practice && (
        <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
          <span className="small muted">{email ? `Signed in as ${email}` : ''}</span>
          <button type="button" className="linkish" onClick={() => void duo.signOut()}>Sign out</button>
        </div>
      )}
    </div>
  );
}
