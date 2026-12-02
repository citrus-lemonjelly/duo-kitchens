// Anything that covers the whole phone (step by step, the video, shop mode). It's drawn straight
// onto the page body, because inside an animated card "fill the screen" only means "fill the card".
// Layers can stack: only the top one answers Escape, and the page scrolls again once all are closed.
import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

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
