// "Type it in": three short pages (what it is, what goes in, how it's made), with paw prints for how
// far along you are. What you've typed is kept on this phone until you save it.
import { useEffect, useMemo, useState } from 'react';
import { dishKey } from '../game/book';
import { COURSES, isCourse, type Course } from '../game/courses';
import { allCuisines, LIMITS } from '../game/rules';
import { moveLine, patchCard } from '../game/tidy';
import { errText, useKit } from '../kit';
import { CatFace, FullCat, useCats } from './Cat';
import { Paw } from './icons';
import { LineEditor } from './LineEditor';

const KEY = 'duo-type';
interface Draft { page: number; recipe: string; cuisine: string; courses: Course[]; ingredients: string[]; steps: string[]; note: string; serves: string; minutes: string }
const BLANK: Draft = { page: 0, recipe: '', cuisine: '', courses: [], ingredients: [], steps: [], note: '', serves: '', minutes: '' };

function load(): Draft {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Draft> | null;
    if (!v || typeof v !== 'object') return BLANK;
    const str = (x: unknown, max: number) => (typeof x === 'string' ? x.slice(0, max) : '');
    const list = (x: unknown, max: number) => (Array.isArray(x) ? x.filter((l): l is string => typeof l === 'string').map((l) => l.slice(0, max)).slice(0, LIMITS.cardItems) : []);
    return {
      page: v.page === 1 || v.page === 2 ? v.page : 0,
      recipe: str(v.recipe, LIMITS.recipe), cuisine: str(v.cuisine, LIMITS.cuisine), note: str(v.note, LIMITS.note),
      serves: str(v.serves, LIMITS.serves), minutes: str(v.minutes, 5),
      courses: Array.isArray(v.courses) ? v.courses.filter(isCourse) : [],
      ingredients: list(v.ingredients, LIMITS.ingredient), steps: list(v.steps, LIMITS.step),
    };
  } catch {
    return BLANK;
  }
}

const ASK = ['What are we making?', 'What goes in it?', 'How do you make it?'];

export function TypeRecipe({ cuisines, onDone }: { cuisines: string[]; onDone: (key: string) => void }) {
  const { duo, game, say } = useKit();
  const cats = useCats();
  const [d, setD] = useState(load);
  const [quick, setQuick] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (patch: Partial<Draft>) => { setErr(''); setD((x) => ({ ...x, ...patch })); };
  const started = JSON.stringify({ ...d, page: 0 }) !== JSON.stringify(BLANK) || !!quick;
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private mode */ }
  }, [d]);
  const options = useMemo(() => {
    const out = [...cuisines];
    for (const c of allCuisines(game)) if (!out.some((x) => x.toLowerCase() === c.toLowerCase())) out.push(c);
    return out.sort((x, y) => x.localeCompare(y));
  }, [cuisines, game]);

  const which = d.page === 1 ? 'ingredients' as const : 'steps' as const;
  /** Whatever is still in the quick box counts, even if Add wasn't tapped. */
  const taken = () => {
    const t = quick.trim();
    setQuick('');
    const lines = d[which].map((x) => x.trim()).filter(Boolean);
    return d.page === 0 ? {} : { [which]: t ? [...lines, t] : lines };
  };
  const go = (page: number) => set({ ...taken(), page });

  async function next() {
    if (d.page === 0 && !(d.recipe.trim() && d.cuisine.trim())) return setErr('Add a name and a cuisine first.');
    if (d.page < 2) return go(d.page + 1);
    const all: Draft = { ...d, ...taken() };
    setD(all);
    setBusy(true);
    setErr('');
    try {
      const card = patchCard(null, { ingredients: all.ingredients, steps: all.steps, serves: all.serves, minutes: all.minutes });
      await duo.saveRecipe({ recipe: all.recipe, cuisine: all.cuisine, link: '', card, note: all.note });
      // The tag is a nice-to-have: a failed one doesn't undo the save.
      if (all.courses.length) await duo.tagDish(dishKey(all.cuisine, all.recipe), all.courses).catch(() => undefined);
      try { localStorage.removeItem(KEY); } catch { /* private mode */ }
      say(`${all.recipe.trim()} is on the Want to try shelf.`, 'chef');
      onDone(dishKey(all.cuisine, all.recipe));
    } catch (e) {
      setErr(errText(e));
      setBusy(false);
    }
  }

  const cat = [cats.chef, cats.dice, cats.guard][d.page]!;
  return (
    <>
      <div className="recipe-scroll">
        <div className="paw-trail" role="img" aria-label={`Page ${d.page + 1} of 3`}>
          {[0, 1, 2].map((k) => <span key={k} className={k === d.page ? 'on now' : k < d.page ? 'on' : ''}><Paw size={30} color="currentColor" /></span>)}
        </div>
        <div className="type-ask">
          <FullCat key={d.page} cat={cat} size={70} className="hop-in" />
          <h2 className="grow">{ASK[d.page]}</h2>
          {started && <button type="button" className="linkish" onClick={() => { setD(BLANK); setQuick(''); setErr(''); }}>Clear</button>}
        </div>
        {d.page === 0 ? (
          <>
            <label className="stack tight"><span className="lab">Name</span>
              <input className="field" maxLength={LIMITS.recipe} autoComplete="off" placeholder="Chicken tagine" value={d.recipe} onChange={(e) => set({ recipe: e.target.value })} />
            </label>
            <label className="stack tight"><span className="lab">Cuisine</span>
              <input className="field" list="type-cuisines" maxLength={LIMITS.cuisine} autoComplete="off" placeholder="Moroccan" value={d.cuisine} onChange={(e) => set({ cuisine: e.target.value })} />
            </label>
            <datalist id="type-cuisines">{options.map((c) => <option key={c} value={c} />)}</datalist>
            <div className="fold-two">
              <label className="stack tight"><span className="lab">Makes</span>
                <input className="field" inputMode="numeric" maxLength={LIMITS.serves} autoComplete="off" placeholder="4" value={d.serves} onChange={(e) => set({ serves: e.target.value })} />
              </label>
              <label className="stack tight"><span className="lab">Minutes</span>
                <input className="field" inputMode="numeric" maxLength={5} autoComplete="off" placeholder="30" value={d.minutes} onChange={(e) => set({ minutes: e.target.value.replace(/\D/g, '') })} />
              </label>
            </div>
            <div className="stack tight">
              <span className="lab" id="type-course">Course <span className="small muted lab-note">(optional)</span></span>
              <div className="course-tags" role="group" aria-labelledby="type-course">
                {COURSES.map((c) => (
                  <button
                    key={c.id} type="button" className={`course-chip${d.courses.includes(c.id) ? ' on' : ''}`} aria-pressed={d.courses.includes(c.id)}
                    onClick={() => set({ courses: d.courses.includes(c.id) ? d.courses.filter((x) => x !== c.id) : [...d.courses, c.id] })}
                  >{c.label}</button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <LineEditor
            key={which} kind={which} lines={d[which]} onChange={(l) => set({ [which]: l })} quick={{ text: quick, setText: setQuick }}
            moveTo={{
              to: which === 'ingredients' ? 'steps' : 'ingredients',
              full: d[which === 'ingredients' ? 'steps' : 'ingredients'].length >= LIMITS.cardItems,
              go: (line, rest) => set(moveLine(d, which, line, rest)),
            }}
          />
        )}
        {d.page === 2 && (
          <label className="stack tight"><span className="lab">Why it looks good <span className="small muted lab-note">(optional)</span></span>
            <input className="field" maxLength={LIMITS.note} autoComplete="off" placeholder="Saw it on a cooking show" value={d.note} onChange={(e) => set({ note: e.target.value })} />
          </label>
        )}
      </div>
      <div className="recipe-cta">
        {err && <p className="small err" role="alert">{err}</p>}
        <div className="step-nav">
          <button type="button" className="btn ghost" disabled={d.page === 0 || busy} onClick={() => go(d.page - 1)}>Back</button>
          <button type="button" className="btn" disabled={busy} onClick={() => void next()}>{d.page < 2 ? 'Next' : busy ? 'Saving...' : <><CatFace cat={cats.chef} size={30} still />Save</>}</button>
        </div>
      </div>
    </>
  );
}
