// A burst of paw prints for the big moments: everything in the basket, a finished list.
// Each paw flies up and out from the middle, tumbles, and falls off the bottom of the screen.
import { useMemo, type CSSProperties } from 'react';
import { Paw } from './icons';

const COLOURS = ['#E7A9B8', '#F4C7A1', '#D6C8EA', '#F2D49B', '#C49B76', '#F6B6C4', '#B9D3EE'];

export function PawConfetti({ count = 22 }: { count?: number }) {
  const paws = useMemo(
    () => Array.from({ length: count }, (_, i) => ({
      x: Math.round((Math.random() - 0.5) * 340),
      y: -Math.round(140 + Math.random() * 260),
      r: Math.round((Math.random() - 0.5) * 540),
      d: (Math.random() * 0.25).toFixed(2),
      s: 16 + Math.round(Math.random() * 16),
      c: COLOURS[i % COLOURS.length]!,
    })),
    [count],
  );
  return (
    <div className="paw-confetti" aria-hidden="true">
      {paws.map((p, i) => (
        <span key={i} style={{ '--x': `${p.x}px`, '--y': `${p.y}px`, '--r': `${p.r}deg`, animationDelay: `${p.d}s` } as CSSProperties}>
          <Paw size={p.s} color={p.c} />
        </span>
      ))}
    </div>
  );
}
