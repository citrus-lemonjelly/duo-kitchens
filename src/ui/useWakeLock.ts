// Keeps the screen on while `on` is true, where the phone allows it (iPhone 16.4+ and most Androids).
// The phone drops the lock whenever the app is hidden, so it's asked for again on return.
import { useEffect } from 'react';

type Sentinel = { release(): Promise<void>; released: boolean };
type WakeNav = Navigator & { wakeLock?: { request(type: 'screen'): Promise<Sentinel> } };

export const canWakeLock = () => typeof navigator !== 'undefined' && !!(navigator as WakeNav).wakeLock;

export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !canWakeLock()) return;
    let lock: Sentinel | null = null;
    let live = true;
    const ask = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try {
        const got = await (navigator as WakeNav).wakeLock!.request('screen');
        if (live) lock = got;
        else void got.release();
      } catch {
        /* low battery mode or not allowed: the screen sleeps as usual */
      }
    };
    void ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', ask);
      void lock?.release().catch(() => {});
    };
  }, [on]);
}
