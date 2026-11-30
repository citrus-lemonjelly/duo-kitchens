// The recipe link button. Video posts play in a panel inside the app; recipe sites and anything
// we can't play open in the browser as before.
import { useCallback, useEffect, useRef, useState } from 'react';
import { isVideoLink } from '../game/caption';
import { videoEmbed, type VideoEmbed } from '../game/video';
import { CloseIcon, DocIcon } from './icons';

function VideoSheet({ link, embed, onClose }: { link: string; embed: VideoEmbed; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    document.body.classList.add('no-scroll');
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('no-scroll');
      window.removeEventListener('keydown', onKey);
      back?.focus?.();
    };
  }, [onClose]);

  const shape = embed.caption ? 'caption' : embed.tall ? 'tall' : 'wide';
  return (
    <div className="video-dim" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="video-sheet rise" role="dialog" aria-modal="true" aria-label="The video">
        <div className="video-top">
          <strong className="grow">The video</strong>
          <button ref={closeRef} type="button" className="icon-btn" aria-label="Close the video" onClick={onClose}><CloseIcon /></button>
        </div>
        <div className={`video-frame ${shape}${loaded ? ' loaded' : ''}`}>
          {!loaded && <span className="hand video-wait">Rolling the tape...</span>}
          <iframe
            src={embed.src} title="Recipe video" loading="eager" onLoad={() => setLoaded(true)}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write" allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
        <div className="row" style={{ gap: 8 }}>
          <span className="small muted grow">Won't play? Some posts only open in their own app.</span>
          <a className="linkish" href={link} target="_blank" rel="noopener noreferrer">Open the original</a>
        </div>
      </div>
    </div>
  );
}

/** "Open the recipe" or "Watch the video" for a saved link. */
export function RecipeLink({ link, small = false }: { link: string; small?: boolean }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const embed = videoEmbed(link);
  const cls = `btn ghost${small ? ' small' : ''}`;
  if (embed) {
    return (
      <>
        <button type="button" className={cls} onClick={() => setOpen(true)}><DocIcon />Watch the video</button>
        {open && <VideoSheet link={link} embed={embed} onClose={close} />}
      </>
    );
  }
  return (
    <a className={cls} href={link} target="_blank" rel="noopener noreferrer"><DocIcon />{isVideoLink(link) ? 'Watch the video' : 'Open the recipe'}</a>
  );
}
