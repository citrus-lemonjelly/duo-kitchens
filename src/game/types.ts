import type { DishKind } from './dishArt';
import type { CharmId, CoatId, CollarId, EyeId, HatId } from './cats';
import type { SharedRoom } from './cattery';
import type { Course } from './courses';

/** Each kitchen has two cooks, 'a' and 'b'. */
export type Slot = 'a' | 'b';

/** One of the kitchen's cats, built from presets. */
export interface HouseCat {
  id: string;
  name: string;
  coat: CoatId;
  eyes: EyeId;
  collar: CollarId;
  /** What's on the collar: a tag (the default), a bell, a bow... */
  charm?: CharmId;
  /** Their own hat, if any. */
  hat?: HatId;
}

export interface Lifeline {
  task: string;
  at: string;
}

/** A recipe read from a link: what the cook sees on cook night. */
export interface RecipeCard {
  ingredients: string[];
  steps: string[];
  minutes: number | null;
  serves: string;
  /** The site it came from, like "example.com". */
  site: string;
  /** Steps whose ingredients you fixed by hand: step number (from 0) to ingredient numbers. */
  uses?: Record<string, number[]>;
  /** Your own notes on the recipe, like "half the salt". */
  notes?: string[];
  /** The caption or pasted text it was sorted from, kept so it can be sorted again without the post. */
  source?: string;
}

/** This weekend's envelope. Sealed by the picker, opened by the cook. */
export interface Round {
  id: string;
  picker: Slot;
  cook: Slot;
  cuisine: string;
  wild: boolean;
  recipe: string;
  /** A https link, or free-form recipe notes. */
  link: string;
  playlist: string;
  drinks: string;
  table: string;
  /** Ingredients and steps imported from the link, if any. */
  card: RecipeCard | null;
  /** The picker lets the cook see the ingredients (only) from Friday, to shop ahead. */
  shareList: boolean;
  status: 'sealed' | 'opened';
  sealedAt: string;
  openedAt: string | null;
  lifeline: Lifeline | null;
}

/** The whole shared game, stored as one document per kitchen. */
export interface GameState {
  names: Record<Slot, string>;
  nextPicker: Slot;
  /** Last dinner's cuisine. It can't be picked again this time. */
  lastCuisine: string | null;
  customCuisines: string[];
  /** "YYYY-MM" of the last wild card roll. One per month. */
  wildMonth: string | null;
  round: Round | null;
  /** 1-3 cats, in job order: head chef, dice roller, envelope guard. */
  cats: HouseCat[];
  /** The Cattery as both phones see it. Missing until someone first decorates. */
  room?: SharedRoom;
  /** Cover drawings picked by hand, by book key, for names the drawing guessed wrong. */
  covers?: Record<string, DishKind>;
}

/** A stamped dinner in the passport. */
export interface Entry {
  id: string;
  cuisine: string;
  recipe: string;
  chef: Slot;
  picker: Slot;
  cookedAt: string;
  wild: boolean;
  lifeline: string | null;
  photoPath: string | null;
  /** The recipe link or notes, and the imported card, so the dinner can be cooked again. */
  link: string;
  card: RecipeCard | null;
  /** The picker's review of the cook's dinner: 1 to 5 paws and a short note. */
  rating: number | null;
  note: string;
}

export type NewEntry = Omit<Entry, 'id' | 'photoPath' | 'cookedAt' | 'rating' | 'note'>;

/** A recipe saved to the book to try some day, before it's ever been cooked. */
export interface SavedRecipe {
  id: string;
  cuisine: string;
  recipe: string;
  link: string;
  card: RecipeCard | null;
  /** Why it's worth trying, in a few words. */
  note: string;
  addedBy: Slot;
  savedAt: string;
}

export type NewSaved = Pick<SavedRecipe, 'cuisine' | 'recipe' | 'link' | 'card' | 'note'>;

export interface DraftPick {
  cuisine: string | null;
  wild: boolean;
}

export interface SealFields {
  recipe: string;
  link: string;
  playlist: string;
  drinks: string;
  table: string;
  card: RecipeCard | null;
  shareList: boolean;
}

/**
 * One row of the shared grocery list. A recipe on the list, an item you added yourself, a pantry
 * staple, or a mark on a list line: "got" (in the basket), "have" (already in the kitchen) or
 * "need" (a staple you've run out of). Marks name the line in `text`.
 */
export type GroceryKind = 'recipe' | 'extra' | 'staple' | 'got' | 'have' | 'need';

export interface GroceryRow {
  id: string;
  kind: GroceryKind;
  text: string;
  cuisine: string;
  ingredients: string[];
  /** How many the recipe makes as written, or null when it doesn't say. */
  makes: number | null;
  /** How many you're cooking for. */
  servings: number;
  done: boolean;
  addedBy: Slot;
  addedAt: string;
}

export type NewGrocery = Pick<GroceryRow, 'kind' | 'text'> & Partial<Pick<GroceryRow, 'cuisine' | 'ingredients' | 'makes' | 'servings'>>;
export type GroceryPatch = Partial<Pick<GroceryRow, 'makes' | 'servings' | 'done'>>;

/** Who's cooking a planned dinner: one of you, or both together. */
export type PlanCook = Slot | 'both';

/** A dinner planned for a weeknight. Weekends stay envelope nights, so they can't be planned. */
export interface Plan {
  id: string;
  /** The night, "2026-12-02", on the phone's own calendar. */
  day: string;
  cuisine: string;
  recipe: string;
  link: string;
  card: RecipeCard | null;
  cook: PlanCook;
  note: string;
  addedBy: Slot;
  addedAt: string;
}

export type NewPlan = Pick<Plan, 'day' | 'cuisine' | 'recipe' | 'link' | 'card' | 'cook' | 'note'>;

/** One dish on a dinner party menu, from the recipe book. */
export interface MenuItem {
  recipe: string;
  cuisine: string;
  course: Course;
}

/** A dinner party menu: a few dishes from the book, course by course, for a night with guests or a date. */
export interface Menu {
  id: string;
  name: string;
  /** The night it's for ("2026-12-24"), or null when it's an idea for some day. */
  day: string | null;
  /** How many people it's for: what the grocery list scales to. */
  serves: number;
  items: MenuItem[];
  note: string;
  addedBy: Slot;
  addedAt: string;
}

export type NewMenu = Pick<Menu, 'name' | 'day' | 'serves' | 'items' | 'note'>;
