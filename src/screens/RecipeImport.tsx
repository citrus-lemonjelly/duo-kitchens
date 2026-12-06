// "Import a recipe" on the Seal screen: from a recipe website's link, or from a pasted
// Instagram/TikTok caption. The "?" explains how each one works. Dinners of this cuisine
// from the passport are offered first, best rated first, to cook again.
import { useState, type KeyboardEvent } from 'react';
import { dishKey } from '../game/book';
import { CAPTION_MAX, CaptionOnly, readsCaption, sortCaption } from '../game/caption';
import { coursesOf, isDinner } from '../game/courses';
import { findersFor, linkIn } from '../game/finders';
import { LIMITS, other } from '../game/rules';
import { patchCard, type CardPatch } from '../game/tidy';
import { errText, useKit } from '../kit';
import type { Entry } from '../game/types';
import { Paw } from '../ui/icons';
import { LineEditor } from '../ui/LineEditor';

type Mode = 'link' | 'caption';

const withScheme = (s: string) => (/^https?:\/\//i.test(s) ? s : `https://${s}`);

/** Past dinners of this cuisine worth cooking again: one per recipe, best rated, then newest. */
function madeBefore(entries: Entry[], cuisine: string): Entry[] {
  const c = cuisine.trim().toLowerCase();
  if (!c) return [];
  const seen = new Set<string>();
  return entries
    .filter((e) => e.cuisine.trim().toLowerCase() === c && e.recipe.trim())
    .sort((x, y) => (y.rating ?? 0) - (x.rating ?? 0) || (x.cookedAt < y.cookedAt ? 1 : -1))
    .filter((e) => {
      const k = e.recipe.trim().toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 3);
}

export function RecipeImport() {
  const { duo, me, name, draft, seal, setSeal, snap } = useKit();
  const [mode, setMode] = useState<Mode>('link');
  const [url, setUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [postLink, setPostLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [help, setHelp] = useState(false);
  const [check, setCheck] = useState(false);
  const card = seal.card;
  /** A fix made while checking it over. Emptying both lists takes the recipe out. */
  const fix = (patch: CardPatch) => setSeal({ ...seal, card: patchCard(card, patch) });
  const finders = findersFor(draft.cuisine ?? '');
  const canPaste = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText;
  const before = madeBefore(snap.entries, draft.cuisine ?? '');
  // Saved recipes of this cuisine that haven't been cooked yet.
  const cuisineKey = (draft.cuisine ?? '').trim().toLowerCase();
  const toTry = cuisineKey
    ? snap.saved
      .filter((r) => r.cuisine.trim().toLowerCase() === cuisineKey)
      .filter((r) => isDinner(coursesOf(snap.tags, dishKey(r.cuisine, r.recipe), false)))
      .filter((r) => !snap.entries.some((e) => e.cuisine.trim().toLowerCase() === cuisineKey && e.recipe.trim().toLowerCase() === r.recipe.trim().toLowerCase()))
      .slice(0, 4)
    : [];

  function again(e: Pick<Entry, 'recipe' | 'link' | 'card'>) {
    setErr('');
    setSeal({ ...seal, recipe: e.recipe, link: e.link || seal.link, card: e.card, shareList: false });
  }

  function fill(title: string, link: string, next: NonNullable<typeof card>) {
    setSeal({
      ...seal,
      recipe: seal.recipe.trim() ? seal.recipe : title,
      link: seal.link.trim() || !link ? seal.link : link,
      card: next,
    });
  }

  async function importLink(from = url) {
    const text = from.trim();
    if (!text) {
      setErr('Paste the link to a recipe page first.');
      return;
    }
    // Shared text often wraps the link in words: "Check out Pad Thai on Tasty! https://..."
    const link = linkIn(text) ?? text;
    if (link !== from) setUrl(link);
    if (busy) return;
    setBusy(true);
    setErr('');
    try {
      const { title, ...rest } = await duo.importRecipe(withScheme(link));
      fill(title, link, rest);
      setUrl('');
      setCaption('');
      setPostLink('');
    } catch (e) {
      if (e instanceof CaptionOnly) {
        // Show the caption so it can be finished by hand.
        setMode('caption');
        setCaption(e.caption.slice(0, CAPTION_MAX));
        setPostLink(link);
        setUrl('');
      }
      setErr(errText(e));
    }
    setBusy(false);
  }

  // iPhones ask "Paste?" the first time; that tap counts as the go-ahead.
  async function pasteAndImport() {
    setErr('');
    let text = '';
    try {
      text = await navigator.clipboard.readText();
    } catch {
      setErr("Couldn't read what you copied. Press and hold in the box, tap Paste, then Import.");
      return;
    }
    if (!linkIn(text)) {
      setErr("What you copied isn't a link. In the recipe page, tap the share button, then Copy, and try again.");
      return;
    }
    await importLink(text);
  }

  function importCaption() {
    const link = postLink.trim() ? withScheme(postLink.trim()) : '';
    if (!caption.trim()) {
      // An Instagram post's caption can come in from its link alone.
      if (readsCaption(link)) return void importLink(link);
      setErr('Paste the caption first.');
      return;
    }
    const sorted = sortCaption(caption, link);
    if (!sorted) {
      setErr("Couldn't spot any ingredients or steps in that caption. If the recipe is only in the video, write it in the notes.");
      return;
    }
    setErr('');
    fill(sorted.title, link, sorted.card);
    setCaption('');
    setPostLink('');
  }

  // Enter in the link box imports; it mustn't seal the envelope.
  function onKey(e: KeyboardEvent<HTMLInputElement>, go: () => void) {
    if (e.key === 'Enter') {
      e.preventDefault();
      go();
    }
  }

  function switchTo(m: Mode) {
    setMode(m);
    setErr('');
  }

  const facts = card
    ? [
        card.minutes ? `${card.minutes} min` : '',
        card.serves ? `serves ${card.serves}` : '',
        `${card.ingredients.length} ingredients`,
        `${card.steps.length} steps`,
        card.notes?.length ? `${card.notes.length} ${card.notes.length === 1 ? 'tip' : 'tips'} in the notes` : '',
      ].filter(Boolean).join(' · ')
    : '';

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="lab-row">
        <span className="lab" id="import-lab">Import a recipe</span>
        <button
          type="button" className="help" aria-expanded={help} aria-controls="import-help"
          aria-label={help ? 'Hide how importing works' : 'How importing works'} onClick={() => setHelp(!help)}
        >
          <span aria-hidden="true">?</span>
        </button>
      </div>
      {help && (
        <div className="help-note rise" id="import-help">
          <p><strong>From a link</strong> is for recipe websites. Paste the page's link and tap Import. Most recipe sites publish their recipes in a standard format for search engines, and Duo Kitchens reads that: the name, time, servings, ingredients and steps. A few sites block it.</p>
          <p>Not sure what to make? The links under the box search a few recipe sites for {draft.cuisine ?? 'your cuisine'}. They open in a browser window. When you find a recipe you like, tap that window's share button (the square with an arrow), then Copy. Tap Done to come back, then tap Paste here and the recipe comes in.</p>
          <p><strong>Instagram and TikTok posts</strong> come in from the link alone: paste the post's link and Duo Kitchens reads its caption and sorts it into ingredients and steps. {name(other(me))} gets a button to watch the video too.</p>
          <p><strong>Paste a caption</strong> is for everything else, like YouTube, or a post that won't come in: copy the caption and paste it in, with the post's link if you have it.</p>
          <p>{name(other(me))} sees it all on cook night, once the envelope is open, with a checklist for the ingredients. If the recipe is only in the video, write it in the notes.</p>
        </div>
      )}
      {card ? (
        <div className="stack" style={{ gap: 8 }}>
          <div className="imported rise">
            <span className="grow stack tight">
              <strong>Imported{card.site ? ` from ${card.site}` : ''}</strong>
              <span className="small muted">{facts}</span>
              <button type="button" className="linkish start" aria-expanded={check} onClick={() => setCheck(!check)}>{check ? 'Done checking' : 'Check it over'}</button>
            </span>
            <button type="button" className="linkish" onClick={() => { setCheck(false); setSeal({ ...seal, card: null }); }}>Remove</button>
          </div>
          {check && (
            <div className="stack tight import-check">
              <span className="lab">Ingredients</span>
              <LineEditor kind="ingredients" lines={card.ingredients} onChange={(l) => fix({ ingredients: l })} />
              <span className="lab">Steps</span>
              <LineEditor kind="steps" lines={card.steps} onChange={(l) => fix({ steps: l })} />
              {!!card.notes?.length && (
                <>
                  <span className="lab">Notes</span>
                  <LineEditor kind="notes" lines={card.notes} onChange={(l) => fix({ notes: l })} />
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          {before.length > 0 && (
            <div className="finders">
              <span className="small" id="before-lab">You've made {draft.cuisine} before. Cook one again?</span>
              <div className="finder-row" role="group" aria-labelledby="before-lab">
                {before.map((e) => (
                  <button key={e.id} type="button" className="finder again" onClick={() => again(e)}>
                    {e.recipe}
                    {e.rating ? <span className="rated" aria-label={`, ${e.rating} paws`}><Paw size={14} color="currentColor" />{e.rating}</span> : null}
                  </button>
                ))}
              </div>
            </div>
          )}
          {toTry.length > 0 && (
            <div className="finders">
              <span className="small" id="try-lab">From your Want to try shelf:</span>
              <div className="finder-row" role="group" aria-labelledby="try-lab">
                {toTry.map((r) => (
                  <button key={r.id} type="button" className="finder again" onClick={() => again(r)}>{r.recipe}</button>
                ))}
              </div>
            </div>
          )}
          <div className="seg" role="group" aria-labelledby="import-lab">
            <button type="button" aria-pressed={mode === 'link'} onClick={() => switchTo('link')}>From a link</button>
            <button type="button" aria-pressed={mode === 'caption'} onClick={() => switchTo('caption')}>Paste a caption</button>
          </div>
          {mode === 'link' ? (
            <div className="import-row">
              <label className="vh" htmlFor="import-url">Recipe page link</label>
              <input
                className="field" id="import-url" type="url" inputMode="url" autoComplete="off" placeholder="https://..."
                value={url} maxLength={600} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => onKey(e, () => void importLink())}
                aria-describedby={err ? 'import-err' : undefined}
              />
              {!url.trim() && canPaste ? (
                <button className="btn small" type="button" disabled={busy} onClick={() => void pasteAndImport()}>{busy ? 'Reading...' : 'Paste'}</button>
              ) : (
                <button className="btn small" type="button" disabled={busy} onClick={() => void importLink()}>{busy ? 'Reading...' : 'Import'}</button>
              )}
            </div>
          ) : null}
          {mode === 'link' && finders.length > 0 && (
            <div className="finders">
              <span className="small" id="finders-lab">Need ideas? Find {draft.cuisine} recipes on:</span>
              <div className="finder-row" role="group" aria-labelledby="finders-lab">
                {finders.map((f) => (
                  <a key={f.name} className="finder" href={f.url} target="_blank" rel="noopener noreferrer">{f.name}</a>
                ))}
              </div>
              <span className="small muted">Found one? Tap the share button (the square with an arrow), then Copy. Come back here and tap {canPaste ? 'Paste' : 'Import'}.</span>
            </div>
          )}
          {mode === 'caption' && (
            <div className="stack" style={{ gap: 8 }}>
              <label className="vh" htmlFor="import-caption">Caption</label>
              <textarea
                className="field caption-box" id="import-caption" maxLength={CAPTION_MAX}
                placeholder={'Paste the whole caption here, ingredients and steps included'}
                value={caption} onChange={(e) => { setCaption(e.target.value); setErr(''); }}
                aria-describedby={err ? 'import-err' : undefined}
              />
              <label className="vh" htmlFor="import-post">Link to the post (optional)</label>
              <input
                className="field" id="import-post" type="url" inputMode="url" autoComplete="off" placeholder="Link to the post (optional)"
                value={postLink} maxLength={LIMITS.link} onChange={(e) => setPostLink(e.target.value)} onKeyDown={(e) => onKey(e, importCaption)}
              />
              <button className="btn small" type="button" disabled={busy} onClick={importCaption}>{busy ? 'Reading...' : 'Sort it'}</button>
              {!caption.trim() && <span className="small muted">Instagram or TikTok? Just paste the post's link and tap Sort it. The caption comes in by itself.</span>}
            </div>
          )}
        </>
      )}
      {err && <p className="err" id="import-err" role="alert">{err}</p>}
    </div>
  );
}
