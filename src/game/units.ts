// Grams or cups, °C or °F: a recipe shown in the units you cook in. Amounts are converted after the
// servings scaling. Spoons stay spoons either way (every kitchen has them), counts stay counts, and
// a cup of flour becomes grams by how much a cup of flour weighs, not by its volume.
import { fmtQty, num, QTY_RE, UNITS } from './grocery';

export type Units = 'asis' | 'us' | 'metric';

// Grams in one US cup, for the things people weigh. Checked in order: brown sugar before sugar.
const DENSITY: Array<[RegExp, number]> = [
  [/\b(?:powdered|icing|confectioners(?:’|')?) sugar\b/, 120],
  [/\bbrown sugar\b/, 220],
  [/\bsugar\b/, 200],
  [/\bcornstarch|cornflour|corn starch\b/, 128],
  [/\bflour\b/, 125],
  [/\bcocoa\b/, 85],
  [/\bpeanut butter|nut butter|almond butter\b/, 250],
  [/\bbutter\b/, 227],
  [/\boats\b/, 90],
  [/\bchocolate chips?|chocolate chunks\b/, 170],
  [/\brice\b/, 190],
  [/\bparmesan|cheddar|mozzarella|gruyere|cheese\b/, 100],
  [/\bhoney|maple syrup|molasses|golden syrup\b/, 340],
  [/\bbreadcrumbs?|bread crumbs|panko\b/, 60],
  [/\bwalnuts|pecans|almonds|cashews|peanuts|nuts\b/, 120],
  [/\braisins|dried cranberries\b/, 150],
  [/\bcoconut\b/, 80],
];
const ML_PER_CUP = 240;
const G_PER_OZ = 28.35;

const densityOf = (rest: string) => DENSITY.find(([re]) => re.test(rest.toLowerCase()))?.[1] ?? null;

function metricText(amount: number, unit: 'g' | 'ml'): string {
  if (amount >= 1000) return `${Number((amount / 1000).toFixed(amount >= 10000 ? 0 : 1))} ${unit === 'g' ? 'kg' : 'l'}`;
  const r = amount < 20 ? Math.max(1, Math.round(amount)) : amount < 100 ? Math.round(amount / 5) * 5 : Math.round(amount / 10) * 10;
  return `${r} ${unit}`;
}

/** Cups when there's at least ¼ cup, then tablespoons, then teaspoons. */
function usVolume(cups: number): string {
  if (cups >= 0.24) return `${fmtQty(Math.round(cups * 4) / 4 || 0.25)} ${cups > 1.1 ? 'cups' : 'cup'}`;
  const tbsp = cups * 16;
  if (tbsp >= 1) return `${fmtQty(Math.round(tbsp * 2) / 2)} tbsp`;
  return `${fmtQty(Math.max(0.25, Math.round(tbsp * 3 * 4) / 4))} tsp`;
}

function usWeight(grams: number): string {
  const oz = grams / G_PER_OZ;
  if (oz >= 16) return `${fmtQty(Math.round((oz / 16) * 4) / 4)} lb`;
  return `${fmtQty(Math.max(0.5, Math.round(oz * 2) / 2))} oz`;
}

/** An ingredient line in the units asked for. Lines it can't read, ranges and spoons stay as written. */
export function convertIngredient(line: string, to: Units): string {
  if (to === 'asis') return line;
  const s = line.replace(/\s+/g, ' ').trim();
  const q = s.match(QTY_RE);
  if (!q || /(?:-|–|\bto\b)/.test(q[0])) return line;
  const qty = num(q[1]!);
  if (!Number.isFinite(qty) || qty <= 0) return line;
  let rest = s.slice(q[0].length);
  const fl = rest.match(/^fl\.?\s*oz\.?\s+/i); // fluid ounces are a volume
  const u = fl ? null : rest.match(/^([A-Za-z]+)\.?(?:\s+|$)/);
  const unit = fl ? 'floz' : u && u[1] !== 'c' ? UNITS[u[1]!.toLowerCase()] : undefined;
  if (!unit) return line;
  rest = rest.slice((fl ?? u)![0].length).replace(/^of\s+/i, '');
  const density = densityOf(rest);
  let out: string | null = null;

  if (to === 'metric') {
    if (unit === 'cup') out = density ? metricText(qty * density, 'g') : metricText(qty * ML_PER_CUP, 'ml');
    else if (unit === 'floz') out = metricText(qty * 29.57, 'ml');
    else if (unit === 'pint') out = metricText(qty * 473, 'ml');
    else if (unit === 'quart') out = metricText(qty * 946, 'ml');
    else if (unit === 'oz') out = metricText(qty * G_PER_OZ, 'g');
    else if (unit === 'lb') out = metricText(qty * 453.6, 'g');
    else if (unit === 'stick' && /\bbutter\b/i.test(rest)) out = metricText(qty * 113, 'g');
  } else {
    const grams = unit === 'g' ? qty : unit === 'kg' ? qty * 1000 : null;
    const ml = unit === 'ml' ? qty : unit === 'l' ? qty * 1000 : null;
    if (grams != null) {
      // Flour, sugar, butter and the like go by the cup; meat and the rest by weight.
      out = density ? usVolume(grams / density) : usWeight(grams);
    } else if (ml != null) {
      out = ml >= 1400 ? `${fmtQty(Math.round((ml / 946) * 4) / 4)} quarts` : usVolume(ml / ML_PER_CUP);
    }
  }
  return out ? `${out} ${rest}`.trim() : line;
}

const TEMP = /(\d{2,3})\s*(?:°|º|˚)?\s*(?:degrees?\s*)?(C|F|Celsius|Centigrade|Fahrenheit)\b(?:\s*\((?:\d{2,3})\s*(?:°|º|˚)?\s*(?:C|F)\s*\))?/gi;

/** Oven and oil temperatures in a step, in °F or °C. Numbers that aren't cooking temperatures stay. */
export function convertTemps(text: string, to: Units): string {
  if (to === 'asis') return text;
  return text.replace(TEMP, (all, n: string, scale: string) => {
    const t = Number(n);
    const isC = /^c/i.test(scale);
    if (isC && (t < 40 || t > 300)) return all;
    if (!isC && (t < 100 || t > 575)) return all;
    if (to === 'us') {
      if (!isC) return all;
      const f = t * 9 / 5 + 32;
      return `${f >= 300 ? Math.round(f / 25) * 25 : Math.round(f / 5) * 5}°F`;
    }
    if (isC) return all;
    return `${Math.round(((t - 32) * 5 / 9) / 5) * 5}°C`;
  });
}
