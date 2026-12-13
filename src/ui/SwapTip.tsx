// "Swap?" beside an ingredient that has a common swap. Tap it and the ideas open underneath.
// Renders the button and the note side by side, so the list around it decides the layout.
import { useState } from 'react';
import { swapFor } from '../game/swaps';

export function SwapTip({ line }: { line: string }) {
  const [open, setOpen] = useState(false);
  const swap = swapFor(line);
  if (!swap) return null;
  return (
    <>
      <button type="button" className="swap-btn" aria-expanded={open} aria-label={`Swaps for ${swap.name}`} onClick={() => setOpen(!open)}>
        {open ? 'Hide' : 'Swap?'}
      </button>
      {open && (
        <span className="swap-note rise" role="note">
          <strong>No {swap.name}?</strong>
          {swap.ideas.map((x, i) => <span key={i}>{i ? 'Or: ' : ''}{x}</span>)}
        </span>
      )}
    </>
  );
}
