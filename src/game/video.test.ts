// Watching a recipe video in the app.
import { describe, expect, it } from 'vitest';
import { videoEmbed } from './video';

describe('video embeds', () => {
  it('plays Instagram posts and reels with their caption', () => {
    expect(videoEmbed('https://www.instagram.com/reel/C9abcDEF12x/?igsh=xyz')).toEqual({
      src: 'https://www.instagram.com/reel/C9abcDEF12x/embed/captioned/', tall: true, caption: true,
    });
    expect(videoEmbed('https://instagram.com/p/C9abcDEF12x')?.src).toBe('https://www.instagram.com/p/C9abcDEF12x/embed/captioned/');
    expect(videoEmbed('https://www.instagram.com/reels/C9abcDEF12x/')?.src).toBe('https://www.instagram.com/reel/C9abcDEF12x/embed/captioned/');
    expect(videoEmbed('https://www.instagram.com/somecook/reel/C9abcDEF12x/')?.src).toContain('/reel/C9abcDEF12x/');
    expect(videoEmbed('https://www.instagram.com/somecook/')).toBeNull();
  });

  it('plays TikToks from full links, not short share links', () => {
    expect(videoEmbed('https://www.tiktok.com/@noodlecat/video/7312345678901234567?lang=en')?.src)
      .toBe('https://www.tiktok.com/player/v1/7312345678901234567?rel=0&description=1');
    expect(videoEmbed('https://vm.tiktok.com/ZMabc123/')).toBeNull();
  });

  it('plays YouTube videos and shorts', () => {
    expect(videoEmbed('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30')).toEqual({
      src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?playsinline=1&rel=0', tall: false, caption: false,
    });
    expect(videoEmbed('https://youtu.be/dQw4w9WgXcQ?si=abc')?.tall).toBe(false);
    expect(videoEmbed('https://m.youtube.com/shorts/dQw4w9WgXcQ')?.tall).toBe(true);
    expect(videoEmbed('https://www.youtube.com/@somecook')).toBeNull();
  });

  it('leaves everything else to the browser', () => {
    expect(videoEmbed('https://www.facebook.com/watch?v=123')).toBeNull();
    expect(videoEmbed('https://example.com/recipe')).toBeNull();
    expect(videoEmbed('not a link')).toBeNull();
    expect(videoEmbed('javascript:alert(1)')).toBeNull();
  });
});
