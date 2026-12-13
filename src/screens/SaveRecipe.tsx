// "Save a recipe": put a recipe on the book's "Want to try" shelf without cooking it first.
// Paste a recipe page link or a video's link or caption (the import box reads it), then give it a
// name and a cuisine.
import { useMemo, useState } from 'react';
import { dishKey, findTwin, type BookItem } from '../game/book';
import { COURSES, type Course } from '../game/courses';
import { allCuisines, LIMITS } from '../game/rules';
import type { RecipeCard } from '../game/types';
import { errText, useKit } from '../kit';
import { ImportBox, type Brought } from '../ui/ImportBox';

export function SaveRecipeForm({ book, cuisines, onDone, onOpen, initial }: {
  book: BookItem[];
  cuisines: string[];
  onDone: (key: string | null) => void;
  /** Opens a dish that's already in the book. */
  onOpen: (key: string) => void;
  initial?: string;
}) {
  const { duo, game, say } = useKit();
  const [recipe, setRecipe] = useState('');
  const [cuisine, setCuisine] = useState('');
  const [note, setNote] = useState('');
  const [link, setLink] = useState('');
  const [card, setCard] = useState<RecipeCard | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const options = useMemo(() => {
    const out = [...cuisines];
    for (const c of allCuisines(game)) if (!out.some((x) => x.toLowerCase() === c.toLowerCase())) out.push(c);
    return out.sort((x, y) => x.localeCompare(y));
  }, [cuisines, game]);

  // The same link or name already in the book: say so, so it isn't saved twice by mistake.
  const twin = useMemo(() => findTwin(book, link, recipe), [book, link, recipe]);

  function brought(b: Brought) {
    if (b.link) setLink(b.link);
    if (b.card) setCard(b.card);
    if (!recipe.trim() && b.title) setRecipe(b.title.slice(0, LIMITS.recipe));
  }

  async function save() {
    setErr('');
    setBusy(true);
    try {
      await duo.saveRecipe({ recipe, cuisine, link, card, note });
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
      <ImportBox id="save" card={card} link={link} onBrought={brought} onCard={setCard} label="Recipe link or caption" keepsLink="You can still save it with just the link and a name." initial={initial} />
      {link && !card && (
        <div className="soft row">
          <span className="small muted grow" style={{ overflowWrap: 'anywhere' }}>{link}</span>
          <button type="button" className="linkish" onClick={() => setLink('')}>Clear</button>
        </div>
      )}
      {twin && (
        <div className="soft twin row" role="status">
          <span className="grow small">
            Already in your book: <strong>{twin.recipe}</strong>
            {twin.times ? ` (made ${twin.times === 1 ? 'once' : `${twin.times} times`})` : ' (Want to try)'}
          </span>
          <button type="button" className="btn ghost small" onClick={() => onOpen(twin.key)}>Open it</button>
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
        <button type="button" className="btn small" disabled={busy} onClick={() => void save()}>{twin ? 'Save it anyway' : 'Save to the book'}</button>
        <button type="button" className="linkish" onClick={() => onDone(null)}>Cancel</button>
      </div>
    </section>
  );
}
