// Supabase Edge Function: sends your partner a phone notification.
// The app calls it after sealing, opening, a lifeline, finishing dinner, a nudge, or a review.
// The text is built here from the saved game, so a client can only trigger messages that are true.
//
// Deploy:  supabase functions deploy ping
// Secrets: supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@example.com
import { createClient } from 'jsr:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

type Slot = 'a' | 'b';
type Kind = 'sealed' | 'opened' | 'lifeline' | 'done' | 'nudge' | 'rated';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

// deno-lint-ignore no-explicit-any
function buildMessage(kind: Kind, data: any, sender: Slot): { title: string; body: string; tag: string } | null {
  const names = data?.names ?? {};
  const name = (s: Slot) => String(names[s] || 'Your partner').slice(0, 24);
  const r = data?.round ?? null;
  const me = name(sender);
  switch (kind) {
    case 'sealed':
      if (!r || r.status !== 'sealed' || r.picker !== sender) return null;
      return { title: 'Your envelope has arrived', body: `${me} picked this weekend's dinner. Tap to open it.`, tag: 'duo-envelope' };
    case 'nudge':
      if (!r || r.status !== 'sealed' || r.picker !== sender) return null;
      return { title: `A nudge from ${me}`, body: 'Your envelope is sealed and waiting for you.', tag: 'duo-envelope' };
    case 'opened':
      if (!r || r.status !== 'opened' || r.cook !== sender) return null;
      return { title: `${me} opened the envelope`, body: `${String(r.cuisine).slice(0, 40)} night is on.`, tag: 'duo-round' };
    case 'lifeline':
      if (!r || !r.lifeline || r.cook !== sender) return null;
      return { title: 'Lifeline!', body: `${me} needs help with ${String(r.lifeline.task).toLowerCase().slice(0, 40)}.`, tag: 'duo-lifeline' };
    case 'done':
      if (r || !data?.lastCuisine) return null;
      return { title: 'Stamped in the passport', body: `${me} finished ${String(data.lastCuisine).slice(0, 40)} night. Next weekend, you cook.`, tag: 'duo-round' };
    default:
      return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply({ error: 'method' }, 405);

  try {
    const pub = Deno.env.get('VAPID_PUBLIC_KEY');
    const priv = Deno.env.get('VAPID_PRIVATE_KEY');
    if (!pub || !priv) return reply({ sent: 0, reason: 'push_not_configured' });

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: who, error: authErr } = await admin.auth.getUser(token);
    if (authErr || !who.user) return reply({ error: 'not_signed_in' }, 401);

    const { kind, entry } = (await req.json().catch(() => ({}))) as { kind?: Kind; entry?: string };
    const { data: me } = await admin
      .from('kitchen_members')
      .select('kitchen_id, slot')
      .eq('user_id', who.user.id)
      .maybeSingle();
    if (!me) return reply({ error: 'no_kitchen' }, 403);

    const { data: members } = await admin.from('kitchen_members').select('user_id').eq('kitchen_id', me.kitchen_id);
    const partner = (members ?? []).find((m) => m.user_id !== who.user.id);
    if (!partner) return reply({ sent: 0, reason: 'no_partner' });

    const { data: state } = await admin.from('kitchen_state').select('data').eq('kitchen_id', me.kitchen_id).single();
    let msg = kind && kind !== 'rated' ? buildMessage(kind, state?.data, me.slot as Slot) : null;
    if (kind === 'rated' && typeof entry === 'string' && /^[0-9a-f-]{36}$/i.test(entry)) {
      // A review: only the picker of that dinner, in this kitchen, once it has paws.
      const { data: e } = await admin
        .from('passport_entries')
        .select('recipe, cuisine, picker, rating, note')
        .eq('id', entry)
        .eq('kitchen_id', me.kitchen_id)
        .maybeSingle();
      if (e && e.picker === me.slot && e.rating >= 1 && e.rating <= 5) {
        const names = state?.data?.names ?? {};
        const who = String(names[me.slot] || 'Your partner').slice(0, 24);
        const dish = String(e.recipe || `${e.cuisine} night`).slice(0, 60);
        const note = String(e.note ?? '').slice(0, 120);
        msg = {
          title: `${who} gave ${dish} ${e.rating} ${e.rating === 1 ? 'paw' : 'paws'}`,
          body: note ? `"${note}"` : 'Tap to see it in the passport.',
          tag: 'duo-review',
        };
      }
    }
    if (!msg) return reply({ error: 'nothing_to_send' }, 400);

    const { data: subs } = await admin.from('push_subscriptions').select('endpoint, keys').eq('user_id', partner.user_id);
    webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') || 'mailto:duo-kitchens@example.com', pub, priv);

    let sent = 0;
    await Promise.all(
      (subs ?? []).map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(msg), { TTL: 60 * 60 * 12 });
          sent++;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          // The phone unsubscribed or the browser was reset: forget that address.
          if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
        }
      }),
    );
    return reply({ sent });
  } catch (_e) {
    return reply({ error: 'failed' }, 500);
  }
});
