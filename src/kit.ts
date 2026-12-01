// What every screen gets from the app shell: the kitchen, who you are, and the shared effects.
import { createContext, useContext } from 'react';
import type { Duo, DuoSnapshot } from './backend/types';
import type { DraftPick, GameState, SealFields, Slot } from './game/types';
import type { Role } from './game/cats';

export type View = 'home' | 'pick' | 'seal' | 'envelope' | 'cook' | 'passport' | 'kitchen' | 'settings' | 'cats' | 'shop' | 'year' | 'book' | 'calendar' | 'groceries' | 'menus' | 'cattery';

export interface Kit {
  duo: Duo;
  snap: DuoSnapshot;
  game: GameState;
  me: Slot;
  them: Slot;
  name(s: Slot): string;
  go(v: View): void;
  say(msg: string, cat?: Role): void;
  stampOverlay(text: string, ms?: number): void;
  hideOverlay(): void;
  dropLeaves(): void;
  draft: DraftPick;
  setDraft(d: DraftPick): void;
  seal: SealFields;
  setSeal(s: SealFields): void;
  highlight: string | null;
  setHighlight(id: string | null): void;
  reduced: boolean;
  /** The screen before this one. */
  prev: View;
}

export const KitContext = createContext<Kit | null>(null);

export function useKit(): Kit {
  const k = useContext(KitContext);
  if (!k) throw new Error('useKit outside the kitchen');
  return k;
}

export const EMPTY_SEAL: SealFields = { recipe: '', link: '', playlist: '', drinks: '', table: '', card: null, shareList: false };

export function errText(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'That didn’t save. Check your connection and try again.';
}
