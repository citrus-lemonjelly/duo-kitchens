// The shared kitchen: Supabase auth, one game document per kitchen (version-checked),
// passport rows, private photo storage, realtime updates, and web push.
import { createClient, type RealtimeChannel, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { CaptionOnly, sortCaption, splitLongStep } from '../game/caption';
import { DEFAULT_CATS } from '../game/cats';
import { cleanCourses } from '../game/courses';
import { cleanCard, cleanGrocery, cleanGroceryPatch, cleanLine, cleanPlan, cleanRecipe, cleanReview, cleanSaved, cleanMenu, finishRound, normalizeGame, normalizeGrocery, normalizeMenu, normalizePlan } from '../game/rules';
import { dayKey } from '../game/calendar';
import { tidyCard } from '../game/tidy';
import { applyQueue, isNetworkError, localMarkId, parseQueue, queueOp, type QueuedOp } from '../game/offline';
import type { Entry, GameState, GroceryRow, Menu, Plan, SavedRecipe, Slot } from '../game/types';
import { byNewest, emptySnapshot, groceryOldest, menuOrder, planByDay, savedNewest, type Duo, type DuoSnapshot, type ImportedRecipe, type PingKind, type PushState } from './types';

/** What to say when a recipe link can't be read, by the reason the import function gives. */
const IMPORT_ERRORS: Record<string, string> = {
  bad_link: "That doesn't look like a web link. Copy the address of the recipe page and paste it here.",
  blocked: "That link can't be opened from here. Try the recipe's public web page.",
  no_host: "Couldn't find that website. Check the link for typos.",
  fetch_failed: "Couldn't open that page. The site may be down or blocking imports. Type the name and keep the link in the notes instead.",
  not_a_page: "That link isn't a web page. Paste the link to the recipe page itself.",
  no_recipe: "That page doesn't share its recipe in a way we can read. Type the name yourself and keep the link in the notes.",
  no_caption: "Couldn't read that post's caption. It may be private. Copy the caption from the post and paste it in.",
  not_signed_in: 'Sign in again to import recipes.',
  no_kitchen: 'Join a kitchen to import recipes.',
  failed: "Importing didn't work just now. Check your connection and try again.",
};

interface EntryRow {
  id: string;
  cuisine: string;
  recipe: string;
  chef: string;
  picker: string;
  cooked_at: string;
  wild: boolean;
  lifeline: string | null;
  photo_path: string | null;
  link: string | null;
  card: unknown;
  rating: number | null;
  note: string | null;
}

const ENTRY_COLS = 'id, cuisine, recipe, chef, picker, cooked_at, wild, lifeline, photo_path, link, card, rating, note';
const slotOf = (s: string): Slot => (s === 'b' ? 'b' : 'a');
const toEntry = (r: EntryRow): Entry => ({
  id: r.id,
  cuisine: r.cuisine,
  recipe: r.recipe,
  chef: slotOf(r.chef),
  picker: slotOf(r.picker),
  cookedAt: r.cooked_at,
  wild: r.wild,
  lifeline: r.lifeline,
  photoPath: r.photo_path,
  link: r.link ?? '',
  card: cleanCard(r.card),
  rating: typeof r.rating === 'number' && r.rating >= 1 && r.rating <= 5 ? r.rating : null,
  note: r.note ?? '',
});

interface SavedRow {
  id: string;
  cuisine: string;
  recipe: string;
  link: string | null;
  card: unknown;
  note: string | null;
  added_by: string;
  created_at: string;
}
const SAVED_COLS = 'id, cuisine, recipe, link, card, note, added_by, created_at';
const toSaved = (r: SavedRow): SavedRecipe => ({
  id: r.id,
  cuisine: cleanLine(r.cuisine, 40),
  recipe: cleanLine(r.recipe, 160),
  link: r.link ?? '',
  card: cleanCard(r.card),
  note: r.note ?? '',
  addedBy: slotOf(r.added_by),
  savedAt: r.created_at,
});

interface GroceryDbRow {
  id: string;
  kind: string;
  text: string;
  cuisine: string | null;
  ingredients: unknown;
  makes: number | null;
  servings: number | null;
  done: boolean | null;
  added_by: string;
  created_at: string;
}
const GROCERY_COLS = 'id, kind, text, cuisine, ingredients, makes, servings, done, added_by, created_at';
const toGrocery = (r: GroceryDbRow): GroceryRow | null =>
  normalizeGrocery({
    id: r.id,
    kind: r.kind as GroceryRow['kind'],
    text: r.text,
    cuisine: r.cuisine ?? '',
    ingredients: Array.isArray(r.ingredients) ? (r.ingredients as string[]) : [],
    makes: r.makes,
    servings: r.servings ?? 2,
    done: !!r.done,
    addedBy: slotOf(r.added_by),
    addedAt: r.created_at,
  });

interface PlanRow {
  id: string;
  day: string;
  cuisine: string | null;
  recipe: string;
  link: string | null;
  card: unknown;
  cook: string;
  note: string | null;
  added_by: string;
  created_at: string;
}
const PLAN_COLS = 'id, day, cuisine, recipe, link, card, cook, note, added_by, created_at';

interface MenuRow {
  id: string;
  name: string;
  day: string | null;
  serves: number;
  items: unknown;
  note: string;
  added_by: string;
  created_at: string;
}
const MENU_COLS = 'id, name, day, serves, items, note, added_by, created_at';
const toMenu = (r: MenuRow): Menu | null =>
  normalizeMenu({ id: r.id, name: r.name, day: r.day, serves: r.serves, items: r.items as Menu['items'], note: r.note, addedBy: r.added_by as Slot, addedAt: r.created_at });
const toPlan = (r: PlanRow): Plan | null =>
  normalizePlan({
    id: r.id,
    day: r.day,
    cuisine: r.cuisine ?? '',
    recipe: r.recipe,
    link: r.link ?? '',
    card: r.card as Plan['card'],
    cook: r.cook as Plan['cook'],
    note: r.note ?? '',
    addedBy: slotOf(r.added_by),
    addedAt: r.created_at,
  });

/** This phone's time zone, so weekly reminders arrive on Thursday evening where you are. */
const timeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone?.slice(0, 64) || null;
  } catch {
    return null;
  }
};

/** Turns server error codes into sentences for the screen. */
function friendly(err: unknown): Error {
  const msg = String((err as { message?: string })?.message ?? err ?? '');
  const map: Array<[RegExp, string]> = [
    [/bad_code/, "That code doesn't match a kitchen. Check it with your partner."],
    [/kitchen_full/, 'That kitchen already has two cooks.'],
    [/names_required/, 'Add both names to start.'],
    [/Invalid login credentials/i, "That email and password don't match."],
    [/Email not confirmed/i, 'Confirm your email first. The link is in your inbox.'],
    [/User already registered/i, 'That email already has an account. Sign in instead.'],
    [/Password should be/i, 'Use a password with at least 6 characters.'],
    [/rate limit/i, 'Too many tries. Wait a minute and try again.'],
    [/Failed to fetch|NetworkError|Load failed/i, "Can't reach the kitchen. Check your connection."],
  ];
  for (const [re, text] of map) if (re.test(msg)) return new Error(text);
  return new Error(msg || 'Something went wrong. Try again.');
}

function isIOS(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
function isStandalone(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
}
function vapidKey(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function createSupabaseDuo(url: string, anonKey: string, vapidPublic: string | undefined): Duo {
  const sb: SupabaseClient = createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'duo-kitchens-auth' },
  });

  let snap: DuoSnapshot = emptySnapshot('loading');
  let session: Session | null = null;
  let kitchenId: string | null = null;
  let version = 0;
  let channel: RealtimeChannel | null = null;
  let loadToken = 0;
  const listeners = new Set<() => void>();
  const signed = new Map<string, { url: string; until: number }>();

  function set(patch: Partial<DuoSnapshot>) {
    snap = { ...snap, ...patch };
    listeners.forEach((fn) => fn());
  }

  function upsertEntry(e: Entry) {
    const rest = snap.entries.filter((x) => x.id !== e.id);
    set({ entries: [e, ...rest].sort(byNewest) });
  }

  function upsertSaved(r: SavedRecipe) {
    const rest = snap.saved.filter((x) => x.id !== r.id);
    set({ saved: [r, ...rest].sort(savedNewest) });
  }

  function upsertGrocery(r: GroceryRow | null) {
    if (!r) return;
    const rest = snap.groceries.filter((x) => x.id !== r.id);
    set({ groceries: [...rest, r].sort(groceryOldest) });
  }

  // ---- Grocery ticks without signal (see game/offline.ts)
  const QUEUE_KEY = 'duo-grocery-queue';
  let queue: QueuedOp[] = [];
  let flushing = false;

  function loadQueue(k: string) {
    try { queue = parseQueue(JSON.parse(localStorage.getItem(QUEUE_KEY) ?? 'null'), k); } catch { queue = []; }
    set({ queued: queue.length });
  }
  function saveQueue() {
    try {
      if (queue.length) localStorage.setItem(QUEUE_KEY, JSON.stringify({ kitchen: kitchenId, ops: queue }));
      else localStorage.removeItem(QUEUE_KEY);
    } catch { /* private mode: the queue lasts while the app is open */ }
    set({ queued: queue.length });
  }
  /** Shows an op on this phone straight away. */
  function applyLocal(ops: QueuedOp[]) {
    if (!snap.me) return;
    set({ groceries: applyQueue(snap.groceries, ops, snap.me, new Date().toISOString()).sort(groceryOldest) });
  }
  /** Sends one op to the kitchen. Throws the raw error so the caller can tell no-signal from no. */
  async function sendOp(op: QueuedOp) {
    const k = kitchenId;
    const me = snap.me;
    if (!k || !me) return;
    if (op.t === 'update') {
      const { data, error } = await sb.from('grocery_items').update(cleanGroceryPatch(op.patch)).eq('id', op.id).select(GROCERY_COLS).single();
      if (error) throw error;
      upsertGrocery(toGrocery(data as GroceryDbRow));
    } else if (op.on) {
      const c = cleanGrocery({ kind: op.kind, text: op.key });
      const { data, error } = await sb.from('grocery_items').insert({ ...c, kitchen_id: k, added_by: me }).select(GROCERY_COLS).single();
      // Both phones ticked the same line at once: it's ticked either way.
      if (error && (error as { code?: string }).code !== '23505') throw error;
      const local = localMarkId(op.kind, op.key);
      if (snap.groceries.some((g) => g.id === local)) set({ groceries: snap.groceries.filter((g) => g.id !== local) });
      if (data) upsertGrocery(toGrocery(data as GroceryDbRow));
    } else {
      const { error } = await sb.from('grocery_items').delete().eq('kitchen_id', k).eq('kind', op.kind).eq('text', op.key);
      if (error) throw error;
    }
  }
  /** Sends whatever waited for signal, oldest first. Stops at the first op that still can't get through. */
  async function flush() {
    if (flushing || !queue.length || !kitchenId) return;
    flushing = true;
    try {
      while (queue.length) {
        try {
          await sendOp(queue[0]!);
        } catch (e) {
          if (isNetworkError(e, navigator.onLine)) break;
          // The kitchen said no (the line was cleared meanwhile, say): let it go.
        }
        queue = queue.slice(1);
        saveQueue();
      }
    } finally {
      flushing = false;
    }
  }
  /** A tick: shown at once, sent now if there's signal, kept for later if not. */
  async function tickOp(op: QueuedOp) {
    const before = snap.groceries;
    applyLocal([op]);
    if (queue.length || !navigator.onLine) {
      queue = queueOp(queue, op);
      saveQueue();
      return;
    }
    try {
      await sendOp(op);
    } catch (e) {
      if (isNetworkError(e, navigator.onLine)) {
        queue = queueOp(queue, op);
        saveQueue();
        return;
      }
      set({ groceries: before });
      throw friendly(e);
    }
  }
  window.addEventListener('online', () => { void refresh(); });

  function upsertPlan(r: Plan | null) {
    if (!r) return;
    const rest = snap.plans.filter((x) => x.id !== r.id && x.day !== r.day);
    set({ plans: [...rest, r].sort(planByDay) });
  }

  function upsertMenu(r: Menu | null) {
    if (!r) return;
    set({ menus: [...snap.menus.filter((x) => x.id !== r.id), r].sort(menuOrder) });
  }

  function teardown() {
    if (channel) void sb.removeChannel(channel);
    channel = null;
    kitchenId = null;
    version = 0;
  }

  async function fetchState(k: string): Promise<{ game: GameState; version: number }> {
    const { data, error } = await sb.from('kitchen_state').select('data, version').eq('kitchen_id', k).single();
    if (error) throw error;
    return { game: normalizeGame(data.data), version: data.version as number };
  }

  async function refresh() {
    const k = kitchenId;
    if (!k) return;
    await flush();
    try {
      const [st, en, mem, sv, gr, pl, tg, mn] = await Promise.all([
        fetchState(k),
        sb.from('passport_entries').select(ENTRY_COLS).eq('kitchen_id', k).order('cooked_at', { ascending: false }).limit(300),
        sb.from('kitchen_members').select('slot').eq('kitchen_id', k),
        sb.from('saved_recipes').select(SAVED_COLS).eq('kitchen_id', k).order('created_at', { ascending: false }).limit(500),
        sb.from('grocery_items').select(GROCERY_COLS).eq('kitchen_id', k).order('created_at', { ascending: true }).limit(600),
        sb.from('planned_dinners').select(PLAN_COLS).eq('kitchen_id', k).order('day', { ascending: false }).limit(400),
        sb.from('recipe_tags').select('dish, courses').eq('kitchen_id', k).limit(2000),
        sb.from('menus').select(MENU_COLS).eq('kitchen_id', k).order('created_at', { ascending: false }).limit(200),
      ]);
      if (k !== kitchenId) return;
      if (st.version >= version) {
        version = st.version;
        set({ game: st.game });
      }
      if (!en.error) set({ entries: (en.data as EntryRow[]).map(toEntry) });
      if (!mem.error) set({ partnerJoined: (mem.data ?? []).length >= 2 });
      // Before the saved_recipes table exists this errors, and the book just shows no saved recipes.
      if (!sv.error) set({ saved: (sv.data as SavedRow[]).map(toSaved) });
      // The same for the grocery list before its table exists.
      if (!gr.error) {
        const rows = (gr.data as GroceryDbRow[]).map(toGrocery).filter((r): r is GroceryRow => !!r);
        // Ticks still waiting for signal stay ticked on this phone.
        set({ groceries: queue.length && snap.me ? applyQueue(rows, queue, snap.me, new Date().toISOString()).sort(groceryOldest) : rows });
      }
      if (!pl.error) set({ plans: (pl.data as PlanRow[]).map(toPlan).filter((r): r is Plan => !!r).sort(planByDay) });
      if (!mn.error) set({ menus: (mn.data as MenuRow[]).map(toMenu).filter((r): r is Menu => !!r).sort(menuOrder) });
      if (!tg.error) set({ tags: Object.fromEntries((tg.data as Array<{ dish: string; courses: unknown }>).map((r) => [r.dish, cleanCourses(r.courses)])) });
    } catch {
      /* keep showing what we have; the next refresh will catch up */
    }
  }

  function listen(k: string) {
    channel = sb
      .channel(`kitchen:${k}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'kitchen_state', filter: `kitchen_id=eq.${k}` }, (p) => {
        const row = p.new as { data: unknown; version: number };
        if (row.version > version) {
          version = row.version;
          set({ game: normalizeGame(row.data) });
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'passport_entries', filter: `kitchen_id=eq.${k}` }, (p) => {
        if (p.eventType === 'DELETE') {
          const id = (p.old as { id?: string }).id;
          if (id) set({ entries: snap.entries.filter((e) => e.id !== id) });
        } else {
          upsertEntry(toEntry(p.new as EntryRow));
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'saved_recipes', filter: `kitchen_id=eq.${k}` }, (p) => {
        if (p.eventType === 'DELETE') {
          const id = (p.old as { id?: string }).id;
          if (id) set({ saved: snap.saved.filter((r) => r.id !== id) });
        } else {
          upsertSaved(toSaved(p.new as SavedRow));
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'grocery_items', filter: `kitchen_id=eq.${k}` }, (p) => {
        if (p.eventType === 'DELETE') {
          const id = (p.old as { id?: string }).id;
          if (id) set({ groceries: snap.groceries.filter((r) => r.id !== id) });
        } else {
          upsertGrocery(toGrocery(p.new as GroceryDbRow));
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'planned_dinners', filter: `kitchen_id=eq.${k}` }, (p) => {
        if (p.eventType === 'DELETE') {
          const id = (p.old as { id?: string }).id;
          if (id) set({ plans: snap.plans.filter((r) => r.id !== id) });
        } else {
          upsertPlan(toPlan(p.new as PlanRow));
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menus', filter: `kitchen_id=eq.${k}` }, (p) => {
        if (p.eventType === 'DELETE') {
          const id = (p.old as { id?: string }).id;
          if (id) set({ menus: snap.menus.filter((r) => r.id !== id) });
        } else {
          upsertMenu(toMenu(p.new as MenuRow));
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'recipe_tags', filter: `kitchen_id=eq.${k}` }, (p) => {
        if (p.eventType === 'DELETE') {
          const dish = (p.old as { dish?: string }).dish;
          if (dish) {
            const { [dish]: _gone, ...rest } = snap.tags;
            set({ tags: rest });
          }
        } else {
          const r = p.new as { dish?: string; courses?: unknown };
          if (r.dish) set({ tags: { ...snap.tags, [r.dish]: cleanCourses(r.courses) } });
        }
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'kitchen_members', filter: `kitchen_id=eq.${k}` }, () => {
        set({ partnerJoined: true });
      })
      .subscribe((status) => {
        // Catch anything that changed while the connection was down.
        if (status === 'SUBSCRIBED') void refresh();
      });
  }

  async function loadKitchen() {
    const mine = ++loadToken;
    const uid = session?.user.id;
    if (!uid) return;
    try {
      const { data: m, error } = await sb.from('kitchen_members').select('kitchen_id, slot').eq('user_id', uid).maybeSingle();
      if (error) throw error;
      if (mine !== loadToken) return;
      if (!m) {
        teardown();
        set({ ...emptySnapshot('no-kitchen'), email: session?.user.email ?? null });
        return;
      }
      const k = m.kitchen_id as string;
      const { data: kit } = await sb.from('kitchens').select('invite_code').eq('id', k).single();
      teardown();
      kitchenId = k;
      set({ me: slotOf(m.slot as string), inviteCode: (kit?.invite_code as string) ?? null, email: session?.user.email ?? null });
      loadQueue(k);
      await refresh();
      if (mine !== loadToken) return;
      set({ phase: 'ready', error: null });
      listen(k);
      void syncTimeZone();
    } catch (e) {
      if (mine === loadToken) set({ phase: 'error', error: friendly(e).message });
    }
  }

  sb.auth.onAuthStateChange((event, s) => {
    // Supabase asks that other calls not run inside this callback, so defer them.
    setTimeout(() => {
      session = s;
      if (event === 'PASSWORD_RECOVERY') {
        set({ phase: 'recovery' });
        return;
      }
      if (!s) {
        teardown();
        loadToken++;
        set(emptySnapshot('signed-out'));
        return;
      }
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        if (snap.phase === 'recovery' && event !== 'USER_UPDATED') return;
        if (event === 'SIGNED_IN' && snap.phase === 'ready' && kitchenId) return; // token refresh on tab focus
        void loadKitchen();
      }
    }, 0);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void refresh();
  });

  async function currentSub(): Promise<PushSubscription | null> {
    const reg = await navigator.serviceWorker?.getRegistration();
    return (await reg?.pushManager?.getSubscription()) ?? null;
  }

  // Phones that turned on notifications before reminders existed have no time zone saved; keep it current.
  async function syncTimeZone() {
    try {
      const sub = await currentSub();
      const tz = timeZone();
      if (sub && tz) await sb.from('push_subscriptions').update({ tz }).eq('endpoint', sub.endpoint);
    } catch {
      /* reminders just wait until next time */
    }
  }

  async function pushState(): Promise<PushState> {
    if (!vapidPublic) return 'not-configured';
    if (isIOS() && !isStandalone()) return 'needs-install';
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
    if (Notification.permission === 'denied') return 'blocked';
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return 'unsupported'; // dev server: no service worker
    return (await reg.pushManager.getSubscription()) ? 'on' : 'off';
  }

  const duo: Duo = {
    kind: 'cloud',
    snapshot: () => snap,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw friendly(error);
    },
    async signUp(email, password) {
      const { data, error } = await sb.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: location.origin + location.pathname },
      });
      if (error) throw friendly(error);
      return !data.session;
    },
    async sendReset(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + location.pathname });
      if (error) throw friendly(error);
    },
    async setPassword(password) {
      const { error } = await sb.auth.updateUser({ password });
      if (error) throw friendly(error);
      set({ phase: 'loading' });
      await loadKitchen();
    },
    async signOut() {
      try {
        const sub = await currentSub();
        if (sub) {
          await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
          await sub.unsubscribe();
        }
      } catch {
        /* signing out matters more */
      }
      await sb.auth.signOut();
    },

    async createKitchen(myName, partnerName, firstPicker) {
      const { data, error } = await sb.rpc('create_kitchen', { my_name: myName, partner_name: partnerName, first_picker: firstPicker });
      if (error) throw friendly(error);
      // Kitchens saved without a cat lineup show the original three cats, so give new ones the starters.
      const k = (data as { kitchenId?: string } | null)?.kitchenId;
      if (k) {
        const { data: st } = await sb.from('kitchen_state').select('data, version').eq('kitchen_id', k).single();
        const raw = st?.data as Record<string, unknown> | undefined;
        if (st && raw && !Array.isArray(raw.cats)) {
          await sb.from('kitchen_state').update({ data: { ...raw, cats: DEFAULT_CATS }, version: st.version + 1 }).eq('kitchen_id', k).eq('version', st.version);
        }
      }
      await loadKitchen();
    },
    async joinKitchen(code) {
      const { error } = await sb.rpc('join_kitchen', { invite: code });
      if (error) throw friendly(error);
      await loadKitchen();
    },

    async update(fn) {
      const k = kitchenId;
      if (!k || !snap.game) throw new Error('Your kitchen is still loading.');
      let cur = snap.game;
      let v = version;
      for (let attempt = 0; attempt < 4; attempt++) {
        const next = fn(cur); // rule errors stop here, before anything is saved
        const { data, error } = await sb
          .from('kitchen_state')
          .update({ data: next, version: v + 1, updated_at: new Date().toISOString() })
          .eq('kitchen_id', k)
          .eq('version', v)
          .select('version');
        if (error) throw friendly(error);
        if (data && data.length) {
          if (v + 1 > version) {
            version = v + 1;
            set({ game: next });
          }
          return next;
        }
        // The other phone saved first: start again from what it saved.
        const latest = await fetchState(k);
        cur = latest.game;
        v = latest.version;
        version = Math.max(version, v);
        set({ game: cur });
      }
      throw new Error('Your partner is changing things right now. Try again in a moment.');
    },

    async finish() {
      const k = kitchenId;
      if (!k || !snap.game) throw new Error('Your kitchen is still loading.');
      let cur = snap.game;
      let v = version;
      for (let attempt = 0; attempt < 4; attempt++) {
        const { game, entry } = finishRound(cur);
        const { data, error } = await sb.rpc('finish_round', { k, expected_version: v, next_data: game, entry });
        if (!error) {
          const res = data as { id: string; version: number };
          if (res.version > version) {
            version = res.version;
            set({ game });
          }
          upsertEntry({ ...entry, id: res.id, cookedAt: new Date().toISOString(), photoPath: null, rating: null, note: '' });
          return res.id;
        }
        if (!/version_conflict/.test(error.message)) throw friendly(error);
        const latest = await fetchState(k);
        cur = latest.game;
        v = latest.version;
        version = Math.max(version, v);
        set({ game: cur });
      }
      throw new Error('Your partner is changing things right now. Try again in a moment.');
    },

    async setPhoto(entryId, photo) {
      const k = kitchenId;
      if (!k) throw new Error('Your kitchen is still loading.');
      const ext = photo.type === 'image/png' ? 'png' : photo.type === 'image/webp' ? 'webp' : 'jpg';
      const path = `${k}/${entryId}-${Date.now()}.${ext}`;
      const old = snap.entries.find((e) => e.id === entryId)?.photoPath ?? null;
      const up = await sb.storage.from('photos').upload(path, photo, { contentType: photo.type || 'image/jpeg', upsert: false });
      if (up.error) throw friendly(up.error);
      const { data, error } = await sb.from('passport_entries').update({ photo_path: path }).eq('id', entryId).select(ENTRY_COLS).single();
      if (error) throw friendly(error);
      upsertEntry(toEntry(data as EntryRow));
      if (old) void sb.storage.from('photos').remove([old]);
    },

    async rateEntry(entryId, rating, note) {
      const review = cleanReview(rating, note);
      const { data, error } = await sb.from('passport_entries').update(review).eq('id', entryId).select(ENTRY_COLS).single();
      if (error) throw friendly(error);
      upsertEntry(toEntry(data as EntryRow));
    },

    async setRecipe(entryId, link, card) {
      const recipe = cleanRecipe(link, card);
      const { data, error } = await sb.from('passport_entries').update(recipe).eq('id', entryId).select(ENTRY_COLS).single();
      if (error) throw friendly(error);
      upsertEntry(toEntry(data as EntryRow));
    },

    async saveRecipe(input) {
      const k = kitchenId;
      const me = snap.me;
      if (!k || !me) throw new Error('Join a kitchen to save recipes.');
      const row = { ...cleanSaved(input), kitchen_id: k, added_by: me };
      const { data, error } = await sb.from('saved_recipes').insert(row).select(SAVED_COLS).single();
      if (error) throw friendly(error);
      const r = toSaved(data as SavedRow);
      upsertSaved(r);
      return r.id;
    },

    async updateSaved(id, link, card) {
      const recipe = cleanRecipe(link, card);
      const { data, error } = await sb.from('saved_recipes').update(recipe).eq('id', id).select(SAVED_COLS).single();
      if (error) throw friendly(error);
      upsertSaved(toSaved(data as SavedRow));
    },

    async removeSaved(id) {
      const { error } = await sb.from('saved_recipes').delete().eq('id', id);
      if (error) throw friendly(error);
      set({ saved: snap.saved.filter((r) => r.id !== id) });
    },

    async addGrocery(input) {
      const k = kitchenId;
      const me = snap.me;
      if (!k || !me) throw new Error('Join a kitchen to keep a grocery list.');
      const c = cleanGrocery(input);
      if (c.kind !== 'recipe' && c.kind !== 'extra') {
        const same = snap.groceries.find((g) => g.kind === c.kind && g.text.toLowerCase() === c.text.toLowerCase());
        if (same) return same.id;
      }
      const { data, error } = await sb.from('grocery_items').insert({ ...c, kitchen_id: k, added_by: me }).select(GROCERY_COLS).single();
      if (error) throw friendly(error);
      const r = toGrocery(data as GroceryDbRow);
      upsertGrocery(r);
      return r?.id ?? '';
    },

    async updateGrocery(id, patch) {
      // Ticks feel instant, and wait on the phone when there's no signal.
      await tickOp({ t: 'update', id, patch: cleanGroceryPatch(patch) });
    },

    async removeGrocery(id) {
      const { error } = await sb.from('grocery_items').delete().eq('id', id);
      if (error) throw friendly(error);
      set({ groceries: snap.groceries.filter((r) => r.id !== id) });
    },

    async markGrocery(kind, key, on) {
      const k = kitchenId;
      const me = snap.me;
      if (!k || !me) throw new Error('Join a kitchen to keep a grocery list.');
      const marks = snap.groceries.filter((g) => g.kind === kind && g.text === key);
      if (on && marks.length) return;
      await tickOp({ t: 'mark', kind, key, on });
    },

    async clearGroceries() {
      const k = kitchenId;
      if (!k) return;
      const { error } = await sb.from('grocery_items').delete().eq('kitchen_id', k).neq('kind', 'staple');
      if (error) throw friendly(error);
      set({ groceries: snap.groceries.filter((g) => g.kind === 'staple') });
    },

    async planDinner(input) {
      const k = kitchenId;
      const me = snap.me;
      if (!k || !me) throw new Error('Join a kitchen to plan dinners.');
      const c = cleanPlan(input, dayKey(new Date()));
      const before = snap.plans.find((p) => p.day === c.day);
      const row = { ...c, added_by: me };
      const q = before
        ? sb.from('planned_dinners').update(row).eq('id', before.id)
        : sb.from('planned_dinners').insert({ ...row, kitchen_id: k });
      const { data, error } = await q.select(PLAN_COLS).single();
      if (error) {
        if ((error as { code?: string }).code === '23505') {
          void refresh();
          throw new Error('Your partner just planned that night. Have a look, then change it if you like.');
        }
        throw friendly(error);
      }
      const r = toPlan(data as PlanRow);
      upsertPlan(r);
      return r?.id ?? '';
    },

    async removePlan(id) {
      const { error } = await sb.from('planned_dinners').delete().eq('id', id);
      if (error) throw friendly(error);
      set({ plans: snap.plans.filter((r) => r.id !== id) });
    },

    async saveMenu(input, id) {
      const k = kitchenId;
      const me = snap.me;
      if (!k || !me) throw new Error('Join a kitchen to make menus.');
      const c = cleanMenu(input);
      const q = id
        ? sb.from('menus').update(c).eq('id', id)
        : sb.from('menus').insert({ ...c, kitchen_id: k, added_by: me });
      const { data, error } = await q.select(MENU_COLS).single();
      if (error) throw friendly(error);
      const r = toMenu(data as MenuRow);
      upsertMenu(r);
      return r?.id ?? '';
    },

    async removeMenu(id) {
      const { error } = await sb.from('menus').delete().eq('id', id);
      if (error) throw friendly(error);
      set({ menus: snap.menus.filter((r) => r.id !== id) });
    },

    async tagDish(dish, courses) {
      const k = kitchenId;
      const me = snap.me;
      if (!k || !me) throw new Error('Join a kitchen to tag recipes.');
      const key = dish.trim().slice(0, 220);
      if (key.length < 2) return;
      const c = cleanCourses(courses);
      const before = snap.tags[key];
      set({ tags: { ...snap.tags, [key]: c } });
      const { error } = await sb
        .from('recipe_tags')
        .upsert({ kitchen_id: k, dish: key, courses: c, updated_by: me, updated_at: new Date().toISOString() }, { onConflict: 'kitchen_id,dish' });
      if (error) {
        const { [key]: _mine, ...rest } = snap.tags;
        set({ tags: before ? { ...rest, [key]: before } : rest });
        throw friendly(error);
      }
    },

    async removeEntry(entryId) {
      const gone = snap.entries.find((e) => e.id === entryId);
      const { error } = await sb.from('passport_entries').delete().eq('id', entryId);
      if (error) throw friendly(error);
      set({ entries: snap.entries.filter((e) => e.id !== entryId) });
      if (gone?.photoPath) void sb.storage.from('photos').remove([gone.photoPath]);
    },

    async photoUrl(path) {
      const hit = signed.get(path);
      if (hit && hit.until > Date.now()) return hit.url;
      const { data, error } = await sb.storage.from('photos').createSignedUrl(path, 60 * 60 * 6);
      if (error || !data) return null;
      signed.set(path, { url: data.signedUrl, until: Date.now() + 60 * 60 * 5 * 1000 });
      return data.signedUrl;
    },

    async importRecipe(url: string) {
      const { data, error } = await sb.functions.invoke('recipe', { body: { url } });
      if (error) throw new Error(IMPORT_ERRORS.failed);
      const res = data as { recipe?: ImportedRecipe; caption?: string; error?: string } | null;
      // Instagram posts come back as their caption, sorted here like a pasted one.
      if (typeof res?.caption === 'string' && res.caption.trim()) {
        const sorted = sortCaption(res.caption, url);
        if (!sorted) throw new CaptionOnly(res.caption);
        return { title: sorted.title, unsure: sorted.unsure, ...sorted.card };
      }
      if (!res?.recipe) throw new Error(IMPORT_ERRORS[res?.error ?? 'failed'] ?? IMPORT_ERRORS.failed);
      const { title, ...card } = res.recipe;
      return { title, ...tidyCard({ ...card, steps: card.steps.flatMap(splitLongStep) }).card };
    },

    async ping(kind: PingKind, entryId?: string) {
      if (!vapidPublic) return 0;
      try {
        const { data, error } = await sb.functions.invoke('ping', { body: { kind, entry: entryId } });
        if (error) return 0;
        return Number((data as { sent?: number } | null)?.sent) || 0;
      } catch {
        return 0; // a missed ping isn't worth an error on screen
      }
    },

    pushState,

    async enablePush() {
      const state = await pushState();
      if (state !== 'off' && state !== 'on') return state;
      const k = kitchenId;
      const uid = session?.user.id;
      if (!k || !uid || !vapidPublic) return 'not-configured';
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return perm === 'denied' ? 'blocked' : 'off';
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidKey(vapidPublic) }));
      const json = sub.toJSON();
      const { error } = await sb
        .from('push_subscriptions')
        .upsert({ endpoint: sub.endpoint, user_id: uid, kitchen_id: k, keys: json.keys ?? {}, tz: timeZone() }, { onConflict: 'endpoint' });
      if (error) throw friendly(error);
      return 'on';
    },

    async reminders() {
      const sub = await currentSub().catch(() => null);
      if (!sub) return null;
      const { data } = await sb.from('push_subscriptions').select('reminders').eq('endpoint', sub.endpoint).maybeSingle();
      return data ? data.reminders !== false : null;
    },

    async setReminders(on) {
      const sub = await currentSub();
      if (!sub) throw new Error('Turn on notifications first.');
      const { error } = await sb.from('push_subscriptions').update({ reminders: on }).eq('endpoint', sub.endpoint);
      if (error) throw friendly(error);
    },
  };

  return duo;
}
