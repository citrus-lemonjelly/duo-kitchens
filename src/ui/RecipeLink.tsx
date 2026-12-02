// The recipe link button. Video posts play in a panel inside the app; recipe sites and anything
// we can't play open in the browser as before.
import { useCallback, useRef, useState } from 'react';
import { isVideoLink } from '../game/caption';
import { videoEmbed, type VideoEmbed } from '../game/video';
import { CloseIcon, DocIcon, PlayIcon } from './icons';
import { Overlay, useOverlay } from './Overlay';

function VideoSheet({ link, embed, onClose }: { link: string; embed: VideoEmbed; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [loaded, setLoaded] = useState(false);

  useOverlay(onClose, closeRef);
  const shape = embed.caption ? 'caption' : embed.tall ? 'tall' : 'wide';
  return (
    <Overlay>
    <div className="video-dim no-swipe" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="video-sheet rise" role="dialog" aria-modal="true" aria-label="The video">
        <div className="video-top">
          <strong className="grow">The video</strong>
          <button ref={closeRef} type="button" className="pill-btn" aria-label="Close the video" onClick={onClose}><CloseIcon />Close</button>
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
    </Overlay>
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
        <button type="button" className={cls} onClick={() => setOpen(true)}><PlayIcon />Watch the video</button>
        {open && <VideoSheet link={link} embed={embed} onClose={close} />}
      </>
    );
  }
  const video = isVideoLink(link);
  return (
    <a className={cls} href={link} target="_blank" rel="noopener noreferrer">{video ? <PlayIcon /> : <DocIcon />}{video ? 'Watch the video' : 'Open the recipe'}</a>
  );
}

/** A round "play" button for the step-by-step bar. Nothing when the recipe has no video. */
export function VideoButton({ link }: { link: string }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const embed = videoEmbed(link);
  if (embed) {
    return (
      <>
        <button type="button" className="icon-btn" aria-label="Watch the video" onClick={() => setOpen(true)}><PlayIcon /></button>
        {open && <VideoSheet link={link} embed={embed} onClose={close} />}
      </>
    );
  }
  if (!isVideoLink(link)) return null;
  return <a className="icon-btn" aria-label="Watch the video" href={link} target="_blank" rel="noopener noreferrer"><PlayIcon /></a>;
}
