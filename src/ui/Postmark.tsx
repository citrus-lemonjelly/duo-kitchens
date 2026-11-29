// A passport postmark. Each cuisine always gets the same shape, ink and tilt, so a stamp looks the same everywhere.
import type { ReactNode } from 'react';

const SHAPES = ['ring', 'perf', 'oval', 'soft', 'dash', 'box'] as const;
const INKS = ['rose', 'caramel', 'plum', 'sky'] as const;

function hash(s: string): number {
  let h = 7;
  for (const ch of s.trim().toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function stampDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }).toUpperCase();
  } catch {
    return '';
  }
}

export function Postmark({ cuisine, date, size = 76, onClick, label, children }: {
  cuisine: string;
  date?: string;
  size?: number;
  onClick?: () => void;
  label?: string;
  children?: ReactNode;
}) {
  const h = hash(cuisine);
  const shape = SHAPES[h % SHAPES.length];
  const ink = INKS[(h >>> 4) % INKS.length];
  const tilt = ((h >>> 8) % 13) - 6;
  const body = (
    <>
      <b>{cuisine}</b>
      {date && <i>{stampDate(date)}</i>}
      {children}
    </>
  );
  const props = { className: `pm pm-${shape} ink-${ink}`, style: { width: size, height: size, transform: `rotate(${tilt}deg)` } };
  return onClick ? (
    <button type="button" {...props} onClick={onClick} aria-label={label}>{body}</button>
  ) : (
    <span {...props} aria-label={label} role={label ? 'img' : undefined}>{body}</span>
  );
}
