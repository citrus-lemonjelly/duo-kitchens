// Things handed from one place to another:
// - A recipe link shared in from another app. The "Save to Duo Kitchens" Shortcut opens the app
//   at ?save=<the link>; it's kept for this visit (through signing in, if needed) and the recipe
//   book opens with it ready to save.
// - A dish to open in the recipe book, from a menu or "What can we make?".

const SAVE_KEY = 'duo-shared-link';

/** Reads ?save= from the address once, keeps it for this visit, and tidies the address bar. */
export function catchSharedLink(): void {
  try {
    const url = new URL(location.href);
    const v = url.searchParams.get('save');
    if (!v) return;
    sessionStorage.setItem(SAVE_KEY, v.slice(0, 5000));
    url.searchParams.delete('save');
    history.replaceState(null, '', url.pathname + (url.search ? url.search : '') + url.hash);
  } catch {
    /* private mode: the link just isn't kept */
  }
}

export function peekSharedLink(): string | null {
  try {
    return sessionStorage.getItem(SAVE_KEY);
  } catch {
    return null;
  }
}

export function takeSharedLink(): string | null {
  const v = peekSharedLink();
  try {
    sessionStorage.removeItem(SAVE_KEY);
  } catch {
    /* nothing to clear */
  }
  return v;
}

let focus: string | null = null;

/** Opens this dish (its book key) the next time the recipe book shows. */
export function focusDish(key: string): void {
  focus = key;
}

export const peekFocusDish = (): string | null => focus;

export function clearFocusDish(): void {
  focus = null;
}
