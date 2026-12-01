// Supabase Edge Function: reads a recipe from a link, for the Seal screen's "Import from a link".
// Browsers can't read other sites' pages directly, so the app asks this function to fetch the page
// and pull out the recipe the site publishes for search engines (schema.org Recipe JSON-LD).
//
// Instagram and TikTok posts are different: they publish no recipe, so the function reads the post's
// caption instead (Instagram's public embed page, TikTok's video page) and returns { caption }.
// The phone sorts it like a pasted caption.
//
// Only signed-in members of a kitchen can use it. It refuses links to private or local addresses,
// checks every redirect the same way, stops after a few seconds, and reads at most 3 MB.
//
// Deploy:  supabase functions deploy recipe
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { instagramEmbedUrl, isPrivateIp, isTikTok, parseInstagramCaption, parseRecipeHtml, parseTikTokCaption, safeRecipeUrl } from '../_shared/recipe.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 4;
const TIMEOUT_MS = 9000;
const UA = 'Mozilla/5.0 (compatible; DuoKitchensRecipeImport/1.0; +https://citrus-lemonjelly.github.io/duo-kitchens/)';

class Refused extends Error {}

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

/** Every address the host name points to must be public. */
async function checkHost(host: string): Promise<void> {
  const found: string[] = [];
  for (const type of ['A', 'AAAA'] as const) {
    try {
      found.push(...(await Deno.resolveDns(host, type)));
    } catch {
      // No records of this type.
    }
  }
  if (!found.length) throw new Refused('no_host');
  if (found.some(isPrivateIp)) throw new Refused('blocked');
}

async function readCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      break; // the recipe data is almost always near the top; read what we have
    }
    chunks.push(value);
  }
  const all = new Uint8Array(chunks.reduce((n, c) => n + c.byteLength, 0));
  let at = 0;
  for (const c of chunks) {
    all.set(c, at);
    at += c.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(all);
}

/** Fetches a page, following redirects by hand so each hop is checked. */
async function fetchPage(start: URL, signal: AbortSignal): Promise<{ html: string; url: URL }> {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await checkHost(url.hostname);
    const res = await fetch(url, {
      redirect: 'manual',
      signal,
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'en' },
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      await res.body?.cancel();
      const next = loc ? safeRecipeUrl(new URL(loc, url).href) : null;
      if (!next) throw new Refused('blocked');
      url = next;
      continue;
    }
    if (!res.ok) {
      await res.body?.cancel();
      throw new Refused('fetch_failed');
    }
    const type = res.headers.get('content-type') ?? '';
    if (type && !/html|xml/i.test(type)) {
      await res.body?.cancel();
      throw new Refused('not_a_page');
    }
    return { html: await readCapped(res), url };
  }
  throw new Refused('fetch_failed');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply({ error: 'method' }, 405);

  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: who, error: authErr } = await admin.auth.getUser(token);
    if (authErr || !who.user) return reply({ error: 'not_signed_in' }, 401);
    const { data: member } = await admin.from('kitchen_members').select('kitchen_id').eq('user_id', who.user.id).maybeSingle();
    if (!member) return reply({ error: 'no_kitchen' }, 403);

    const { url: raw } = (await req.json().catch(() => ({}))) as { url?: unknown };
    const start = typeof raw === 'string' ? safeRecipeUrl(raw) : null;
    if (!start) return reply({ error: 'bad_link' });

    const ig = instagramEmbedUrl(start);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    let page: { html: string; url: URL };
    try {
      page = await fetchPage(ig ?? start, ctl.signal);
    } catch (e) {
      return reply({ error: e instanceof Refused ? e.message : 'fetch_failed' });
    } finally {
      clearTimeout(timer);
    }

    if (ig) {
      const caption = parseInstagramCaption(page.html);
      return reply(caption ? { caption, site: 'instagram.com' } : { error: 'no_caption' });
    }
    if (isTikTok(start)) {
      const caption = parseTikTokCaption(page.html);
      return reply(caption ? { caption, site: 'tiktok.com' } : { error: 'no_caption' });
    }

    const recipe = parseRecipeHtml(page.html);
    if (!recipe) return reply({ error: 'no_recipe' });
    return reply({ recipe: { ...recipe, site: page.url.hostname.replace(/^www\./, '') } });
  } catch (_e) {
    return reply({ error: 'failed' }, 500);
  }
});
