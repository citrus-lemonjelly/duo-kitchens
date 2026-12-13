// "Cooking for": how many you're making it for, on cook night, on any recipe and in step by step.
// Kept on this phone for each recipe, and shared by whatever has that recipe open.
import { useEffect, useMemo, useState } from 'react';
import { guessServes, parseServes, scaleIngredient } from '../game/grocery';
import { convertIngredient, convertTemps, type Units } from '../game/units';
import { setPrefs, usePrefs } from '../prefs';
import type { RecipeCard } from '../game/types';
import { useKit } from '../kit';
import { COOKING_FOR } from './AddToGroceries';
import { Stepper } from './RecipesNav';

interface Kept { cooking: number; makes: number }

function loadScale(key: string): Kept | null {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<Kept> | null;
    const ok = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 50;
    return raw && ok(raw.cooking) && ok(raw.makes) ? { cooking: raw.cooking, makes: raw.makes } : null;
  } catch {
    return null;
  }
}

export interface Scale extends Kept {
  factor: number;
  /** Scaled, and in the units this phone cooks in. */
  ingredients: string[];
  /** The steps with their temperatures in this phone's units. */
  steps: string[];
  units: Units;
  set(patch: Partial<Kept>): void;
  known: boolean;
  guessed: boolean;
}

export function useScale(id: string, recipe: string, card: RecipeCard): Scale {
  const { snap } = useKit();
  const { units } = usePrefs();
  const key = `duo-scale-${id}`;
  const [kept, setKept] = useState(() => loadScale(key));
  useEffect(() => {
    setKept(loadScale(key));
    const on = (e: Event) => { if ((e as CustomEvent<string>).detail === key) setKept(loadScale(key)); };
    window.addEventListener('duo-scale', on);
    return () => window.removeEventListener('duo-scale', on);
  }, [key]);

  const row = snap.groceries.find((g) => g.kind === 'recipe' && g.text.toLowerCase() === recipe.trim().toLowerCase());
  const stated = parseServes(card.serves) ?? row?.makes ?? null;
  const guess = guessServes(card.ingredients);
  const makes = kept?.makes ?? stated ?? guess ?? COOKING_FOR;
  const cooking = kept?.cooking ?? row?.servings ?? COOKING_FOR;
  const factor = cooking / makes;
  const ingredients = useMemo(
    () => (factor === 1 ? card.ingredients : card.ingredients.map((l) => scaleIngredient(l, factor))).map((l) => convertIngredient(l, units)),
    [card, factor, units],
  );
  const steps = useMemo(() => card.steps.map((s) => convertTemps(s, units)), [card, units]);
  const set = (patch: Partial<Kept>) => {
    const next = { cooking, makes, ...patch };
    setKept(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* private mode */ }
    window.dispatchEvent(new CustomEvent('duo-scale', { detail: key }));
  };
  return { cooking, makes, factor, ingredients, steps, units, set, known: stated != null, guessed: stated == null && guess != null };
}

/** Every recipe on this phone follows the choice. */
const UNIT_CHOICES: Array<[Units, string]> = [['asis', 'As written'], ['us', 'Cups, °F'], ['metric', 'Grams, °C']];

/** One cat bowl for each serving. */
function Bowls({ n }: { n: number }) {
  return (
    <span className="bowls" aria-hidden="true">
      {Array.from({ length: Math.min(n, 6) }, (_, k) => (
        <svg key={k} viewBox="0 0 50 42" width={25} height={21}>
          <ellipse cx={25} cy={17} rx={17} ry={9} fill="#A86A43" stroke="#4A2C22" strokeWidth={3} />
          <path d="M18 13 h.01 M27 11 h.01 M34 15 h.01" stroke="#D6A36E" strokeWidth={6} strokeLinecap="round" />
          <path d="M4 18 h42 l-5 20 H9 z" fill="#E7A9B8" stroke="#4A2C22" strokeWidth={3} strokeLinejoin="round" />
          <circle cx={25} cy={29} r={3.5} fill="#FFFBF7" />
        </svg>
      ))}
      {n > 6 && <span className="hand">+{n - 6}</span>}
    </span>
  );
}

export function ScaleRow({ sc }: { sc: Scale }) {
  const [change, setChange] = useState(false);
  return (
    <div className="cook-scale">
      <div className="row" style={{ gap: 10 }}>
        <span className="stack tight grow">
          <span className="row scale-top"><span className="lab">Cooking for</span><Bowls n={sc.cooking} /></span>
          <span className="small muted">
            {sc.known ? `Makes ${sc.makes}` : sc.guessed ? `Makes about ${sc.makes}` : `Makes ${sc.makes}?`}
            {sc.units !== 'asis' && ` · ${UNIT_CHOICES.find(([u]) => u === sc.units)![1]}`}
            {' · '}
            <button type="button" className="linkish inline" aria-expanded={change} onClick={() => setChange(!change)}>{change ? 'Done' : 'Change'}</button>
          </span>
        </span>
        <Stepper value={sc.cooking} label="Cooking for" onChange={(n) => sc.set({ cooking: n })} />
      </div>
      {change && (
        <div className="stack rise" style={{ gap: 10 }}>
          <div className="row" style={{ gap: 10 }}>
            <span className="small grow">How many the recipe makes as written</span>
            <Stepper value={sc.makes} label="The recipe makes" onChange={(n) => sc.set({ makes: n })} />
          </div>
          <div className="units-row" role="group" aria-label="Units, on every recipe">
            {UNIT_CHOICES.map(([u, label]) => (
              <button key={u} type="button" className="unit-pick" aria-pressed={sc.units === u} onClick={() => setPrefs({ units: u })}>{label}</button>
            ))}
          </div>
        </div>
      )}
      {sc.factor !== 1 && (
        <span className="small cook-scaled">
          Amounts ×{Number(sc.factor.toFixed(2))}. Steps keep their numbers.
        </span>
      )}
    </div>
  );
}
