import type { Entry, GameState, RecipeCard, Slot } from '../game/types';

export type Phase = 'loading' | 'signed-out' | 'recovery' | 'no-kitchen' | 'ready' | 'error';

export interface DuoSnapshot {
  phase: Phase;
  /** Which cook this signed-in person is. */
  me: Slot | null;
  game: GameState | null;
  entries: Entry[];
  inviteCode: string | null;
  /** False until the second person has joined with the invite code. */
  partnerJoined: boolean;
  email: string | null;
  error: string | null;
}

export type ImportedRecipe = RecipeCard & { title: string };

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
  return { phase, me: null, game: null, entries: [], inviteCode: null, partnerJoined: false, email: null, error: null };
}

export const byNewest = (x: Entry, y: Entry) => (x.cookedAt < y.cookedAt ? 1 : x.cookedAt > y.cookedAt ? -1 : 0);
