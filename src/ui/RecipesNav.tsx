// The Dinners tab has two views of the same dinners: the passport of stamps, and the calendar.
import { useKit, type View } from '../kit';

/** The Dinners header: the title, a line under it, and the Passport or Calendar switch. */
export function DinnersHead({ on, sub }: { on: 'passport' | 'calendar'; sub?: string }) {
  const { name, me, them } = useKit();
  return (
    <header className="page-head dinners-head">
      <div className="grow stack tight">
        <span className="hand">{name(me)} &amp; {name(them)}'s</span>
        <h1>Dinners</h1>
        {sub && <span className="small muted" style={{ fontWeight: 700 }}>{sub}</span>}
      </div>
      <DinnersSwitch on={on} />
    </header>
  );
}

/** Passport or Calendar, as a small switch in the Dinners header. */
export function DinnersSwitch({ on }: { on: 'passport' | 'calendar' }) {
  const { go } = useKit();
  const views: Array<[View, string]> = [['passport', 'Passport'], ['calendar', 'Calendar']];
  return (
    <div className="seg dinners-switch" role="group" aria-label="Show dinners as">
      {views.map(([v, label]) => (
        <button key={v} type="button" aria-pressed={on === v} onClick={() => on !== v && go(v)}>{label}</button>
      ))}
    </div>
  );
}

/** A small − n + control. */
export function Stepper({ value, min = 1, max = 50, onChange, label, busy = false }: {
  value: number;
  min?: number;
  max?: number;
  onChange: (n: number) => void;
  label: string;
  busy?: boolean;
}) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`Fewer: ${label}`} disabled={busy || value <= min} onClick={() => onChange(value - 1)}>−</button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label={`More: ${label}`} disabled={busy || value >= max} onClick={() => onChange(value + 1)}>+</button>
    </div>
  );
}
