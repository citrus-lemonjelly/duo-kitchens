// Settings for this phone and account: appearance, notifications, what's new, sign out.
import { useEffect, useState } from 'react';
import type { PushState } from '../backend/types';
import { CHANGELOG, LATEST } from '../changelog';
import { SUGGESTED_STAPLES } from '../game/grocery';
import { errText, useKit } from '../kit';
import { ACCENTS, getPrefs, isDark, setPrefs, usePrefs, type Accent, type Motion, type Theme } from '../prefs';
import { BackIcon, BellIcon, CloseIcon, PlusIcon } from '../ui/icons';

const PUSH_TEXT: Record<PushState, string> = {
  on: 'On. This phone gets a ping when your partner seals, opens, or calls for help.',
  off: 'Get a ping on this phone when your partner seals an envelope, opens it, or calls the lifeline.',
  blocked: 'Notifications are blocked for this app. Turn them on in your phone settings, then come back.',
  'needs-install': 'On iPhone, add this app to your Home Screen first: tap Share, then "Add to Home Screen". Open it from there and turn notifications on.',
  unsupported: "This browser can't show notifications. Try Chrome on Android, or the Home Screen app on iPhone.",
  'not-configured': 'Notifications aren’t set up for this kitchen yet.',
};

/** Things you always have in, shared by the kitchen. The grocery list folds them away. */
function Staples() {
  const { duo, snap, say } = useKit();
  const [text, setText] = useState('');
  const staples = snap.groceries.filter((g) => g.kind === 'staple');
  const have = new Set(staples.map((g) => g.text.toLowerCase()));
  const ideas = SUGGESTED_STAPLES.filter((x) => !have.has(x));
  const act = (p: Promise<unknown>) => p.catch((e) => say(errText(e), 'dice'));

  async function add(t: string) {
    if (!t.trim()) return;
    await act(duo.addGrocery({ kind: 'staple', text: t.trim().toLowerCase() }));
    setText('');
  }

  return (
    <section className="card" aria-labelledby="staples-h">
      <h3 id="staples-h">Pantry staples</h3>
      <p className="small muted">Things you always have in. The grocery list ticks them off and folds them into one line, for both of you.</p>
      {staples.length > 0 && (
        <ul className="staples" aria-label="Your staples">
          {staples.map((g) => (
            <li key={g.id} className="tag">
              {g.text}
              <button type="button" className="tag-x" aria-label={`Remove ${g.text}`} onClick={() => void act(duo.removeGrocery(g.id))}><CloseIcon /></button>
            </li>
          ))}
        </ul>
      )}
      {ideas.length > 0 && (
        <div className="staples" aria-label="Ideas">
          {ideas.map((x) => <button key={x} type="button" className="tag idea" onClick={() => void add(x)}>+ {x}</button>)}
        </div>
      )}
      <form className="row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); void add(text); }}>
        <label className="vh" htmlFor="staple-new">Add a staple</label>
        <input id="staple-new" className="field grow" maxLength={60} autoComplete="off" placeholder="Rice, honey..." value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="btn small" disabled={!text.trim()}><PlusIcon />Add</button>
      </form>
    </section>
  );
}

/** Back to Home or the Kitchen, whichever you came from. */
export function BackTo() {
  const { go, prev } = useKit();
  const to = prev === 'home' || prev === 'groceries' ? prev : 'kitchen';
  return (
    <button type="button" className="linkish start row" style={{ gap: 4, textDecoration: 'none' }} onClick={() => go(to)}>
      <BackIcon />{to === 'home' ? 'Home' : to === 'groceries' ? 'Groceries' : 'Kitchen'}
    </button>
  );
}

function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  return (
    <div className="stack">
      <span className="lab">{label}</span>
      <div className="seg" role="group" aria-label={label}>
        {options.map(([v, text]) => (
          <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{text}</button>
        ))}
      </div>
    </div>
  );
}

function Appearance() {
  const prefs = usePrefs();
  const dark = isDark(prefs);
  return (
    <section className="card">
      <h3>Appearance</h3>
      <p className="small muted">Just for this phone.</p>
      <Seg<Theme>
        label="Theme" value={prefs.theme} onChange={(theme) => setPrefs({ theme })}
        options={[['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']]}
      />
      <div className="stack">
        <span className="lab">Accent colour</span>
        <div className="swatches" role="group" aria-label="Accent colour">
          {(Object.keys(ACCENTS) as Accent[]).map((a) => (
            <button
              key={a} type="button" className="swatch" aria-pressed={prefs.accent === a} aria-label={ACCENTS[a].label} title={ACCENTS[a].label}
              style={{ background: ACCENTS[a][dark ? 'dark' : 'light'].accent }}
              onClick={() => setPrefs({ accent: a })}
            />
          ))}
        </div>
      </div>
      <Seg<Motion>
        label="Animations" value={prefs.motion} onChange={(motion) => setPrefs({ motion })}
        options={[['full', 'Full'], ['reduced', 'Calm']]}
      />
    </section>
  );
}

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
      if (s === 'on') say("Notifications are on. You'll hear about your envelope.", 'chef');
    } catch (e) {
      say(errText(e), 'chef');
    }
    setBusy(false);
  }

  if (!state) return null;
  return (
    <section className="card">
      <div className="row"><BellIcon /><h3 className="grow">Notifications</h3></div>
      <p className="small muted">{PUSH_TEXT[state]}</p>
      {state === 'off' && <button className="btn" type="button" disabled={busy} onClick={enable}>{busy ? 'One moment...' : 'Turn on notifications'}</button>}
      {state === 'on' && <Reminders />}
    </section>
  );
}

/** Weekly reminders on this phone: Thursday evening if it's your pick, Friday morning for a shared shopping list. */
function Reminders() {
  const { duo, say } = useKit();
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    duo.reminders().then((v) => { if (live) setOn(v); }, () => {});
    return () => { live = false; };
  }, [duo]);

  async function change(next: boolean) {
    setBusy(true);
    setOn(next);
    try {
      await duo.setReminders(next);
    } catch (e) {
      setOn(!next);
      say(errText(e), 'chef');
    }
    setBusy(false);
  }

  if (on === null) return null;
  return (
    <label className="switch-row">
      <span className="grow stack tight">
        <strong>Weekly reminders</strong>
        <span className="small muted">Thursday at 6pm if it's your turn to pick, and Friday at 9am when a shopping list is shared with you.</span>
      </span>
      <input type="checkbox" role="switch" className="switch" checked={on} disabled={busy} onChange={(e) => void change(e.target.checked)} />
    </label>
  );
}

function WhatsNew() {
  const [first, ...older] = CHANGELOG;
  // Opening Settings counts as having seen the latest notes.
  useEffect(() => {
    if (getPrefs().seenVersion !== LATEST) setPrefs({ seenVersion: LATEST });
  }, []);
  const release = (r: (typeof CHANGELOG)[number]) => (
    <div className="release" key={r.version}>
      <p className="small muted"><strong>Version {r.version}</strong> · {r.date}</p>
      <ul className="small">{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>
    </div>
  );
  return (
    <section className="card">
      <h3>What's new</h3>
      {first && release(first)}
      {older.length > 0 && (
        <details>
          <summary>Earlier versions</summary>
          <div className="stack loose">{older.map(release)}</div>
        </details>
      )}
    </section>
  );
}

export function SettingsScreen() {
  const { duo, snap, me, name } = useKit();
  const cloud = duo.kind === 'cloud';
  return (
    <>
      <div className="stack tight">
        <BackTo />
        <h1>Settings</h1>
      </div>
      <Appearance />
      <Staples />
      {cloud && <Notifications />}
      <WhatsNew />
      {cloud && (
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
