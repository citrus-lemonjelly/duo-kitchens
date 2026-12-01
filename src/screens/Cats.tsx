// Make the kitchen cats look like yours: up to three, each with a coat, eyes, collar, hat and name.
// Both cooks share the same cats. Their order sets their jobs.
import { useState } from 'react';
import { CAT_NAME_MAX, catForRole, CHARM_IDS, COAT_IDS, COLLAR_IDS, EYE_IDS, HAT_IDS, MAX_CATS, ROLE_LABEL, ROLES, type CoatId } from '../game/cats';
import { setCats } from '../game/rules';
import type { HouseCat } from '../game/types';
import { errText, useKit } from '../kit';
import { CatFace, CHARMS, COATS, COLLARS, EYES, HATS } from '../ui/Cat';
import { PlusIcon } from '../ui/icons';
import { BackTo } from './Settings';

function jobsOf(cats: HouseCat[], cat: HouseCat): string {
  return ROLES.filter((r) => catForRole(cats, r).id === cat.id).map((r) => ROLE_LABEL[r]).join(' · ');
}

export function CatsScreen() {
  const { duo, game, go, say } = useKit();
  const [draft, setDraft] = useState<HouseCat[]>(game.cats);
  const [sel, setSel] = useState(0);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const cat = draft[Math.min(sel, draft.length - 1)]!;
  const i = draft.indexOf(cat);
  const changed = JSON.stringify(draft) !== JSON.stringify(game.cats);

  const patch = (p: Partial<HouseCat>) => setDraft(draft.map((c, k) => (k === i ? { ...c, ...p } : c)));

  function add() {
    const used = new Set(draft.map((c) => c.coat));
    const coat: CoatId = COAT_IDS.find((c) => !used.has(c)) ?? 'orange-tabby';
    setDraft([...draft, { id: `cat-${Date.now().toString(36)}`, name: '', coat, eyes: 'gold', collar: 'none' }]);
    setSel(draft.length);
  }
  function remove() {
    setDraft(draft.filter((_, k) => k !== i));
    setSel(Math.max(0, i - 1));
  }
  function moveUp() {
    if (i === 0) return;
    const next = [...draft];
    [next[i - 1], next[i]] = [next[i]!, next[i - 1]!];
    setDraft(next);
    setSel(i - 1);
  }
  async function save() {
    setErr('');
    setBusy(true);
    try {
      await duo.update((g) => setCats(g, draft));
      say('Your cats are saved.', 'chef');
      go('kitchen');
    } catch (e) {
      setErr(errText(e));
      setBusy(false);
    }
  }

  return (
    <>
      <div className="stack tight">
        <BackTo />
        <h1>Our cats</h1>
        <p className="muted">Make them look like yours. You both see the same cats, and the order sets their jobs.</p>
      </div>

      <div className="cat-list" role="group" aria-label="Choose a cat to edit">
        {draft.map((c, k) => (
          <button key={c.id} type="button" className="cat-pick" aria-pressed={k === i} onClick={() => setSel(k)}>
            <CatFace cat={{ ...c, name: c.name || 'New cat' }} size={48} hat={k === 0 && !c.hat} outfit={null} />
            <span className="grow stack tight">
              <strong>{c.name || 'New cat'}</strong>
              <span className="small muted">{jobsOf(draft, c)}</span>
            </span>
          </button>
        ))}
        {draft.length < MAX_CATS && (
          <button type="button" className="chip add" onClick={add}><PlusIcon />Add a cat</button>
        )}
      </div>

      <section className="card">
        <div className="row" style={{ justifyContent: 'center' }}>
          <CatFace cat={{ ...cat, name: cat.name || 'New cat' }} size={128} hat={i === 0 && !cat.hat} outfit={null} />
        </div>
        <div className="stack">
          <label className="lab" htmlFor="cat-name">Name</label>
          <input className="field" id="cat-name" maxLength={CAT_NAME_MAX} autoComplete="off" placeholder="What do you call them?" value={cat.name} onChange={(e) => patch({ name: e.target.value })} />
        </div>

        <div className="stack">
          <span className="lab">Coat</span>
          <div className="coats" role="group" aria-label="Coat">
            {COAT_IDS.map((coat) => (
              <button key={coat} type="button" className="coat" aria-pressed={cat.coat === coat} onClick={() => patch({ coat })}>
                <CatFace cat={{ ...cat, coat, collar: 'none', hat: undefined, name: COATS[coat].label }} size={52} outfit={null} />
                {COATS[coat].label}
              </button>
            ))}
          </div>
        </div>

        <div className="stack">
          <span className="lab">Eyes</span>
          <div className="swatches" role="group" aria-label="Eye colour">
            {EYE_IDS.map((eyes) => (
              <button
                key={eyes} type="button" className="swatch" aria-pressed={cat.eyes === eyes} aria-label={EYES[eyes].label} title={EYES[eyes].label}
                style={{ background: `radial-gradient(circle, ${EYES[eyes].inner} 35%, ${EYES[eyes].outer} 36%)` }}
                onClick={() => patch({ eyes })}
              />
            ))}
          </div>
        </div>

        <div className="stack">
          <span className="lab">Collar</span>
          <div className="swatches" role="group" aria-label="Collar">
            {COLLAR_IDS.map((collar) => {
              const color = COLLARS[collar].color;
              return (
                <button
                  key={collar} type="button" className={`swatch${color ? '' : ' none'}`} aria-pressed={cat.collar === collar}
                  aria-label={COLLARS[collar].label} title={COLLARS[collar].label} style={color ? { background: color } : undefined}
                  onClick={() => patch({ collar })}
                />
              );
            })}
          </div>
        </div>

        {cat.collar !== 'none' && (
          <div className="stack">
            <span className="lab">On the collar</span>
            <div className="coats" role="group" aria-label="On the collar">
              {CHARM_IDS.map((charm) => (
                <button key={charm} type="button" className="coat" aria-pressed={(cat.charm ?? 'tag') === charm} onClick={() => patch({ charm: charm === 'tag' ? undefined : charm })}>
                  <span className="crop-neck"><CatFace cat={{ ...cat, charm, hat: undefined, name: CHARMS[charm] }} size={84} outfit={null} /></span>
                  {CHARMS[charm]}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="stack">
          <span className="lab">Hat</span>
          <div className="coats" role="group" aria-label="Hat">
            {HAT_IDS.map((h) => (
              <button key={h} type="button" className="coat" aria-pressed={(cat.hat ?? 'none') === h} onClick={() => patch({ hat: h === 'none' ? undefined : h })}>
                <CatFace cat={{ ...cat, hat: h, name: HATS[h] }} size={52} outfit={null} />
                {HATS[h]}
              </button>
            ))}
          </div>
          {i === 0 && <p className="small muted">The head chef wears the chef hat at work. Their own hat shows in the Cattery and here.</p>}
        </div>

        <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 4 }}>
          {i > 0 && <button type="button" className="linkish" onClick={moveUp}>Move up</button>}
          {draft.length > 1 && <button type="button" className="linkish" onClick={remove}>Remove {cat.name || 'this cat'}</button>}
        </div>
      </section>

      <p className="small muted">
        The first cat is the head chef and wears the hat. The second rolls the wild card dice. The third guards the envelope.
        With fewer cats, they share the jobs.
      </p>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" type="button" disabled={!changed || busy} onClick={save}>{busy ? 'Saving...' : 'Save our cats'}</button>
      {changed && <button className="btn ghost" type="button" onClick={() => { setDraft(game.cats); setSel(0); setErr(''); }}>Undo changes</button>}
    </>
  );
}
