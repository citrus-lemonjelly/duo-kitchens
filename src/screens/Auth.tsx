// Signed out: sign in, create an account, or reset a password. Each partner has their own account.
import { useState, type FormEvent } from 'react';
import type { Duo } from '../backend/types';
import { errText } from '../kit';
import { Cat, CatRow } from '../ui/Cat';

type Mode = 'in' | 'up' | 'reset';

export function AuthScreen({ duo }: { duo: Duo }) {
  const [mode, setMode] = useState<Mode>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr('');
    setNote('');
    if (!email.trim()) return setErr('Add your email.');
    if (mode !== 'reset' && password.length < 6) return setErr('Use a password with at least 6 characters.');
    setBusy(true);
    try {
      if (mode === 'in') await duo.signIn(email, password);
      else if (mode === 'up') {
        const confirm = await duo.signUp(email, password);
        if (confirm) {
          setNote('Check your email for a confirmation link. Open it on this phone, then sign in here.');
          setMode('in');
        }
      } else {
        await duo.sendReset(email);
        setNote('If that email has an account, a reset link is on its way.');
        setMode('in');
      }
    } catch (e2) {
      setErr(errText(e2));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wrap bare">
      <div className="card">
        <CatRow size={64} />
        <div className="stack">
          <p className="eyebrow">Duo Kitchens</p>
          <h1>{mode === 'up' ? 'Make your account' : mode === 'reset' ? 'Reset your password' : 'Welcome back to the kitchen'}</h1>
          <p className="muted">
            One of you picks a recipe and seals it in an envelope. The other cooks it. Each of you signs in on your own phone.
          </p>
        </div>
        {mode !== 'reset' && (
          <div className="seg" role="group" aria-label="Account">
            <button type="button" aria-pressed={mode === 'in'} onClick={() => { setMode('in'); setErr(''); }}>Sign in</button>
            <button type="button" aria-pressed={mode === 'up'} onClick={() => { setMode('up'); setErr(''); }}>New account</button>
          </div>
        )}
        <form className="stack loose" onSubmit={submit} noValidate>
          <div className="stack">
            <label className="lab" htmlFor="auth-email">Email</label>
            <input className="field" id="auth-email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {mode !== 'reset' && (
            <div className="stack">
              <label className="lab" htmlFor="auth-pw">Password</label>
              <input
                className="field" id="auth-pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'up' ? 'new-password' : 'current-password'}
              />
            </div>
          )}
          {err && <p className="err" role="alert">{err}</p>}
          {note && <p className="ok" role="status">{note}</p>}
          <button className="btn" type="submit" disabled={busy}>
            {busy ? 'One moment...' : mode === 'up' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}
          </button>
        </form>
        <button type="button" className="linkish" onClick={() => { setMode(mode === 'reset' ? 'in' : 'reset'); setErr(''); setNote(''); }}>
          {mode === 'reset' ? 'Back to sign in' : 'Forgot your password?'}
        </button>
      </div>
    </div>
  );
}

export function RecoveryScreen({ duo }: { duo: Duo }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 6) return setErr('Use a password with at least 6 characters.');
    setBusy(true);
    setErr('');
    try {
      await duo.setPassword(password);
    } catch (e2) {
      setErr(errText(e2));
      setBusy(false);
    }
  }

  return (
    <div className="wrap bare">
      <div className="card">
        <Cat kind="maple" size={72} />
        <h1>Choose a new password</h1>
        <form className="stack loose" onSubmit={submit} noValidate>
          <div className="stack">
            <label className="lab" htmlFor="new-pw">New password</label>
            <input className="field" id="new-pw" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save password'}</button>
        </form>
      </div>
    </div>
  );
}
