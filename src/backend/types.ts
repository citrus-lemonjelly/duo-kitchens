import type { Course, CourseTags } from '../game/courses';
import type { Entry, GameState, GroceryPatch, GroceryRow, Menu, NewGrocery, NewMenu, NewPlan, NewSaved, Plan, RecipeCard, SavedRecipe, Slot } from '../game/types';

export type Phase = 'loading' | 'signed-out' | 'recovery' | 'no-kitchen' | 'ready' | 'error';

export interface DuoSnapshot {
  phase: Phase;
  /** Which cook this signed-in person is. */
  me: Slot | null;
  game: GameState | null;
  entries: Entry[];
  /** Recipes saved to the book to try some day, newest first. */
  saved: SavedRecipe[];
  /** The shared grocery list: recipes, your own items, staples and ticks, oldest first. */
  groceries: GroceryRow[];
  /** Weeknight dinners planned on the calendar, by night. */
  plans: Plan[];
  /** Course tags for the recipe book, by dish key. */
  tags: CourseTags;
  menus: Menu[];
  inviteCode: string | null;
  /** False until the second person has joined with the invite code. */
  partnerJoined: boolean;
  email: string | null;
  error: string | null;
  /** Grocery ticks kept on this phone while there's no signal, waiting to be sent. */
  queued?: number;
}

/** `unsure`: the caption had no clear Ingredients or Method headings, so where some lines went is a guess. */
export type ImportedRecipe = RecipeCard & { title: string; unsure?: boolean };

export type PingKind = 'sealed' | 'opened' | 'lifeline' | 'done' | 'nudge' | 'rated';

export type PushState = 'unsupported' | 'needs-install' | 'off' | 'on' | 'blocked' | 'not-configured';

/** What the screens need from storage. Two versions: the shared cloud kitchen, and practice mode on this device. */
export interface Duo {
  kind: 'cloud' | 'practice';
  snapshot(): DuoSnapshot;
  subscribe(fn: () => void): () => void;

  signIn(email: string, password: string): Promise<void>;
  /** Resolves true when the email needs confirming before signing in. */
  signUp(email: string, password: string): Promise<boolean>;
  sendReset(email: string): Promise<void>;
  setPassword(password: string): Promise<void>;
  signOut(): Promise<void>;

  createKitchen(myName: string, partnerName: string, firstPicker: Slot): Promise<void>;
  joinKitchen(code: string): Promise<void>;

  /** Applies a rule to the latest saved state; retries if the other phone saved first. */
  update(fn: (g: GameState) => GameState): Promise<GameState>;
  /** Stamps the passport and closes out the round together. Resolves the new entry's id. */
  finish(): Promise<string>;
  setPhoto(entryId: string, photo: Blob): Promise<void>;
  /** The picker's review of a stamped dinner: 1 to 5 paws and a short note. */
  rateEntry(entryId: string, rating: number, note: string): Promise<void>;
  /** Saves a recipe onto a stamp that didn't keep one (or only kept its link). */
  setRecipe(entryId: string, link: string, card: RecipeCard): Promise<void>;
  /** Saves a recipe to the book's "Want to try" shelf. Resolves its id. */
  saveRecipe(recipe: NewSaved): Promise<string>;
  /** Adds the recipe (link and card) to a saved recipe that didn't have one. */
  updateSaved(id: string, link: string, card: RecipeCard): Promise<void>;
  removeSaved(id: string): Promise<void>;
  /** Puts a recipe, an item of your own or a staple on the shared grocery list. Resolves its id. */
  addGrocery(item: NewGrocery): Promise<string>;
  updateGrocery(id: string, patch: GroceryPatch): Promise<void>;
  removeGrocery(id: string): Promise<void>;
  /** Ticks a list line ("got"), says it's already in the kitchen ("have"), or puts a staple back on ("need"). */
  markGrocery(kind: 'got' | 'have' | 'need', key: string, on: boolean): Promise<void>;
  /** Starts a new list: everything but the staples goes. */
  clearGroceries(): Promise<void>;
  /** Plans a weeknight dinner, replacing whatever was planned for that night. Resolves its id. */
  planDinner(plan: NewPlan): Promise<string>;
  removePlan(id: string): Promise<void>;
  /** Tags a dish in the recipe book (appetizer, entrée...). An empty list means no courses. */
  tagDish(dish: string, courses: Course[]): Promise<void>;
  /** Saves a dinner party menu (a new one, or changes to `id`). Resolves its id. */
  saveMenu(menu: NewMenu, id?: string): Promise<string>;
  removeMenu(id: string): Promise<void>;
  /** Deletes a stamp and its photo for good. */
  removeEntry(entryId: string): Promise<void>;
  photoUrl(path: string): Promise<string | null>;

  /** Reads a recipe from a link (name, time, servings, ingredients, steps). Throws a sentence to show if it can't. */
  importRecipe(url: string): Promise<ImportedRecipe>;
  /** Notifies the partner's phones. Resolves how many devices it reached. `entryId` goes with 'rated'. */
  ping(kind: PingKind, entryId?: string): Promise<number>;
  pushState(): Promise<PushState>;
  enablePush(): Promise<PushState>;
  /** Weekly reminders on this phone (Thursday's pick, Friday's shopping list). Null when notifications are off. */
  reminders(): Promise<boolean | null>;
  setReminders(on: boolean): Promise<void>;

  /** Practice mode only: hand the phone to the other cook. */
  switchMe?(): void;
  /** Practice mode only: wipe this device's practice kitchen. */
  reset?(): void;
}

export function emptySnapshot(phase: Phase): DuoSnapshot {
  return { phase, me: null, game: null, entries: [], saved: [], groceries: [], plans: [], tags: {}, menus: [], inviteCode: null, partnerJoined: false, email: null, error: null };
}

export const byNewest = (x: Entry, y: Entry) => (x.cookedAt < y.cookedAt ? 1 : x.cookedAt > y.cookedAt ? -1 : 0);
export const savedNewest = (x: SavedRecipe, y: SavedRecipe) => (x.savedAt < y.savedAt ? 1 : x.savedAt > y.savedAt ? -1 : 0);
export const groceryOldest = (x: GroceryRow, y: GroceryRow) => (x.addedAt < y.addedAt ? -1 : x.addedAt > y.addedAt ? 1 : 0);
export const planByDay = (x: Plan, y: Plan) => (x.day < y.day ? -1 : x.day > y.day ? 1 : 0);

/** Menus for a night come first, soonest first; ideas for some day after, newest first. */
export const menuOrder = (x: Menu, y: Menu) =>
  x.day && y.day ? (x.day < y.day ? -1 : x.day > y.day ? 1 : 0) : x.day ? -1 : y.day ? 1 : x.addedAt < y.addedAt ? 1 : -1;
