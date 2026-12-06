// Bringing a recipe in: one box for a recipe page's link, an Instagram or TikTok link, or a pasted
// caption. Used by "Add a recipe" in the book and by the envelope. What comes in can be checked over
// line by line; when the sorting had to guess, that opens by itself.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CAPTION_MAX, CaptionOnly, isVideoLink, readsCaption, sortCaption } from '../game/caption';
import { linkIn } from '../game/finders';
import { ingredientCount } from '../game/grocery';
import { LIMITS } from '../game/rules';
import { moveLine, patchCard, type CardPatch, type ListKind } from '../game/tidy';
import type { RecipeCard } from '../game/types';
import { errText, useKit } from '../kit';
import { LineEditor } from './LineEditor';

const withScheme = (s: string) => (/^https?:\/\//i.test(s) ? s : `https://${s}`);

/** What came in: a recipe and its link, or only a link (a video with no caption to read). */
export interface Brought { title: string; link: string; card: RecipeCard | null }

export function ImportBox({ id, card, link, onBrought, onCard, keepsLink, label, initial, children }: {
  /** Names the box's fields. */
  id: string;
  card: RecipeCard | null;
  /** The link known so far, kept with a caption pasted after it. */
  link: string;
  onBrought: (b: Brought) => void;
  /** A fix made while checking it over, or Remove (null). */
  onCard: (card: RecipeCard | null) => void;
  /** Said after a page that wouldn't come in: what happens to its link. */
  keepsLink: string;
  label: ReactNode;
  /** Text shared in from another app: read straight away. */
  initial?: string;
  /** Shown under the box while there's no recipe yet, like the recipe sites to search. */
  children?: ReactNode;
}) {
  const { duo } = useKit();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [hint, setHint] = useState('');
  const [check, setCheck] = useState(false);
  const [unsure, setUnsure] = useState(false);
  const canPaste = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText;

  function got(b: Brought, guessed = false) {
    onBrought(b);
    setText('');
    setErr('');
    setUnsure(guessed);
    setCheck(guessed);
  }

  async function fromLink(found: string) {
    setBusy(true);
    try {
      const { title, unsure: guessed, ...c } = await duo.importRecipe(withScheme(found));
      got({ title, link: found, card: c }, !!guessed);
    } catch (e) {
      if (e instanceof CaptionOnly) {
        // The caption came in but had nothing to sort: show it, to finish by hand.
        setText(e.caption.slice(0, CAPTION_MAX));
        onBrought({ title: '', link: found, card: null });
        setHint(errText(e));
      } else if (readsCaption(withScheme(found))) {
        setText('');
        onBrought({ title: '', link: found, card: null });
        setHint("Got the video, but couldn't read its caption. Paste the caption too if you'd like the ingredients and steps here.");
      } else {
        onBrought({ title: '', link: found, card: null });
        setErr(`${errText(e)} ${keepsLink}`);
      }
    }
    setBusy(false);
  }

  async function read(from = text) {
    const t = from.trim();
    if (!t) return setErr('Paste a recipe link or a caption first.');
    if (busy) return;
    setErr('');
    setHint('');
    // Shared text often wraps the link in words: "Check out Pad Thai on Tasty! https://..."
    const found = linkIn(t);
    const justLink = !!found && t.replace(found, '').trim().length < 8;
    if (justLink && isVideoLink(found!) && !readsCaption(withScheme(found!))) {
      setText('');
      onBrought({ title: '', link: found!, card: null });
      setHint("Got the video. Paste its caption too if you'd like the ingredients and steps here.");
      return;
    }
    if (justLink) return fromLink(found!);
    // The link typed in before (the envelope's link box can hold notes instead).
    const known = /^\S+\.\S+$/.test(link.trim()) ? link.trim() : '';
    const sorted = sortCaption(t, found ?? (known ? withScheme(known) : ''));
    if (!sorted) return setErr("Couldn't spot ingredients or steps in that. Try copying the whole caption. If the recipe is only in the video, write it in the notes.");
    got({ title: sorted.title, link: found ?? known, card: sorted.card }, sorted.unsure);
  }

  // Shared in from another app: read it straight away.
  const started = useRef(false);
  useEffect(() => {
    if (!initial || started.current) return;
    started.current = true;
    setText(initial.slice(0, CAPTION_MAX));
    void read(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  // iPhones ask "Paste?" the first time; that tap counts as the go-ahead.
  async function paste() {
    setErr('');
    try {
      const t = await navigator.clipboard.readText();
      setText(t.slice(0, CAPTION_MAX));
      await read(t);
    } catch {
      setErr("Couldn't read what you copied. Press and hold in the box and tap Paste.");
    }
  }

  if (card) {
    const fix = (patch: CardPatch) => onCard(patchCard(card, patch));
    const moveTo = (from: ListKind) => {
      const to = from === 'ingredients' ? 'steps' : 'ingredients';
      return { to, full: card[to].length >= LIMITS.cardItems, go: (line: string, rest: string[]) => fix(moveLine(card, from, line, rest)) } as const;
    };
    const facts = [
      card.minutes ? `${card.minutes} min` : '',
      card.serves ? `serves ${card.serves}` : '',
      `${ingredientCount(card.ingredients)} ingredients`,
      `${card.steps.length} steps`,
      card.notes?.length ? `${card.notes.length} ${card.notes.length === 1 ? 'tip' : 'tips'} in the notes` : '',
    ].filter(Boolean).join(' · ');
    return (
      <div className="stack" style={{ gap: 8 }}>
        <div className="imported rise">
          <span className="grow stack tight">
            <strong>Imported{card.site ? ` from ${card.site}` : ''}</strong>
            <span className="small muted">{facts}</span>
            <button type="button" className="linkish start" aria-expanded={check} onClick={() => setCheck(!check)}>{check ? 'Done checking' : 'Check it over'}</button>
          </span>
          <button type="button" className="linkish" onClick={() => { setCheck(false); setUnsure(false); onCard(null); }}>Remove</button>
        </div>
        {check && (
          <div className="stack tight import-check">
            {unsure && <p className="small guess-note">The caption had no clear Ingredients and Method headings, so some of this is a guess. Tap a line to fix it, or to move it to the other list.</p>}
            <span className="lab">Ingredients</span>
            <LineEditor kind="ingredients" lines={card.ingredients} onChange={(l) => fix({ ingredients: l })} moveTo={moveTo('ingredients')} />
            <span className="lab">Steps</span>
            <LineEditor kind="steps" lines={card.steps} onChange={(l) => fix({ steps: l })} moveTo={moveTo('steps')} />
            {!!card.notes?.length && (
              <>
                <span className="lab">Notes</span>
                <LineEditor kind="notes" lines={card.notes} onChange={(l) => fix({ notes: l })} />
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  const box = `${id}-paste`;
  return (
    <div className="stack" style={{ gap: 8 }}>
      <label className="lab" htmlFor={box}>{label}</label>
      <textarea
        id={box} className="field caption-box import-box" maxLength={CAPTION_MAX} value={text}
        placeholder="Paste a recipe page link, an Instagram or TikTok link, or a caption"
        onChange={(e) => { setText(e.target.value); setErr(''); }} aria-describedby={err ? `${id}-err` : undefined}
      />
      <div className="row" style={{ gap: 8 }}>
        {canPaste && <button type="button" className="btn ghost small" disabled={busy} onClick={() => void paste()}>Paste</button>}
        <button type="button" className="btn small" disabled={busy} onClick={() => void read()}>{busy ? 'Reading...' : 'Read it'}</button>
      </div>
      {hint && <p className="small muted">{hint}</p>}
      {err && <p className="small err" id={`${id}-err`} role="alert">{err}</p>}
      {children}
    </div>
  );
}
