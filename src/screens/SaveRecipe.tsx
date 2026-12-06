// "Save a recipe": put a recipe on the book's "Want to try" shelf without cooking it first.
// Paste a recipe page link (read by the importer) or a video caption (sorted on the phone),
// then give it a name and a cuisine.
import { useEffect, useMemo, useRef, useState } from 'react';
import { dishKey } from '../game/book';
import { COURSES, type Course } from '../game/courses';
import { CAPTION_MAX, CaptionOnly, isVideoLink, readsCaption, sortCaption } from '../game/caption';
import { linkIn } from '../game/finders';
import { allCuisines, LIMITS } from '../game/rules';
import type { RecipeCard } from '../game/types';
import { patchCard } from '../game/tidy';
import { errText, useKit } from '../kit';
import { LineEditor } from '../ui/LineEditor';

const withScheme = (s: string) => (/^https?:\/\//i.test(s) ? s : `https://${s}`);

export function SaveRecipeForm({ cuisines, onDone, initial }: {
  cuisines: string[];
  onDone: (key: string | null) => void;
  initial?: string;
}) {
  const { duo, game, say } = useKit();
  const [text, setText] = useState('');
  const [recipe, setRecipe] = useState('');
  const [cuisine, setCuisine] = useState('');
  const [note, setNote] = useState('');
  const [link, setLink] = useState('');
  const [card, setBase] = useState<RecipeCard | null>(null);
  const [lists, setLists] = useState<{ ingredients: string[]; steps: string[] }>({ ingredients: [], steps: [] });
  const [check, setCheck] = useState(false);
  const setCard = (c: RecipeCard | null) => {
    setBase(c);
    setLists({ ingredients: c?.ingredients ?? [], steps: c?.steps ?? [] });
    setCheck(false);
  };
  const [courses, setCourses] = useState<Course[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [hint, setHint] = useState('');
  const options = useMemo(() => {
    const out = [...cuisines];
    for (const c of allCuisines(game)) if (!out.some((x) => x.toLowerCase() === c.toLowerCase())) out.push(c);
    return out.sort((x, y) => x.localeCompare(y));
  }, [cuisines, game]);

  async function read(from = text) {
    const t = from.trim();
    if (!t) return setErr('Paste a recipe link or a caption first.');
    setErr('');
    setHint('');
    const found = linkIn(t);
    const justLink = !!found && t.replace(found, '').trim().length < 8;
    if (justLink && readsCaption(withScheme(found!))) {
      // Instagram: the reader brings the caption in and it's sorted here.
      setBusy(true);
      setLink(found!);
      try {
        const { title, ...c } = await duo.importRecipe(withScheme(found!));
        setCard(c);
        if (!recipe.trim() && title) setRecipe(title.slice(0, LIMITS.recipe));
        setText('');
      } catch (e) {
        if (e instanceof CaptionOnly) {
          setText(e.caption.slice(0, CAPTION_MAX));
          setHint(errText(e));
        } else {
          setText('');
          setHint("Got the video, but couldn't read its caption. Paste the caption too if you'd like the ingredients and steps here.");
        }
      }
      setBusy(false);
      return;
    }
    if (justLink && isVideoLink(found!)) {
      setLink(found!);
      setText('');
      setHint("Got the video. Paste its caption too if you'd like the ingredients and steps here.");
      return;
    }
    if (justLink) {
      setBusy(true);
      try {
        const { title, ...c } = await duo.importRecipe(withScheme(found!));
        setLink(found!);
        setCard(c);
        if (!recipe.trim()) setRecipe(title.slice(0, LIMITS.recipe));
        setText('');
      } catch (e) {
        setLink(found!);
        setErr(`${errText(e)} You can still save it with just the link and a name.`);
      }
      setBusy(false);
      return;
    }
    const sorted = sortCaption(t, found ?? link);
    if (!sorted) return setErr("Couldn't spot ingredients or steps in that. Try copying the whole caption.");
    setCard(sorted.card);
    if (found && !link) setLink(found);
    if (!recipe.trim() && sorted.title) setRecipe(sorted.title.slice(0, LIMITS.recipe));
    setText('');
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

  async function save() {
    setErr('');
    setBusy(true);
    try {
      await duo.saveRecipe({ recipe, cuisine, link, card: card && patchCard(card, lists), note });
      // The tag is a nice-to-have: a failed one doesn't undo the save.
      if (courses.length) await duo.tagDish(dishKey(cuisine, recipe), courses).catch(() => undefined);
      say(`${recipe.trim()} is on the Want to try shelf.`, 'chef');
      onDone(dishKey(cuisine, recipe));
    } catch (e) {
      setErr(errText(e));
      setBusy(false);
    }
  }

  return (
    <section className="ruled save-form rise" aria-label="Save a recipe">
      <label className="lab" htmlFor="save-paste">Recipe link or caption</label>
      <textarea
        id="save-paste" className="field caption-box" style={{ minHeight: 84 }} maxLength={CAPTION_MAX} value={text}
        placeholder="Paste a recipe page link, or a video's caption" onChange={(e) => setText(e.target.value)}
      />
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn ghost small" disabled={busy} onClick={() => void paste()}>Paste</button>
        <button type="button" className="btn small" disabled={busy} onClick={() => void read()}>{busy ? 'Reading...' : 'Read it'}</button>
      </div>
      {hint && <p className="small muted">{hint}</p>}
      {(card || link) && (
        <div className="soft" style={{ gap: 4 }}>
          {card && <strong className="small">{lists.ingredients.length} ingredients · {lists.steps.length} steps{card.notes?.length ? ` · ${card.notes.length} ${card.notes.length === 1 ? 'tip' : 'tips'} in the notes` : ''}</strong>}
          {link && <span className="small muted" style={{ overflowWrap: 'anywhere' }}>{link}</span>}
          <div className="row" style={{ gap: 16 }}>
            {card && <button type="button" className="linkish" aria-expanded={check} onClick={() => setCheck(!check)}>{check ? 'Done checking' : 'Check it over'}</button>}
            <button type="button" className="linkish" onClick={() => { setCard(null); setLink(''); setHint(''); }}>Clear</button>
          </div>
          {card && check && (
            <>
              <span className="lab">Ingredients</span>
              <LineEditor kind="ingredients" lines={lists.ingredients} onChange={(l) => setLists((x) => ({ ...x, ingredients: l }))} />
              <span className="lab">Steps</span>
              <LineEditor kind="steps" lines={lists.steps} onChange={(l) => setLists((x) => ({ ...x, steps: l }))} />
            </>
          )}
        </div>
      )}
      <label className="lab" htmlFor="save-name">Name</label>
      <input id="save-name" className="field" maxLength={LIMITS.recipe} autoComplete="off" placeholder="Chicken tagine" value={recipe} onChange={(e) => setRecipe(e.target.value)} />
      <label className="lab" htmlFor="save-cuisine">Cuisine</label>
      <input
        id="save-cuisine" className="field" list="save-cuisines" maxLength={LIMITS.cuisine} autoComplete="off" placeholder="Moroccan"
        value={cuisine} onChange={(e) => setCuisine(e.target.value)}
      />
      <datalist id="save-cuisines">{options.map((c) => <option key={c} value={c} />)}</datalist>
      <div className="stack tight">
        <span className="lab" id="save-course">Course <span className="small muted" style={{ fontWeight: 400 }}>(optional)</span></span>
        <div className="course-tags" role="group" aria-labelledby="save-course">
          {COURSES.map((c) => (
            <button
              key={c.id} type="button" className={`course-chip${courses.includes(c.id) ? ' on' : ''}`} aria-pressed={courses.includes(c.id)}
              onClick={() => setCourses(courses.includes(c.id) ? courses.filter((x) => x !== c.id) : [...courses, c.id])}
            >{c.label}</button>
          ))}
        </div>
      </div>
      <label className="lab" htmlFor="save-note">Why it looks good (optional)</label>
      <input id="save-note" className="field" maxLength={LIMITS.note} autoComplete="off" placeholder="Saw it on a cooking show" value={note} onChange={(e) => setNote(e.target.value)} />
      {err && <p className="small err" role="alert">{err}</p>}
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn small" disabled={busy} onClick={() => void save()}>Save to the book</button>
        <button type="button" className="linkish" onClick={() => onDone(null)}>Cancel</button>
      </div>
    </section>
  );
}
