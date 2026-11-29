// A handwritten note in the margin, with a little pen arrow pointing back at what it's about.
import type { ReactNode } from 'react';

export function Notation({ children, arrow = true }: { children: ReactNode; arrow?: boolean }) {
  return (
    <span className="notation">
      {arrow && (
        <svg width="26" height="16" viewBox="0 0 26 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M24 5c-6-3-14-2-19 6" />
          <path d="M4.5 11.5l.6-6M4.5 11.5l5.6-1.8" />
        </svg>
      )}
      {children}
    </span>
  );
}
