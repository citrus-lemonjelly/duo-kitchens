import { useEffect, useState } from 'react';
import type { Duo } from '../backend/types';

/** Resolves a stored photo path to something an <img> can show (a signed URL, or a data URL in practice mode). */
export function usePhoto(duo: Duo, path: string | null): string | null {
  const [url, setUrl] = useState<{ path: string; url: string } | null>(null);
  useEffect(() => {
    if (!path) return;
    let live = true;
    duo.photoUrl(path).then(
      (u) => { if (live && u) setUrl({ path, url: u }); },
      () => {},
    );
    return () => { live = false; };
  }, [duo, path]);
  return path && url?.path === path ? url.url : null;
}
