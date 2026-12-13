// "Import a recipe" on the Seal screen: one box for a recipe website's link, an Instagram or TikTok
// link, or a pasted caption. The "?" explains how each one works. Dinners of this cuisine
// from the passport are offered first, best rated first, to cook again.
import { useMemo, useState } from 'react';
import { buildBook, dishKey, findTwin } from '../game/book';
import { coursesOf, isDinner } from '../game/courses';
import { findersFor } from '../game/finders';
import { LIMITS, other } from '../game/rules';
import { useKit } from '../kit';
import { sameRecipe } from '../resort';
import type { Entry } from '../game/types';
import { Paw } from '../ui/icons';
import { ImportBox, type Brought } from '../ui/ImportBox';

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
  const { me, name, draft, seal, setSeal, snap } = useKit();
  const [help, setHelp] = useState(false);
  const card = seal.card;
  const finders = findersFor(draft.cuisine ?? '');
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

  // A recipe brought in that's already in the book, maybe with your fixes: offer the book's copy.
  const book = useMemo(() => buildBook(snap.entries, snap.saved, snap.tags), [snap.entries, snap.saved, snap.tags]);
  const twin = card ? findTwin(book, seal.link, seal.recipe) : null;
  const useTwin = !!twin?.card && !sameRecipe(twin.card, card!);

  function again(e: Pick<Entry, 'recipe' | 'link' | 'card'>) {
    setSeal({ ...seal, recipe: e.recipe, link: e.link || seal.link, card: e.card, shareList: false });
  }

  function brought(b: Brought) {
    setSeal({
      ...seal,
      recipe: seal.recipe.trim() || !b.card ? seal.recipe : b.title.slice(0, LIMITS.recipe),
      link: seal.link.trim() || !b.link ? seal.link : b.link,
      card: b.card ?? seal.card,
    });
  }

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
          <p><strong>Recipe websites:</strong> paste the page's link and tap Read it. Most recipe sites publish their recipes in a standard format for search engines, and Duo Kitchens reads that: the name, time, servings, ingredients and steps. A few sites block it.</p>
          <p>Not sure what to make? The links under the box search a few recipe sites for {draft.cuisine ?? 'your cuisine'}. They open in a browser window. When you find a recipe you like, tap that window's share button (the square with an arrow), then Copy. Tap Done to come back, then tap Paste here and the recipe comes in.</p>
          <p><strong>Instagram and TikTok posts</strong> come in from the link alone: Duo Kitchens reads the caption and sorts it into ingredients and steps. {name(other(me))} gets a button to watch the video too. If the caption had no clear headings, Check it over opens by itself: tap a line to fix it or move it to the other list.</p>
          <p><strong>Anything else</strong>, like YouTube, or a post that won't come in: copy the caption and paste it in the same box.</p>
          <p>{name(other(me))} sees it all on cook night, once the envelope is open, with a checklist for the ingredients. If the recipe is only in the video, write it in the notes.</p>
        </div>
      )}
      {!card && before.length > 0 && (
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
      {!card && toTry.length > 0 && (
        <div className="finders">
          <span className="small" id="try-lab">From your Want to try shelf:</span>
          <div className="finder-row" role="group" aria-labelledby="try-lab">
            {toTry.map((r) => (
              <button key={r.id} type="button" className="finder again" onClick={() => again(r)}>{r.recipe}</button>
            ))}
          </div>
        </div>
      )}
      {twin && useTwin && (
        <div className="soft twin row" role="status">
          <span className="grow small">
            <strong>{twin.recipe}</strong> is in your book{twin.times ? `, made ${twin.times === 1 ? 'once' : `${twin.times} times`}` : ''}, and that copy is a little different. It may have your fixes.
          </span>
          <button type="button" className="btn ghost small" onClick={() => setSeal({ ...seal, recipe: twin.recipe, link: twin.link || seal.link, card: twin.card })}>Use that copy</button>
        </div>
      )}
      <ImportBox
        id="import" card={card} link={seal.link} onBrought={brought} onCard={(c) => setSeal({ ...seal, card: c })}
        label={<span className="vh">Recipe link or caption</span>} keepsLink="The link still goes in the envelope."
      >
        {finders.length > 0 && (
          <div className="finders">
            <span className="small" id="finders-lab">Need ideas? Find {draft.cuisine} recipes on:</span>
            <div className="finder-row" role="group" aria-labelledby="finders-lab">
              {finders.map((f) => (
                <a key={f.name} className="finder" href={f.url} target="_blank" rel="noopener noreferrer">{f.name}</a>
              ))}
            </div>
            <span className="small muted">Found one? Tap the share button (the square with an arrow), then Copy. Come back here and tap Paste.</span>
          </div>
        )}
      </ImportBox>
    </div>
  );
}
