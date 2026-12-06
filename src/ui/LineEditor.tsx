// A list you edit one line at a time: tap a line to change, move or remove it. Tidy up sends one of
// the cats in to bat the chatter off the list. Nothing is kept until the screen around it saves.
import { useEffect, useRef, useState, type ClipboardEvent, type CSSProperties } from 'react';
import { LIMITS } from '../game/rules';
import { linesOf, tidyLines } from '../game/tidy';
import { wantsReducedMotion } from '../prefs';
import { Cat, COATS, useCats } from './Cat';
import { BinIcon, DownIcon, PenIcon, UpIcon } from './icons';

type Kind = 'ingredients' | 'steps' | 'notes';
const MAX: Record<Kind, number> = { ingredients: LIMITS.ingredient, steps: LIMITS.step, notes: LIMITS.note };
const COUNT: Record<Kind, number> = { ingredients: LIMITS.cardItems, steps: LIMITS.cardItems, notes: LIMITS.cardNotes };
const HINT: Record<Kind, string> = { ingredients: '1 onion, diced', steps: 'Cook the onion for 5 minutes.', notes: 'Use half the salt next time.' };
const ONE: Record<Kind, string> = { ingredients: 'ingredient', steps: 'step', notes: 'note' };

/** The cat that swats: its head over the edge of the list, and one busy paw. */
function SwatCat() {
  const { guard } = useCats();
  const c = COATS[guard.coat] ?? COATS['orange-tabby'];
  return (
    <span className="swat" aria-hidden="true">
      <span className="swat-arm" style={{ '--fur': c.base, '--paw': c.pattern === 'tuxedo' ? '#FFFBF7' : c.point ?? c.base } as CSSProperties} />
      <Cat role="guard" size={104} />
    </span>
  );
}

/** Moving a line to the other list: `go` gets the line and this list without it. */
export interface MoveTo { to: 'ingredients' | 'steps'; full: boolean; go: (line: string, rest: string[]) => void }

export function LineEditor({ kind, lines, onChange, quick, moveTo }: {
  kind: Kind;
  lines: string[];
  onChange: (lines: string[]) => void;
  /** Typing in a new recipe: a box on top that adds a line each time you press Enter. */
  quick?: { text: string; setText: (t: string) => void };
  /** A button on the open line that sends it to the other list, for one that was sorted wrong. */
  moveTo?: MoveTo;
}) {
  const [sel, setSel] = useState<number | null>(null);
  const [paste, setPaste] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ was: string[] | null; msg: string } | null>(null);
  // While the cat swats, the old list stays on screen so its lines can fly off.
  const [ghost, setGhost] = useState<{ lines: string[]; gone: number[] } | null>(null);
  const timer = useRef(0);
  const box = useRef<HTMLTextAreaElement>(null);
  const full = lines.length >= COUNT[kind];
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (sel == null) return;
    const el = box.current;
    el?.focus({ preventScroll: true });
    el?.setSelectionRange(el.value.length, el.value.length);
    el?.closest('.line')?.scrollIntoView({ block: 'nearest' });
  }, [sel]);

  const clean = (l: string[]) => l.map((x) => x.trim()).filter(Boolean);
  const change = (next: string[]) => { setUndo(null); onChange(next.slice(0, COUNT[kind])); };
  const close = () => { setSel(null); change(clean(lines)); };
  const open = (i: number) => {
    // Closing a blank line above moves the rest up one.
    const up = lines.slice(0, i).filter((x) => !x.trim()).length;
    if (lines.some((x) => !x.trim())) onChange(clean(lines));
    setPaste(null);
    setSel(i - up);
  };
  const add = () => {
    const next = clean(lines);
    if (next.length >= COUNT[kind]) return;
    setPaste(null);
    change([...next, '']);
    setSel(next.length);
  };
  const move = (i: number, by: number) => {
    const next = [...lines];
    [next[i], next[i + by]] = [next[i + by]!, next[i]!];
    change(next);
    setSel(i + by);
  };
  const remove = (i: number) => {
    const was = clean(lines);
    onChange(lines.filter((_, k) => k !== i));
    setSel(null);
    setUndo({ was: lines[i]?.trim() ? was : null, msg: 'Removed.' });
  };
  const send = (i: number) => {
    const line = lines[i]?.trim();
    if (!moveTo || !line) return;
    setSel(null);
    setPaste(null);
    moveTo.go(line, clean(lines.filter((_, k) => k !== i)));
    const msg = moveTo.to === 'steps' ? 'Moved to the top of the steps.' : 'Moved to the end of the ingredients.';
    setUndo({ was: null, msg });
    window.setTimeout(() => setUndo((u) => (u?.msg === msg ? null : u)), 4000);
  };
  /** Pasting several lines into one makes several lines. */
  const spread = (e: ClipboardEvent, put: (found: string[]) => void) => {
    const found = linesOf(e.clipboardData.getData('text')).map((l) => l.slice(0, MAX[kind]));
    if (found.length < 2) return;
    e.preventDefault();
    put(found);
  };
  const addQuick = () => {
    const t = quick?.text.trim();
    if (!t || full) return;
    change([...clean(lines), t.slice(0, MAX[kind])]);
    quick!.setText('');
  };

  function tidy() {
    if (kind === 'notes') return;
    const was = clean(lines);
    const r = tidyLines(was, kind);
    setSel(null);
    setPaste(null);
    if (r.lines.join('\n') === was.join('\n')) return setUndo({ was: null, msg: 'Already tidy.' });
    onChange(r.lines);
    const msg = r.removed ? `Took out ${r.removed} ${r.removed === 1 ? 'bit' : 'bits'} of filler.` : 'Tidied.';
    if (!r.gone.length || wantsReducedMotion()) return setUndo({ was, msg });
    setUndo({ was: null, msg: 'Swatting...' });
    setGhost({ lines: was, gone: r.gone });
    timer.current = window.setTimeout(() => {
      setGhost(null);
      setUndo({ was, msg });
    }, 1150 + Math.min(r.gone.length, 8) * 220);
  }

  const shown = ghost?.lines ?? lines;
  return (
    <div className={`lines${ghost ? ' swatting' : ''}`}>
      {quick && (
        <div className="line-quick">
          <input
            className="field grow" aria-label={`Add a ${ONE[kind]}`} placeholder={HINT[kind]} maxLength={MAX[kind]} autoComplete="off" enterKeyHint="done"
            value={quick.text} onChange={(e) => quick.setText(e.target.value)} disabled={full}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addQuick(); } }}
            onPaste={(e) => spread(e, (found) => change([...clean(lines), ...found]))}
          />
          <button type="button" className="btn small" disabled={full} onClick={addQuick}>Add</button>
        </div>
      )}
      <ul className="line-list">
        {shown.map((l, i) => (sel === i && !ghost ? (
          <li key={i} className="line on">
            <textarea
              ref={box} className="field" aria-label={`Change ${ONE[kind]} ${i + 1}`} maxLength={MAX[kind]} rows={Math.min(5, Math.max(1, Math.ceil(l.length / 34)))} enterKeyHint="done"
              placeholder={HINT[kind]} value={l} onChange={(e) => change(lines.map((x, k) => (k === i ? e.target.value.replace(/\s*\n\s*/g, ' ') : x)))}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                e.preventDefault();
                // Enter on the last line starts another one.
                if (i === lines.length - 1 && l.trim() && !quick) add();
                else close();
              }}
              onPaste={(e) => spread(e, (found) => {
                change(clean([...lines.slice(0, i), ...(l.trim() ? [l] : []), ...found, ...lines.slice(i + 1)]));
                setSel(null);
              })}
            />
            <span className="line-tools">
              <button type="button" className="line-btn" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><UpIcon /></button>
              <button type="button" className="line-btn" aria-label="Move down" disabled={i === lines.length - 1} onClick={() => move(i, 1)}><DownIcon /></button>
              <button type="button" className="line-btn" aria-label="Remove this line" onClick={() => remove(i)}><BinIcon /></button>
              {moveTo && (
                <button type="button" className="linkish line-move" disabled={moveTo.full || !l.trim()} aria-label={`Move to the ${moveTo.to}`} onClick={() => send(i)}>
                  To {moveTo.to}
                </button>
              )}
              <span className="grow" />
              <button type="button" className="btn small" onClick={close}>OK</button>
            </span>
          </li>
        ) : (
          <li key={i} className={`line${ghost?.gone.includes(i) ? ' fly' : ''}`} style={ghost ? ({ '--n': Math.min(7, ghost.gone.indexOf(i)) } as CSSProperties) : undefined}>
            <button type="button" className="line-text" disabled={!!ghost} onClick={() => open(i)}>
              {kind === 'steps' && <span className="line-n">{i + 1}</span>}
              <span className="grow">{l || <span className="muted">Empty line</span>}</span>
              <PenIcon />
            </button>
          </li>
        )))}
      </ul>
      {ghost && <SwatCat />}
      {paste != null ? (
        <div className="stack">
          <textarea className="field" rows={4} aria-label="Paste a list" placeholder="Paste here, one to a line" value={paste} onChange={(e) => setPaste(e.target.value)} />
          <div className="line-acts">
            <button type="button" className="btn small" disabled={!paste.trim()} onClick={() => { change([...clean(lines), ...linesOf(paste).map((l) => l.slice(0, MAX[kind]))]); setPaste(null); }}>Add these</button>
            <button type="button" className="linkish" onClick={() => setPaste(null)}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="line-acts">
          {!quick && <button type="button" className="btn ghost small" disabled={full || !!ghost} onClick={add}>Add</button>}
          <button type="button" className="btn ghost small" disabled={full || !!ghost} onClick={() => { close(); setPaste(''); }}>Paste list</button>
          {kind !== 'notes' && lines.length + (ghost ? 1 : 0) > 0 && <button type="button" className="btn ghost small" disabled={!!ghost} onClick={tidy}><Cat role="guard" size={26} />Tidy up</button>}
        </div>
      )}
      <p className="small muted line-msg" role="status">
        {undo ? undo.msg : full ? `${COUNT[kind]} is the most.` : ''}
        {undo?.was && <button type="button" className="linkish" onClick={() => { onChange(undo.was!); setUndo({ was: null, msg: 'Put back.' }); setSel(null); }}>Undo</button>}
      </p>
    </div>
  );
}
