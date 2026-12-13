// Anything that covers the whole phone (step by step, the video, shop mode). It's drawn straight
// onto the page body, because inside an animated card "fill the screen" only means "fill the card".
// Layers can stack: only the top one answers Escape, and the page scrolls again once all are closed.
import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { CloseIcon } from './icons';

const layers: object[] = [];

/** Locks the page behind, focuses `first`, and closes on Escape. Returns whether this layer is on top. */
export function useOverlay(onClose: () => void, first?: RefObject<HTMLElement | null>): () => boolean {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  const layer = useRef<object>({});
  useEffect(() => {
    const mine = layer.current;
    const back = document.activeElement as HTMLElement | null;
    layers.push(mine);
    document.body.classList.add('no-scroll');
    first?.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || layers[layers.length - 1] !== mine) return;
      e.stopImmediatePropagation();
      close.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      layers.splice(layers.indexOf(mine), 1);
      if (!layers.length) document.body.classList.remove('no-scroll');
      back?.focus?.({ preventScroll: true });
    };
  }, [first]);
  return () => layers[layers.length - 1] === layer.current;
}

export function Overlay({ children }: { children: ReactNode }) {
  return createPortal(children, document.body);
}

const calm = () => document.documentElement.dataset.motion === 'reduce' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const NO_DRAG = 'input, textarea, select, iframe, [contenteditable="true"], input[type="range"]';

/**
 * Drag a panel away with a finger: down for a bottom sheet, right from the left edge for a full page.
 * It follows the finger, and lets go past a short distance (or a quick flick) to close.
 */
export function useSwipeAway(ref: RefObject<HTMLElement | null>, onAway: () => void, dir: 'down' | 'right', enabled = true) {
  const away = useRef(onAway);
  useEffect(() => { away.current = onAway; });
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let x0 = 0, y0 = 0, t0 = 0, d = 0, on = false, locked = false;
    const set = (px: number, smooth: boolean) => {
      el.style.transition = smooth ? 'transform 0.2s ease-out' : 'none';
      el.style.transform = px ? (dir === 'down' ? `translateY(${px}px)` : `translateX(${px}px)`) : '';
    };
    const start = (e: TouchEvent) => {
      on = false;
      locked = false;
      const t = e.touches[0];
      if (!t || e.touches.length !== 1) return;
      const target = e.target as HTMLElement;
      if (target.closest(NO_DRAG)) return;
      if (dir === 'right' && t.clientX > 28) return;
      if (dir === 'down') {
        // Only from the top of whatever is scrolling, so a list scrolls before the sheet moves.
        for (let n: HTMLElement | null = target; n && n !== el.parentElement; n = n.parentElement) if (n.scrollTop > 0) return;
      }
      x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); d = 0; on = true;
    };
    const move = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!on || !t) return;
      const dx = t.clientX - x0;
      const dy = t.clientY - y0;
      if (!locked) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        // It's ours only if the finger goes our way; otherwise let the page scroll as usual.
        const ours = dir === 'down' ? dy > 0 && Math.abs(dy) > Math.abs(dx) : dx > 0 && Math.abs(dx) > Math.abs(dy);
        if (!ours) { on = false; return; }
        locked = true;
      }
      d = Math.max(0, dir === 'down' ? dy : dx);
      e.preventDefault();
      set(d, false);
    };
    const end = () => {
      if (!on || !locked) { on = false; return; }
      on = false;
      const fast = d / Math.max(1, Date.now() - t0) > 0.6;
      if (d > 110 || (d > 40 && fast)) {
        if (calm()) return away.current();
        set(dir === 'down' ? el.offsetHeight : el.offsetWidth, true);
        window.setTimeout(() => away.current(), 180);
      } else set(0, true);
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end, { passive: true });
    el.addEventListener('touchcancel', end, { passive: true });
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
    };
  }, [ref, dir, enabled]);
}

/**
 * Every bottom sheet in the app: it slides up, has a grab bar, and closes by swiping it down, tapping
 * outside it, Escape, or Close, always in the top right.
 */
export function Sheet({ label, head, sub, onClose, closeLabel = 'Close', className = '', children }: {
  label: string;
  head: ReactNode;
  sub?: ReactNode;
  onClose: () => void;
  closeLabel?: string;
  className?: string;
  children: ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  useOverlay(onClose, closeRef);
  useSwipeAway(sheet, onClose, 'down');
  return (
    <Overlay>
      <div className="video-dim no-swipe" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div ref={sheet} className={`video-sheet sheet-up ${className}`} role="dialog" aria-modal="true" aria-label={label}>
          <span className="grab" aria-hidden="true" />
          <div className="video-top">
            <span className="grow stack tight">
              <strong>{head}</strong>
              {sub && <span className="small muted">{sub}</span>}
            </span>
            <button ref={closeRef} type="button" className="pill-btn" aria-label={closeLabel} onClick={onClose}><CloseIcon />Close</button>
          </div>
          {children}
        </div>
      </div>
    </Overlay>
  );
}
