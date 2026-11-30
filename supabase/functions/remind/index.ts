// Supabase Edge Function: the weekly reminders. A database cron job (supabase/remind.sql) calls it
// a few minutes past every hour; each phone with notifications on gets a reminder when it's
// Thursday 6pm or Friday 9am where that phone is (rules in _shared/remind.ts).
//
// Only the cron job may call it: it sends the REMIND_KEY secret in the x-remind-key header.
// Deploy:  supabase functions deploy remind --no-verify-jwt
// Secrets: supabase secrets set REMIND_KEY=<random>  (the same value is kept in the database vault)
import { createClient } from 'jsr:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { reminderFor, type Slot } from '../_shared/remind.ts';

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** Compares two secrets without leaking how much of them matched. */
function same(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply({ error: 'method' }, 405);
  const key = Deno.env.get('REMIND_KEY') ?? '';
  if (key.length < 32 || !same(req.headers.get('x-remind-key') ?? '', key)) return reply({ error: 'forbidden' }, 403);

  try {
    const pub = Deno.env.get('VAPID_PUBLIC_KEY');
    const priv = Deno.env.get('VAPID_PRIVATE_KEY');
    if (!pub || !priv) return reply({ sent: 0, reason: 'push_not_configured' });
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: subs, error } = await admin
      .from('push_subscriptions')
      .select('endpoint, keys, user_id, kitchen_id, tz')
      .eq('reminders', true)
      .not('tz', 'is', null)
      .limit(5000);
    if (error) throw error;
    if (!subs?.length) return reply({ sent: 0 });

    const kitchens = [...new Set(subs.map((s) => s.kitchen_id as string))];
    const [{ data: members }, { data: states }] = await Promise.all([
      admin.from('kitchen_members').select('kitchen_id, user_id, slot').in('kitchen_id', kitchens),
      admin.from('kitchen_state').select('kitchen_id, data').in('kitchen_id', kitchens),
    ]);
    const slotOf = new Map((members ?? []).map((m) => [`${m.kitchen_id}:${m.user_id}`, m.slot as Slot]));
    const size = new Map<string, number>();
    for (const m of members ?? []) size.set(m.kitchen_id, (size.get(m.kitchen_id) ?? 0) + 1);
    const game = new Map((states ?? []).map((s) => [s.kitchen_id as string, s.data]));

    webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') || 'mailto:duo-kitchens@example.com', pub, priv);
    const now = new Date();
    let sent = 0;
    await Promise.all(
      subs.map(async (s) => {
        const slot = slotOf.get(`${s.kitchen_id}:${s.user_id}`);
        if (!slot) return;
        const msg = reminderFor(now, String(s.tz), game.get(s.kitchen_id), slot, (size.get(s.kitchen_id) ?? 0) >= 2);
        if (!msg) return;
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(msg), { TTL: 60 * 60 * 3 });
          sent++;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
        }
      }),
    );
    return reply({ sent });
  } catch (_e) {
    return reply({ error: 'failed' }, 500);
  }
});
