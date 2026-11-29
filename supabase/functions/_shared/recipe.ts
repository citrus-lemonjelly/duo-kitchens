// Reads a recipe out of a web page, and decides which links are safe to fetch.
// Pure functions with no Deno or browser APIs, so the app's tests can run them too.
//
// Most recipe sites publish the recipe for search engines as schema.org "Recipe" JSON-LD
// (<script type="application/ld+json">). That is all we read: no scraping of the page's own layout.

export interface ParsedRecipe {
  title: string;
  ingredients: string[];
  steps: string[];
  minutes: number | null;
  serves: string;
}

export const RECIPE_LIMITS = { title: 120, items: 40, ingredient: 200, step: 600, serves: 40 } as const;

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', frac12: '½', frac14: '¼', frac34: '¾', deg: '°', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…' };

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, code: string) => {
    if (code[0] === '#') {
      const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

/** Plain one-line text: no tags, entities decoded, whitespace collapsed, capped. */
export function cleanText(v: unknown, max: number): string {
  if (typeof v !== 'string' && typeof v !== 'number') return '';
  let s = String(v);
  // Twice, because some sites double-encode (&amp;amp;) or encode their tags.
  for (let i = 0; i < 2; i++) s = decodeEntities(s.replace(/<[^>]*>/g, ' '));
  s = s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function isRecipeType(t: unknown): boolean {
  const types = Array.isArray(t) ? t : [t];
  return types.some((x) => typeof x === 'string' && /(^|[/#:])Recipe$/i.test(x.trim()));
}

/** Finds the first Recipe object anywhere in a JSON-LD tree (arrays, @graph, mainEntity...). */
function findRecipe(node: unknown, depth = 0): Record<string, unknown> | null {
  if (depth > 8 || !node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const r = findRecipe(n, depth + 1);
      if (r) return r;
    }
    return null;
  }
  const o = node as Record<string, unknown>;
  if (isRecipeType(o['@type'])) return o;
  for (const key of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item']) {
    const r = findRecipe(o[key], depth + 1);
    if (r) return r;
  }
  return null;
}

function parseJsonLoose(raw: string): unknown {
  const t = raw.replace(/^\s*<!--/, '').replace(/-->\s*$/, '').replace(/^\s*\/\/<!\[CDATA\[/, '').replace(/\/\/\]\]>\s*$/, '').trim();
  try {
    return JSON.parse(t);
  } catch {
    try {
      // Raw line breaks and tabs inside strings are a common mistake.
      return JSON.parse(t.replace(/[\u0000-\u001F]+/g, ' '));
    } catch {
      return null;
    }
  }
}

/** ISO 8601 durations like PT1H30M or P0DT0H45M, in whole minutes. */
export function isoMinutes(v: unknown): number | null {
  if (typeof v !== 'string') return null;
  const m = /^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i.exec(v.trim());
  if (!m) return null;
  const [, d, h, min, s] = m;
  const total = Number(d ?? 0) * 1440 + Number(h ?? 0) * 60 + Number(min ?? 0) + Number(s ?? 0) / 60;
  return total > 0 && total < 60 * 24 * 14 ? Math.round(total) : null;
}

function listOfText(v: unknown, max: number): string[] {
  const out: string[] = [];
  const push = (x: unknown) => {
    const t = cleanText(x, max);
    if (t && out.length < RECIPE_LIMITS.items) out.push(t);
  };
  if (typeof v === 'string') v.split(/\r?\n|<br\s*\/?>/i).forEach(push);
  else if (Array.isArray(v)) v.forEach((x) => (isObj(x) ? push(x.text ?? x.name) : push(x)));
  return out;
}

/** Steps can be a string, a list of strings, HowToStep objects, or HowToSections of steps. */
function stepsOf(v: unknown, out: string[] = [], depth = 0): string[] {
  if (depth > 5 || out.length >= RECIPE_LIMITS.items) return out;
  if (typeof v === 'string') {
    const parts = /<li[\s>]/i.test(v) ? v.split(/<\/?li[^>]*>/i) : v.split(/\r?\n+/);
    for (const p of parts) {
      const t = cleanText(p, RECIPE_LIMITS.step);
      if (t && out.length < RECIPE_LIMITS.items) out.push(t);
    }
  } else if (Array.isArray(v)) {
    for (const x of v) stepsOf(x, out, depth + 1);
  } else if (isObj(v)) {
    if (v.itemListElement) stepsOf(v.itemListElement, out, depth + 1);
    else {
      const t = cleanText(v.text ?? v.name ?? v.description, RECIPE_LIMITS.step);
      if (t && out.length < RECIPE_LIMITS.items) out.push(t);
    }
  }
  return out;
}

function servesOf(v: unknown): string {
  const first = Array.isArray(v) ? v.find((x) => typeof x === 'string' && /[a-z]/i.test(x)) ?? v[0] : v;
  const t = cleanText(first, RECIPE_LIMITS.serves);
  return /^\d+$/.test(t) ? t : t.replace(/^(serves|servings?|yield)\s*:?\s*/i, '');
}

/** The recipe a page publishes for search engines, or null if it doesn't publish one. */
export function parseRecipeHtml(html: string): ParsedRecipe | null {
  const re = /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script\s*>/gi;
  for (const m of html.matchAll(re)) {
    const r = findRecipe(parseJsonLoose(m[1] ?? ''));
    if (!r) continue;
    // "One-Pot Pasta Recipe by Tasty" -> "One-Pot Pasta": the site's name isn't part of the dish.
    const title = cleanText(r.name ?? r.headline, RECIPE_LIMITS.title).replace(/\s+recipe\s+by\s+[^,;]{1,40}$/i, '').trim();
    if (!title) continue;
    const total = isoMinutes(r.totalTime);
    const parts = (isoMinutes(r.prepTime) ?? 0) + (isoMinutes(r.cookTime) ?? 0);
    return {
      title,
      ingredients: listOfText(r.recipeIngredient ?? r.ingredients, RECIPE_LIMITS.ingredient),
      steps: stepsOf(r.recipeInstructions),
      minutes: total ?? (parts > 0 ? parts : null),
      serves: servesOf(r.recipeYield),
    };
  }
  return null;
}

// ---- Which links we're willing to fetch --------------------------------------------------------

/** True for addresses that point inside a private network or at the machine itself. */
export function isPrivateIp(ip: string): boolean {
  const a = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(a.replace(/^::ffff:/, ''));
  if (v4) {
    const [p, q] = [Number(v4[1]), Number(v4[2])];
    return (
      p === 0 || p === 10 || p === 127 || p >= 224 ||
      (p === 100 && q >= 64 && q <= 127) || // carrier-grade NAT
      (p === 169 && q === 254) || // link-local, cloud metadata
      (p === 172 && q >= 16 && q <= 31) ||
      (p === 192 && q === 168) ||
      (p === 192 && q === 0) ||
      (p === 198 && (q === 18 || q === 19))
    );
  }
  if (!a.includes(':')) return true; // not an address we understand: refuse
  return (
    a === '::' || a === '::1' || a.startsWith('fc') || a.startsWith('fd') || a.startsWith('fe8') || a.startsWith('fe9') ||
    a.startsWith('fea') || a.startsWith('feb') || a.startsWith('ff') || a.startsWith('64:ff9b') || a.startsWith('::ffff:')
  );
}

/** Checks a link before fetching it. Returns the cleaned URL, or null if we won't fetch it. */
export function safeRecipeUrl(input: string): URL | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password) return null;
  if (u.port && u.port !== '443' && u.port !== '80') return null;
  const host = u.hostname.toLowerCase().replace(/\.$/, '');
  if (!host.includes('.') || host.startsWith('[')) return null;
  if (/^[\d.]+$/.test(host)) return null; // a bare IP address
  if (/(^|\.)(localhost|local|internal|intranet|lan|home|corp|localdomain|home\.arpa)$/.test(host)) return null;
  if (input.length > 600) return null;
  u.hash = '';
  return u;
}
