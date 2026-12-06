// Reads a recipe out of a web page, and decides which links are safe to fetch.
// Pure functions with no Deno or browser APIs, so the app's tests can run them too.
//
// Most recipe sites publish the recipe for search engines as schema.org "Recipe" JSON-LD
// (<script type="application/ld+json">). That is what we read. The one thing it leaves out is how the
// ingredients are grouped ("For the sauce"), so for the three common recipe-card plugins the group
// names are read from the page too, and only kept when the page's list matches the JSON-LD's exactly.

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
function stepsOf(v: unknown, out: string[] = [], depth = 0, sections: Array<{ at: number; name: string }> = []): string[] {
  if (depth > 5 || out.length >= RECIPE_LIMITS.items) return out;
  if (typeof v === 'string') {
    const parts = /<li[\s>]/i.test(v) ? v.split(/<\/?li[^>]*>/i) : v.split(/\r?\n+/);
    for (const p of parts) {
      const t = cleanText(p, RECIPE_LIMITS.step);
      if (t && out.length < RECIPE_LIMITS.items) out.push(t);
    }
  } else if (Array.isArray(v)) {
    for (const x of v) stepsOf(x, out, depth + 1, sections);
  } else if (isObj(v)) {
    if (v.itemListElement) {
      const at = out.length;
      stepsOf(v.itemListElement, out, depth + 1, sections);
      const name = cleanText(v.name, 60).replace(/[:.\s]+$/, '');
      if (name && out.length > at) sections.push({ at, name });
    } else {
      const t = cleanText(v.text ?? v.name ?? v.description, RECIPE_LIMITS.step);
      if (t && out.length < RECIPE_LIMITS.items) out.push(t);
    }
  }
  return out;
}

/**
 * The steps, with each part's name on its first step when the recipe comes in parts:
 * "Sauce: Whisk the soy and honey." A single part's name ("Instructions") adds nothing, so it's left off.
 */
function withSections(v: unknown): string[] {
  const sections: Array<{ at: number; name: string }> = [];
  const out = stepsOf(v, [], 0, sections);
  if (sections.length < 2) return out;
  for (const { at, name } of sections) {
    const step = out[at]!;
    if (!step.toLowerCase().startsWith(name.toLowerCase())) out[at] = cleanText(`${name}: ${step}`, RECIPE_LIMITS.step);
  }
  return out;
}

function servesOf(v: unknown): string {
  const first = Array.isArray(v) ? v.find((x) => typeof x === 'string' && /[a-z]/i.test(x)) ?? v[0] : v;
  const t = cleanText(first, RECIPE_LIMITS.serves);
  return /^\d+$/.test(t) ? t : t.replace(/^(serves|servings?|yield)\s*:?\s*/i, '');
}

// The ingredient block of each recipe-card plugin, and where its steps start (the block's end).
// The page's own markup (class="..."), not its stylesheet, which names the same classes.
const cls = (name: string) => new RegExp(String.raw`class\s*=\s*["'][^"']*\b${name}(?![\w-])`, 'i');
const CARDS: Array<[RegExp, RegExp]> = [
  [cls('wprm-recipe-ingredients-container'), cls('wprm-recipe-(?:instructions|equipment)-container')], // WP Recipe Maker
  [cls('tasty-recipes-ingredients'), cls('tasty-recipes-instructions')], // Tasty Recipes
  [cls('mv-create-ingredients'), cls('mv-create-instructions')], // Mediavine Create
];
const GROUP_TOKEN = new RegExp(
  [
    '<h[2-6]\\b[^>]*>([\\s\\S]*?)<\\/h[2-6]>', // <h4>For the sauce</h4>
    '<(?:span|div|p)\\b[^>]*class\\s*=\\s*["\'][^"\']*group-(?:name|title)[^"\']*["\'][^>]*>([\\s\\S]*?)<\\/(?:span|div|p)>',
    '<p\\b[^>]*>\\s*<(?:strong|b)\\b[^>]*>([\\s\\S]*?)<\\/(?:strong|b)>\\s*<\\/p>', // <p><strong>For the sauce</strong></p>
    '<li\\b',
  ].join('|'),
  'gi',
);

/**
 * The page's own ingredient groups: where each starts in the list and its name. Empty unless the page's
 * list has exactly `count` lines (so the names line up with the JSON-LD's) and there's a group to name.
 */
export function ingredientGroups(html: string, count: number): Array<{ at: number; name: string }> {
  for (const [start, end] of CARDS) {
    const s = html.search(start);
    if (s < 0) continue;
    const rest = html.slice(s, s + 120_000);
    const e = rest.search(end);
    const block = e > 0 ? rest.slice(0, e) : rest;
    const groups: Array<{ at: number; name: string }> = [];
    let n = 0;
    for (const m of block.matchAll(GROUP_TOKEN)) {
      if (/^<li/i.test(m[0])) {
        n++;
        continue;
      }
      const name = cleanText(m[1] ?? m[2] ?? m[3], 60).replace(/[:.\s]+$/, '');
      if (!name || /^(?:ingredients?|equipment|you(?:'|’)?ll need)$/i.test(name) || /^\d/.test(name)) continue;
      const last = groups[groups.length - 1];
      if (last && last.at === n) last.name = name; // two headings in a row: the nearer one names the group
      else groups.push({ at: n, name });
    }
    if (n !== count) return [];
    const named = groups.filter((g) => g.at < count);
    return named.length >= 2 || (named.length === 1 && named[0]!.at > 0) ? named : [];
  }
  return [];
}

/** The ingredients with a "Sauce:" line where each group starts, if they still fit. */
function withGroups(ingredients: string[], html: string): string[] {
  const groups = ingredientGroups(html, ingredients.length);
  if (!groups.length || ingredients.length + groups.length > RECIPE_LIMITS.items) return ingredients;
  const out: string[] = [];
  ingredients.forEach((line, i) => {
    const g = groups.find((x) => x.at === i);
    if (g) out.push(`${g.name}:`);
    out.push(line);
  });
  return out;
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
      ingredients: withGroups(listOfText(r.recipeIngredient ?? r.ingredients, RECIPE_LIMITS.ingredient), html),
      steps: withSections(r.recipeInstructions),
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

// ---------- Instagram captions ----------
// Instagram posts don't publish a recipe, and the post page itself asks you to log in. Its public
// embed page (the same one the app's "Watch the video" player shows) carries the caption, so the
// reader fetches that and hands the caption back for the phone to sort into ingredients and steps.

export const CAPTION_LIMIT = 5000;

/** instagram.com/p/CODE, /reel/CODE, /reels/CODE or /tv/CODE (sometimes after a username) → its embed page. */
export function instagramEmbedUrl(u: URL): URL | null {
  if (!/^(?:www\.|m\.)?instagram\.com$/i.test(u.hostname)) return null;
  const parts = u.pathname.split('/').filter(Boolean);
  const at = parts.findIndex((p) => ['p', 'reel', 'reels', 'tv'].includes(p));
  const code = at >= 0 ? parts[at + 1] ?? '' : '';
  if (!/^[A-Za-z0-9_-]{5,40}$/.test(code)) return null;
  const kind = parts[at] === 'p' ? 'p' : parts[at] === 'tv' ? 'tv' : 'reel';
  return new URL(`https://www.instagram.com/${kind}/${code}/embed/captioned/`);
}

/** The caption on an Instagram embed page, line breaks kept, or "" if there isn't one. */
export function parseInstagramCaption(html: string): string {
  const text = captionFromContext(html) || captionFromHtml(html);
  return text.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, CAPTION_LIMIT);
}

/** Videos carry the post's data as a JSON string ("contextJSON") with the exact caption text. */
function captionFromContext(html: string): string {
  const key = '"contextJSON":"';
  const at = html.indexOf(key);
  if (at < 0) return '';
  const open = at + key.length - 1;
  let end = -1;
  for (let i = open + 1; i < html.length; i++) {
    if (html[i] === '\\') i++;
    else if (html[i] === '"') {
      end = i;
      break;
    }
  }
  if (end < 0) return '';
  try {
    const ctx = JSON.parse(JSON.parse(html.slice(open, end + 1)) as string) as Record<string, unknown>;
    const media = (ctx?.gql_data as Record<string, unknown> | undefined)?.shortcode_media as Record<string, unknown> | undefined;
    const edges = (media?.edge_media_to_caption as { edges?: Array<{ node?: { text?: unknown } }> } | undefined)?.edges;
    const t = edges?.[0]?.node?.text;
    return typeof t === 'string' ? t : '';
  } catch {
    return '';
  }
}

/** Photo posts only have the caption as HTML: <div class="Caption"><a>username</a><br />...</div>. */
function captionFromHtml(html: string): string {
  const m = /<div class="Caption">([\s\S]*?)(?:<div class="CaptionComments">|<\/div>)/i.exec(html);
  if (!m) return '';
  const body = m[1]!.replace(/^\s*<a [^>]*class="CaptionUsername"[^>]*>[\s\S]*?<\/a>/i, '');
  return decodeEntities(body.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ''))
    .split('\n')
    .map((l) => l.replace(/[ \t\u00a0]+/g, ' ').trim())
    .join('\n');
}

// ---------- TikTok captions ----------
// A TikTok video page carries its caption in the page's own data
// (<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">). Short share links (vm.tiktok.com/...,
// tiktok.com/t/...) redirect to the video page, and the redirects are checked like any other.

export function isTikTok(u: URL): boolean {
  return /(^|\.)tiktok\.com$/i.test(u.hostname);
}

/** The caption on a TikTok video page, or "" if there isn't one (a login page, a profile...). */
export function parseTikTokCaption(html: string): string {
  const m = /<script[^>]*id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/i.exec(html);
  if (!m) return '';
  try {
    const data = JSON.parse(m[1]!) as Record<string, unknown>;
    const scope = data.__DEFAULT_SCOPE__ as Record<string, unknown> | undefined;
    const detail = scope?.['webapp.video-detail'] as { itemInfo?: { itemStruct?: { desc?: unknown } } } | undefined;
    const desc = detail?.itemInfo?.itemStruct?.desc;
    return typeof desc === 'string' ? desc.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, CAPTION_LIMIT) : '';
  } catch {
    return '';
  }
}
