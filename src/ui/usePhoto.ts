import { useEffect, useState } from 'react';
import type { Duo } from '../backend/types';

/**
 * Resolves a stored photo path to something an <img> can show (a signed URL, or a data URL in practice mode),
 * and says whether it's still on its way, so the page can hold a soft placeholder there instead of jumping.
 */
export function usePhotoState(duo: Duo, path: string | null): { url: string | null; waiting: boolean } {
  const [got, setGot] = useState<{ path: string; url: string } | null>(null);
  useEffect(() => {
    if (!path) return;
    let live = true;
    duo.photoUrl(path).then(
      (u) => { if (live) setGot({ path, url: u ?? '' }); },
      // Couldn't get it: stop waiting, and show what's there without a photo.
      () => { if (live) setGot({ path, url: '' }); },
    );
    return () => { live = false; };
  }, [duo, path]);
  const mine = !!path && got?.path === path;
  return { url: mine && got!.url ? got!.url : null, waiting: !!path && !mine };
}

/** Just the photo, or null while it loads or if there isn't one. */
export function usePhoto(duo: Duo, path: string | null): string | null {
  return usePhotoState(duo, path).url;
}
