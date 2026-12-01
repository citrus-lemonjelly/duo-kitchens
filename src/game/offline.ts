// Grocery ticks without signal. In the shop the phone often has no connection, so a tick that
// can't reach the kitchen is kept on the phone in a queue, shown as done straight away, and sent
// in order once the connection is back. Only ticks and small edits queue; adding things still
// needs a connection.
import type { GroceryPatch, GroceryRow, Slot } from './types';

export type MarkKind = 'got' | 'have' | 'need';

export type QueuedOp =
  | { t: 'mark'; kind: MarkKind; key: string; on: boolean }
  | { t: 'update'; id: string; patch: GroceryPatch };

/** Adds an op to the queue. A later tick of the same line replaces the earlier one. */
export function queueOp(q: QueuedOp[], op: QueuedOp): QueuedOp[] {
  if (op.t === 'mark') return [...q.filter((x) => !(x.t === 'mark' && x.kind === op.kind && x.key === op.key)), op];
  const same = q.find((x): x is Extract<QueuedOp, { t: 'update' }> => x.t === 'update' && x.id === op.id);
  if (!same) return [...q, op];
  return [...q.filter((x) => x !== same), { t: 'update', id: op.id, patch: { ...same.patch, ...op.patch } }];
}

/** The id a tick gets on this phone until the kitchen gives it a real one. */
export const localMarkId = (kind: MarkKind, key: string) => `local-${kind}-${key}`;

/** The list as it will be once the queue is sent: what the phone shows in the meantime. */
export function applyQueue(rows: GroceryRow[], q: QueuedOp[], me: Slot, now: string): GroceryRow[] {
  let out = rows;
  for (const op of q) {
    if (op.t === 'update') {
      out = out.map((g) => (g.id === op.id ? { ...g, ...op.patch } : g));
    } else if (op.on) {
      if (!out.some((g) => g.kind === op.kind && g.text === op.key)) {
        out = [...out, {
          id: localMarkId(op.kind, op.key), kind: op.kind, text: op.key, cuisine: '', ingredients: [],
          makes: null, servings: 2, done: false, addedBy: me, addedAt: now,
        }];
      }
    } else {
      out = out.filter((g) => !(g.kind === op.kind && g.text === op.key));
    }
  }
  return out;
}

/** True when a failure was the connection rather than the kitchen saying no. */
export function isNetworkError(err: unknown, online = true): boolean {
  if (!online) return true;
  const msg = String((err as { message?: string })?.message ?? err ?? '');
  return /Failed to fetch|NetworkError|Load failed|network connection|timed out|offline/i.test(msg);
}

/** Reads a saved queue, keeping only well-formed ops for this kitchen. */
export function parseQueue(raw: unknown, kitchen: string): QueuedOp[] {
  if (!raw || typeof raw !== 'object') return [];
  const r = raw as { kitchen?: unknown; ops?: unknown };
  if (r.kitchen !== kitchen || !Array.isArray(r.ops)) return [];
  return r.ops.filter((o): o is QueuedOp => {
    if (!o || typeof o !== 'object') return false;
    const x = o as Record<string, unknown>;
    if (x.t === 'mark') return (x.kind === 'got' || x.kind === 'have' || x.kind === 'need') && typeof x.key === 'string' && typeof x.on === 'boolean';
    if (x.t === 'update') return typeof x.id === 'string' && !!x.patch && typeof x.patch === 'object';
    return false;
  }).slice(0, 300);
}
