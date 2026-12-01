// Shop mode: the grocery list full screen for the store. Big tick boxes, aisles in your store's
// order, ticked things drop to "In the basket" at the bottom, and the screen stays on.
import { useEffect, useRef, useState } from 'react';
import { ALL_AISLES, cleanAisleOrder, type MasterAisle, type MasterLine } from '../game/grocery';
import { useKit } from '../kit';
import { Cat } from './Cat';
import { PawConfetti } from './PawConfetti';
import { CloseIcon } from './icons';
import { useWakeLock } from './useWakeLock';

const ORDER_KEY = 'duo-aisle-order';

export function loadAisleOrder(): MasterAisle[] {
  try {
    return cleanAisleOrder(JSON.parse(localStorage.getItem(ORDER_KEY) ?? 'null'));
  } catch {
    return ALL_AISLES;
  }
}

function saveAisleOrder(order: MasterAisle[]) {
  try { localStorage.setItem(ORDER_KEY, JSON.stringify(order)); } catch { /* private mode */ }
}

function AisleOrder({ order, onChange }: { order: MasterAisle[]; onChange: (o: MasterAisle[]) => void }) {
  const move = (i: number, by: number) => {
    const j = i + by;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
  };
  return (
    <section className="ruled shop-order rise" aria-label="Your store's aisle order">
      <span className="hand">Your store's order</span>
      <p className="small muted">Put the aisles in the order you walk them. This phone remembers it.</p>
      <ol className="plain-list">
        {order.map((a, i) => (
          <li key={a} className="row shop-order-row">
            <span className="shop-order-n">{i + 1}</span>
            <span className="grow">{a}</span>
            <button type="button" className="x-btn" aria-label={`Move ${a} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
            <button type="button" className="x-btn" aria-label={`Move ${a} down`} disabled={i === order.length - 1} onClick={() => move(i, 1)}>↓</button>
          </li>
        ))}
      </ol>
      <button type="button" className="linkish start" onClick={() => onChange(ALL_AISLES)}>Back to the usual order</button>
    </section>
  );
}

export function ShopMode({ aisles, order, onOrder, onTick, onClose }: {
  aisles: Array<{ aisle: MasterAisle; lines: MasterLine[] }>;
  order: MasterAisle[];
  onOrder: (o: MasterAisle[]) => void;
  onTick: (l: MasterLine) => void;
  onClose: () => void;
}) {
  useWakeLock(true);
  const [ordering, setOrdering] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    document.body.classList.add('no-scroll');
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('no-scroll');
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const lines = aisles.flatMap((g) => g.lines);
  const basket = lines.filter((l) => l.done);
  const left = aisles.map((g) => ({ ...g, lines: g.lines.filter((l) => !l.done) })).filter((g) => g.lines.length);
  const pct = lines.length ? Math.round((basket.length / lines.length) * 100) : 0;
  // The moment the last thing goes in the basket: paws everywhere.
  const { reduced, snap } = useKit();
  const queued = snap.queued ?? 0;
  const all = left.length === 0 && lines.length > 0;
  const was = useRef(all);
  const [party, setParty] = useState(0);
  useEffect(() => {
    if (all && !was.current && !reduced) setParty((n) => n + 1);
    was.current = all;
  }, [all, reduced]);
  useEffect(() => {
    if (!party) return;
    const t = window.setTimeout(() => setParty(0), 3200);
    return () => window.clearTimeout(t);
  }, [party]);
  const setOrder = (o: MasterAisle[]) => { saveAisleOrder(o); onOrder(o); };

  const row = (l: MasterLine) => (
    <li key={l.key}>
      <button type="button" className={`shop-line${l.done ? ' done' : ''}`} role="checkbox" aria-checked={l.done} onClick={() => onTick(l)}>
        <span className="shop-box" aria-hidden="true" />
        <span className="stack tight grow">
          <span className="shop-text">{l.text}</span>
          {l.from.length > 1 && !l.done && <span className="small muted">{l.from.join(' + ')}</span>}
        </span>
      </button>
    </li>
  );

  return (
    <div className="step-view shop-view" role="dialog" aria-modal="true" aria-label="Shop mode">
      <div className="step-top">
        <span className="hand">At the store</span>
        <button ref={closeRef} type="button" className="icon-btn" aria-label="Close shop mode" onClick={onClose}><CloseIcon /></button>
      </div>
      <div className="shop-progress">
        <div className="row">
          <strong className="grow">{basket.length} of {lines.length} in the basket</strong>
          <button type="button" className="linkish" aria-expanded={ordering} onClick={() => setOrdering(!ordering)}>{ordering ? 'Done' : 'Aisle order'}</button>
        </div>
        <span className="shop-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
        {queued > 0 && <span className="small offline-note" role="status">No signal. {queued === 1 ? 'A tick is' : `${queued} ticks are`} saved on this phone and will send when you're back online.</span>}
      </div>
      {ordering && <AisleOrder order={order} onChange={setOrder} />}
      {left.length === 0 && lines.length > 0 && (
        <div className="card center shop-done rise">
          <Cat role="chef" size={84} hat className="shop-cheer" />
          <h2>Everything's in the basket</h2>
          <p className="muted">Off to the checkout. See you at the stove.</p>
          <button type="button" className="btn small" onClick={onClose}>Done shopping</button>
        </div>
      )}
      {party > 0 && <PawConfetti key={party} />}
      {left.map((g) => (
        <section key={g.aisle} className="shop-aisle" aria-label={g.aisle}>
          <h3 className="eyebrow">{g.aisle}</h3>
          <ul className="plain-list">{g.lines.map(row)}</ul>
        </section>
      ))}
      {basket.length > 0 && (
        <section className="shop-aisle shop-basket" aria-label="In the basket">
          <h3 className="eyebrow">In the basket ({basket.length})</h3>
          <ul className="plain-list">{basket.map(row)}</ul>
        </section>
      )}
    </div>
  );
}
