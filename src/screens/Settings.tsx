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

/** Back to wherever you came from: Home, Groceries or the Cattery, or the kitchen page from the cats. */
export function BackTo() {
  const { go, prev } = useKit();
  const to = prev === 'groceries' || prev === 'cattery' || prev === 'kitchen' || prev === 'settings' ? (prev === 'settings' ? 'kitchen' : prev) : 'home';
  return (
    <button type="button" className="linkish start row" style={{ gap: 4, textDecoration: 'none' }} onClick={() => go(to)}>
      <BackIcon />{to === 'home' ? 'Home' : to === 'groceries' ? 'Groceries' : to === 'cattery' ? 'Cattery' : 'Kitchen'}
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
        options={[['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['evening', 'Evenings']]}
      />
      {prefs.theme === 'evening' && <p className="small muted" style={{ marginTop: -4 }}>Light by day, dark from about sunset to sunrise. It's {dark ? 'dark' : 'light'} now.</p>}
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
      <Seg<'on' | 'off'>
        label="Seasonal outfits for the cats" value={prefs.outfits ? 'on' : 'off'} onChange={(v) => setPrefs({ outfits: v === 'on' })}
        options={[['on', 'On'], ['off', 'Off']]}
      />
      <p className="small muted" style={{ marginTop: -6 }}>A scarf in the fall, a Santa hat in December.</p>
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

/** How to set up "Save to Duo Kitchens" in the iPhone share sheet with a Shortcut. */
function ShareShortcut() {
  const { say } = useKit();
  const [open, setOpen] = useState(false);
  const address = `${location.origin}${location.pathname}?save=`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      say('Copied. Paste it into the Text action.', 'chef');
    } catch {
      say("Couldn't copy it. Press and hold the address to copy it.", 'dice');
    }
  }
  return (
    <section className="card" aria-labelledby="share-h">
      <h3 id="share-h">Save from Instagram or TikTok</h3>
      <p className="small muted">
        Add "Save to Duo Kitchens" to your iPhone's share sheet. Then on any post tap Share, pick it, and the recipe opens in the book
        ready to save, caption and all. Set it up once on each phone; it takes about two minutes.
      </p>
      <button type="button" className="btn ghost small" aria-expanded={open} onClick={() => setOpen(!open)} style={{ alignSelf: 'flex-start' }}>
        {open ? 'Hide the steps' : 'Show me how'}
      </button>
      {open && (
        <div className="stack rise" style={{ gap: 10 }}>
          <ol className="steps-list">
            <li>Open the <b>Shortcuts</b> app and tap <b>+</b>. Name the shortcut <b>Save to Duo Kitchens</b>.</li>
            <li>Tap the <b>ⓘ</b> button and turn on <b>Show in Share Sheet</b>. Tap Done.</li>
            <li>Search for the action <b>URL Encode</b> and add it. It encodes the <b>Shortcut Input</b>.</li>
            <li>Add a <b>Text</b> action. Paste this address into it, then tap just after <b>save=</b> and pick the variable <b>URL Encoded Text</b>:</li>
          </ol>
          <div className="share-address">
            <code>{address}</code>
            <button type="button" className="btn small" onClick={() => void copy()}>Copy</button>
          </div>
          <ol className="steps-list" start={5}>
            <li>Add the action <b>Open URLs</b>. That's it.</li>
            <li>In Instagram tap Share, then <b>Share to...</b>; in TikTok tap Share, then <b>More</b>. Pick <b>Save to Duo Kitchens</b>.</li>
          </ol>
          <p className="small muted">
            The shortcut opens Duo Kitchens in Safari, which keeps its own sign-in. Sign in there once; after that, anything you save shows up
            in the book on both phones.
          </p>
        </div>
      )}
    </section>
  );
}

/** This phone's own settings and your account, on the second half of the kitchen page. */
export function PhoneSettings() {
  const { duo, snap, me, name } = useKit();
  const cloud = duo.kind === 'cloud';
  return (
    <>
      <Appearance />
      {cloud && <ShareShortcut />}
      <div id="staples" className="stack"><Staples /></div>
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
