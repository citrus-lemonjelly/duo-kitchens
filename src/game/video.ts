// "Watch the video" without leaving the app: turns a post link into the site's own embed player
// address. Links we can't turn into a player (short share links, private posts, other sites)
// return null and open in the browser as before.

export interface VideoEmbed {
  src: string;
  /** Upright video (reels, shorts, TikToks) rather than a wide one. */
  tall: boolean;
  /** Instagram's player shows the caption under the video, so it needs more room. */
  caption: boolean;
}

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

export function videoEmbed(link: string): VideoEmbed | null {
  let u: URL;
  try {
    u = new URL(link.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m)\./, '');
  const parts = u.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be') {
    const id = parts[0] ?? '';
    return YT_ID.test(id) ? youtube(id, false) : null;
  }
  if (host === 'youtube.com' || host === 'music.youtube.com') {
    const v = u.searchParams.get('v') ?? '';
    if (parts[0] === 'watch' && YT_ID.test(v)) return youtube(v, false);
    if (['shorts', 'embed', 'live'].includes(parts[0] ?? '') && YT_ID.test(parts[1] ?? '')) return youtube(parts[1]!, parts[0] === 'shorts');
    return null;
  }
  if (host === 'instagram.com') {
    // instagram.com/p/CODE, /reel/CODE, /reels/CODE, /tv/CODE, sometimes after a username.
    const at = parts.findIndex((p) => ['p', 'reel', 'reels', 'tv'].includes(p));
    const code = at >= 0 ? parts[at + 1] ?? '' : '';
    if (!/^[A-Za-z0-9_-]{5,40}$/.test(code)) return null;
    const kind = parts[at] === 'p' ? 'p' : parts[at] === 'tv' ? 'tv' : 'reel';
    return { src: `https://www.instagram.com/${kind}/${code}/embed/captioned/`, tall: true, caption: true };
  }
  if (host === 'tiktok.com') {
    // tiktok.com/@name/video/1234567890123456789
    const at = parts.indexOf('video');
    const id = at >= 0 ? parts[at + 1] ?? '' : '';
    if (!/^\d{8,25}$/.test(id)) return null;
    return { src: `https://www.tiktok.com/player/v1/${id}?rel=0&description=1`, tall: true, caption: false };
  }
  return null;
}

function youtube(id: string, tall: boolean): VideoEmbed {
  return { src: `https://www.youtube-nocookie.com/embed/${id}?playsinline=1&rel=0`, tall, caption: false };
}
