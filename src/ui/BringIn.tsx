// "Bring the recipe in": for a stamp that only kept a link (or nothing), read the recipe into the
// app and save it to the stamp, so the recipe book has it next time. Recipe sites go through the
// importer; for video posts, paste the caption and it's sorted into ingredients and steps.
import { useState } from 'react';
import { CaptionOnly, isVideoLink, readsCaption, sortCaption, CAPTION_MAX } from '../game/caption';
import { linkIn } from '../game/finders';
import type { RecipeCard } from '../game/types';
import { errText, useKit } from '../kit';

const withScheme = (s: string) => (/^https?:\/\//i.test(s) ? s : `https://${s}`);

/** `id` names the form's fields; `save` stores the recipe on the stamp or the saved recipe. */
export function BringIn({ id: owner, link, save: store }: { id: string; link: string; save: (link: string, card: RecipeCard) => Promise<void> }) {
  const { duo, say } = useKit();
  const isUrl = /^https?:\/\/\S+$/.test(link);
  const video = isUrl && isVideoLink(link);
  const notes = !isUrl && link.trim().length > 0;
  // A recipe site gets one tap; a video post or a failed import asks for the caption.
  const [paste, setPaste] = useState(!isUrl && !notes);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function save(nextLink: string, card: RecipeCard) {
    await store(nextLink, card);
    say('The recipe is in the book now.', 'chef');
  }

  async function fromSite(url: string) {
    setBusy(true);
    setErr('');
    try {
      const { title: _title, ...card } = await duo.importRecipe(withScheme(url));
      await save(url, card);
    } catch (e) {
      if (e instanceof CaptionOnly) {
        setText(e.caption.slice(0, CAPTION_MAX));
        setErr(errText(e));
      } else {
        setErr(`${errText(e)} You can paste the recipe text instead.`);
      }
      setPaste(true);
    }
    setBusy(false);
  }

  async function fromText(raw: string) {
    const t = raw.trim();
    if (!t) return setErr('Paste the caption or the recipe text first.');
    // Pasting just a recipe link into the box works too.
    const only = linkIn(t);
    if (only && t.replace(only, '').trim().length < 8 && !isVideoLink(only)) return fromSite(only);
    const sorted = sortCaption(t, isUrl ? link : '');
    if (!sorted) return setErr("Couldn't spot ingredients or steps in that. Try copying the whole caption.");
    setBusy(true);
    setErr('');
    try {
      await save(isUrl ? link : only ?? link, sorted.card);
      setText('');
    } catch (e) {
      setErr(errText(e));
    }
    setBusy(false);
  }

  if (notes && !paste) {
    return (
      <div className="bring-in">
        <button type="button" className="btn small" disabled={busy} onClick={() => void fromText(link)}>{busy ? 'Sorting...' : 'Turn these notes into a recipe'}</button>
        {err && <p className="small err" role="alert">{err}</p>}
      </div>
    );
  }

  if (isUrl && !video && !paste) {
    return (
      <div className="bring-in">
        <span className="small muted">Only the link was saved for this one.</span>
        <button type="button" className="btn small" disabled={busy} onClick={() => void fromSite(link)}>{busy ? 'Reading the recipe...' : 'Bring the recipe in'}</button>
        <button type="button" className="linkish start" onClick={() => setPaste(true)}>Or paste the recipe text</button>
        {err && <p className="small err" role="alert">{err}</p>}
      </div>
    );
  }

  if (!paste && readsCaption(link)) {
    return (
      <div className="bring-in">
        <span className="small muted">Want the ingredients and steps here too? The post's caption can come right in.</span>
        <button type="button" className="btn small" disabled={busy} onClick={() => void fromSite(link)}>{busy ? 'Reading the caption...' : 'Bring the caption in'}</button>
        <button type="button" className="linkish start" onClick={() => setPaste(true)}>Or paste it yourself</button>
        {err && <p className="small err" role="alert">{err}</p>}
      </div>
    );
  }

  if (!paste) {
    return (
      <div className="bring-in">
        <span className="small muted">Want the ingredients and steps here too? Copy the post's caption and paste it in.</span>
        <button type="button" className="btn ghost small" onClick={() => setPaste(true)}>Paste the caption</button>
      </div>
    );
  }

  const id = `bring-${owner}`;
  return (
    <div className="bring-in">
      <label className="lab" htmlFor={id}>
        {video ? "Paste the post's caption" : isUrl ? 'Paste the recipe text' : 'Paste a recipe link, a caption, or the recipe text'}
      </label>
      <textarea
        id={id} className="field caption-box" maxLength={CAPTION_MAX} value={text} onChange={(e) => setText(e.target.value)}
        placeholder={'Ingredients:\n2 eggs\n...\n\nMethod:\n1. ...'}
      />
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn small" disabled={busy} onClick={() => void fromText(text)}>{busy ? 'Saving...' : 'Save it to the book'}</button>
        {(isUrl || notes) && <button type="button" className="linkish" onClick={() => { setPaste(false); setErr(''); }}>Cancel</button>}
      </div>
      {err && <p className="small err" role="alert">{err}</p>}
    </div>
  );
}
