// Practice mode: the whole game on this one device, in localStorage. Used when the app is
// built without Supabase settings, so it can be tried (and developed) with no account.
import { cleanGrocery, cleanGroceryPatch, cleanMenu, cleanPlan, cleanRecipe, cleanReview, cleanSaved, emptyGame, finishRound, normalizeEntry, normalizeGame, normalizeGrocery, normalizeMenu, normalizePlan, normalizeSaved } from '../game/rules';
import { dayKey } from '../game/calendar';
import { cleanCourses, type CourseTags } from '../game/courses';
import type { Entry, GameState, GroceryRow, Menu, Plan, SavedRecipe, Slot } from '../game/types';
import { byNewest, emptySnapshot, groceryOldest, menuOrder, planByDay, savedNewest, type Duo, type DuoSnapshot, type PushState } from './types';

const KEY = 'duo-kitchens-practice';

interface Saved {
  me: Slot;
  game: GameState | null;
  entries: Entry[];
  photos: Record<string, string>;
  recipes: SavedRecipe[];
  groceries: GroceryRow[];
  plans: Plan[];
  tags: CourseTags;
  menus: Menu[];
}

function load(): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null;
    if (raw && typeof raw === 'object') {
      return {
        me: raw.me === 'b' ? 'b' : 'a',
        game: raw.game ? normalizeGame(raw.game) : null,
        entries: Array.isArray(raw.entries) ? raw.entries.map(normalizeEntry) : [],
        photos: raw.photos && typeof raw.photos === 'object' ? raw.photos : {},
        recipes: Array.isArray(raw.recipes) ? raw.recipes.map(normalizeSaved).filter((r): r is SavedRecipe => !!r) : [],
        groceries: Array.isArray(raw.groceries) ? raw.groceries.map(normalizeGrocery).filter((r): r is GroceryRow => !!r) : [],
        plans: Array.isArray(raw.plans) ? raw.plans.map(normalizePlan).filter((r): r is Plan => !!r) : [],
        menus: Array.isArray(raw.menus) ? raw.menus.map(normalizeMenu).filter((r): r is Menu => !!r) : [],
        tags: raw.tags && typeof raw.tags === 'object' ? Object.fromEntries(Object.entries(raw.tags).map(([k, v]) => [k, cleanCourses(v)])) : {},
      };
    }
  } catch {
    /* fall through to a fresh kitchen */
  }
  return { me: 'a', game: null, entries: [], photos: {}, recipes: [], groceries: [], plans: [], tags: {}, menus: [] };
}

const readAsDataUrl = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(b);
  });

export function createLocalDuo(): Duo {
  let saved = load();
  const listeners = new Set<() => void>();
  let snap: DuoSnapshot = build();

  function build(): DuoSnapshot {
    return {
      ...emptySnapshot(saved.game ? 'ready' : 'no-kitchen'),
      me: saved.me,
      game: saved.game,
      entries: [...saved.entries].sort(byNewest),
      saved: [...saved.recipes].sort(savedNewest),
      groceries: [...saved.groceries].sort(groceryOldest),
      plans: [...saved.plans].sort(planByDay),
      tags: { ...saved.tags },
      menus: [...saved.menus].sort(menuOrder),
      partnerJoined: true,
    };
  }

  function commit() {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      // Storage full (usually photos). Drop stored photos and keep the game.
      try {
        localStorage.setItem(KEY, JSON.stringify({ ...saved, photos: {} }));
      } catch {
        /* nothing more to do: the session keeps working in memory */
      }
    }
    snap = build();
    listeners.forEach((fn) => fn());
  }

  const unsupported = () => Promise.reject(new Error('Accounts need the shared version of the app.'));

  return {
    kind: 'practice',
    snapshot: () => snap,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    signIn: unsupported,
    signUp: unsupported,
    sendReset: unsupported,
    setPassword: unsupported,
    signOut: async () => {},

    async createKitchen(myName, partnerName, firstPicker) {
      saved = { me: 'a', game: emptyGame({ a: myName, b: partnerName }, firstPicker), entries: [], photos: {}, recipes: [], groceries: [], plans: [], tags: {}, menus: [] };
      commit();
    },
    joinKitchen: unsupported,

    async update(fn) {
      if (!saved.game) throw new Error('Set up your kitchen first.');
      const next = fn(saved.game);
      saved = { ...saved, game: next };
      commit();
      return next;
    },

    async finish() {
      if (!saved.game) throw new Error('Set up your kitchen first.');
      const { game, entry } = finishRound(saved.game);
      const id = `p${Date.now().toString(36)}`;
      saved = {
        ...saved,
        game,
        entries: [{ ...entry, id, cookedAt: new Date().toISOString(), photoPath: null, rating: null, note: '' }, ...saved.entries],
      };
      commit();
      return id;
    },

    async setPhoto(entryId, photo) {
      const data = await readAsDataUrl(photo);
      const path = `local:${entryId}:${Date.now()}`;
      const photos: Record<string, string> = {};
      // Keep only photos still in use, plus the new one.
      for (const e of saved.entries) if (e.photoPath && e.id !== entryId && saved.photos[e.photoPath]) photos[e.photoPath] = saved.photos[e.photoPath]!;
      photos[path] = data;
      saved = { ...saved, photos, entries: saved.entries.map((e) => (e.id === entryId ? { ...e, photoPath: path } : e)) };
      commit();
    },

    async rateEntry(entryId, rating, note) {
      const review = cleanReview(rating, note);
      saved = { ...saved, entries: saved.entries.map((e) => (e.id === entryId ? { ...e, ...review } : e)) };
      commit();
    },

    async setRecipe(entryId, link, card) {
      const recipe = cleanRecipe(link, card);
      saved = { ...saved, entries: saved.entries.map((e) => (e.id === entryId ? { ...e, ...recipe } : e)) };
      commit();
    },

    async saveRecipe(input) {
      const id = `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const r: SavedRecipe = { ...cleanSaved(input), id, addedBy: saved.me, savedAt: new Date().toISOString() };
      saved = { ...saved, recipes: [r, ...saved.recipes] };
      commit();
      return r.id;
    },

    async updateSaved(id, link, card) {
      const recipe = cleanRecipe(link, card);
      saved = { ...saved, recipes: saved.recipes.map((r) => (r.id === id ? { ...r, ...recipe } : r)) };
      commit();
    },

    async removeSaved(id) {
      saved = { ...saved, recipes: saved.recipes.filter((r) => r.id !== id) };
      commit();
    },

    async addGrocery(input) {
      const c = cleanGrocery(input);
      if (c.kind !== 'recipe' && c.kind !== 'extra') {
        const same = saved.groceries.find((g) => g.kind === c.kind && g.text.toLowerCase() === c.text.toLowerCase());
        if (same) return same.id;
      }
      const id = `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      saved = { ...saved, groceries: [...saved.groceries, { ...c, id, done: false, addedBy: saved.me, addedAt: new Date().toISOString() }] };
      commit();
      return id;
    },

    async updateGrocery(id, patch) {
      const p = cleanGroceryPatch(patch);
      saved = { ...saved, groceries: saved.groceries.map((g) => (g.id === id ? { ...g, ...p } : g)) };
      commit();
    },

    async removeGrocery(id) {
      saved = { ...saved, groceries: saved.groceries.filter((g) => g.id !== id) };
      commit();
    },

    async markGrocery(kind, key, on) {
      const rest = saved.groceries.filter((g) => !(g.kind === kind && g.text === key));
      const row: GroceryRow = { kind, text: key, cuisine: '', ingredients: [], makes: null, servings: 1, done: false, id: `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, addedBy: saved.me, addedAt: new Date().toISOString() };
      saved = { ...saved, groceries: on ? [...rest, row] : rest };
      commit();
    },

    async clearGroceries() {
      saved = { ...saved, groceries: saved.groceries.filter((g) => g.kind === 'staple') };
      commit();
    },

    async planDinner(input) {
      const c = cleanPlan(input, dayKey(new Date()));
      const before = saved.plans.find((p) => p.day === c.day);
      const plan: Plan = { ...c, id: before?.id ?? `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, addedBy: saved.me, addedAt: new Date().toISOString() };
      saved = { ...saved, plans: [...saved.plans.filter((p) => p.day !== c.day), plan] };
      commit();
      return plan.id;
    },

    async removePlan(id) {
      saved = { ...saved, plans: saved.plans.filter((p) => p.id !== id) };
      commit();
    },

    async saveMenu(input, id) {
      const c = cleanMenu(input);
      const before = id ? saved.menus.find((m) => m.id === id) : undefined;
      const menu: Menu = { ...c, id: before?.id ?? `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, addedBy: before?.addedBy ?? saved.me, addedAt: before?.addedAt ?? new Date().toISOString() };
      saved = { ...saved, menus: [...saved.menus.filter((m) => m.id !== menu.id), menu] };
      commit();
      return menu.id;
    },

    async removeMenu(id) {
      saved = { ...saved, menus: saved.menus.filter((m) => m.id !== id) };
      commit();
    },

    async tagDish(dish, courses) {
      const key = dish.trim().slice(0, 220);
      if (key.length < 2) return;
      saved = { ...saved, tags: { ...saved.tags, [key]: cleanCourses(courses) } };
      commit();
    },

    async removeEntry(entryId) {
      const gone = saved.entries.find((e) => e.id === entryId);
      const photos = { ...saved.photos };
      if (gone?.photoPath) delete photos[gone.photoPath];
      saved = { ...saved, photos, entries: saved.entries.filter((e) => e.id !== entryId) };
      commit();
    },

    async photoUrl(path) {
      return saved.photos[path] ?? null;
    },

    async importRecipe() {
      throw new Error("Importing needs the online kitchen, so it's off in practice mode. Type the recipe name and paste the link in the notes.");
    },
    ping: async () => 0,
    pushState: async (): Promise<PushState> => 'not-configured',
    enablePush: async (): Promise<PushState> => 'not-configured',
    reminders: async () => null,
    setReminders: async () => {},

    switchMe() {
      saved = { ...saved, me: saved.me === 'a' ? 'b' : 'a' };
      commit();
    },
    reset() {
      saved = { me: 'a', game: null, entries: [], photos: {}, recipes: [], groceries: [], plans: [], tags: {}, menus: [] };
      commit();
    },
  };
}
