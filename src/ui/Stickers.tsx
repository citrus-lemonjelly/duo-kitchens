// The sticker sheet in the passport: a scalloped badge for each sticker, earned ones in colour,
// the rest faded with how to earn them. Newly earned ones get a "New" tag once on each phone.
import { useEffect, useState, type ReactNode } from 'react';
import { earnedStickers, STICKERS, type Sticker, type StickerMark } from '../game/stickers';
import type { Entry } from '../game/types';
import { getPrefs, setPrefs } from '../prefs';
import { Paw } from './icons';

const MARKS: Record<Exclude<StickerMark, 'num'>, ReactNode> = {
  paw: <g transform="translate(11.6 12) scale(0.62)"><Paw size={40} color="currentColor" /></g>,
  leaf: <path d="M14 33 q-2 -18 20 -20 q2 20 -20 20 z M14 33 l14 -14" fill="currentColor" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />,
  heart: <path d="M24 34 l-9 -9 c-5 -6 2 -13 9 -7 c7 -6 14 1 9 7 z" fill="currentColor" />,
  star: <path d="M24 12 l3.6 7.6 8.4 1 -6.2 5.8 1.6 8.2 -7.4 -4.2 -7.4 4.2 1.6 -8.2 -6.2 -5.8 8.4 -1 z" fill="currentColor" />,
  camera: (
    <g fill="none" stroke="currentColor" strokeWidth={3} strokeLinejoin="round">
      <path d="M12 18 h6 l3 -4 h6 l3 4 h6 v14 h-24 z" />
      <circle cx={24} cy={25} r={4.5} />
    </g>
  ),
  dice: (
    <g>
      <rect x={13} y={13} width={22} height={22} rx={5} fill="none" stroke="currentColor" strokeWidth={3} />
      <circle cx={19} cy={19} r={2.2} fill="currentColor" /><circle cx={24} cy={24} r={2.2} fill="currentColor" /><circle cx={29} cy={29} r={2.2} fill="currentColor" />
    </g>
  ),
  globe: (
    <g fill="none" stroke="currentColor" strokeWidth={2.6}>
      <circle cx={24} cy={24} r={11} />
      <ellipse cx={24} cy={24} rx={5} ry={11} />
      <path d="M13 24 h22 M15 18 h18 M15 30 h18" />
    </g>
  ),
  pot: (
    <g fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
      <path d="M13 22 h22 v8 q0 5 -5 5 h-12 q-5 0 -5 -5 z M10 22 h28 M21 18 h6" />
      <path d="M20 14 q2 -3 0 -5 M28 14 q2 -3 0 -5" strokeWidth={2} />
    </g>
  ),
  cal: (
    <g fill="none" stroke="currentColor" strokeWidth={2.8} strokeLinejoin="round">
      <rect x={13} y={15} width={22} height={20} rx={3} />
      <path d="M13 21 h22 M19 12 v5 M29 12 v5" strokeLinecap="round" />
      <circle cx={28} cy={28} r={2.4} fill="currentColor" stroke="none" />
    </g>
  ),
};

// A scalloped badge edge: 14 bumps round a circle.
const EDGE = (() => {
  const n = 14;
  let d = '';
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * Math.PI * 2;
    const x = 24 + Math.cos(a) * 21;
    const y = 24 + Math.sin(a) * 21;
    if (k === 0) d += `M${x.toFixed(1)} ${y.toFixed(1)}`;
    else {
      const m = ((k - 0.5) / n) * Math.PI * 2;
      d += ` Q${(24 + Math.cos(m) * 25.5).toFixed(1)} ${(24 + Math.sin(m) * 25.5).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
  }
  return `${d} Z`;
})();

export function StickerBadge({ s, got, size = 58 }: { s: Sticker; got: boolean; size?: number }) {
  return (
    <svg className={`sticker-badge ink-${s.color}${got ? '' : ' locked'}`} viewBox="-2 -2 52 52" width={size} height={size} aria-hidden="true">
      <path className="sb-edge" d={EDGE} />
      <circle className="sb-ring" cx={24} cy={24} r={16.5} />
      {s.mark === 'num' ? (
        <text x={24} y={29.5} textAnchor="middle" className="sb-num">{s.num}</text>
      ) : (
        MARKS[s.mark]
      )}
    </svg>
  );
}

export function StickerSheet({ entries }: { entries: Entry[] }) {
  const earned = earnedStickers(entries);
  // Which ones are new on this phone, worked out once when the sheet opens.
  const [fresh] = useState(() => new Set(earned.filter((id) => !getPrefs().stickersSeen.includes(id))));
  const [all, setAll] = useState(false);
  const key = earned.join(',');

  useEffect(() => {
    const seen = getPrefs().stickersSeen;
    const ids = key ? key.split(',') : [];
    if (ids.some((id) => !seen.includes(id))) setPrefs({ stickersSeen: [...new Set([...seen, ...ids])] });
  }, [key]);

  const got = STICKERS.filter((s) => earned.includes(s.id));
  const toCome = STICKERS.filter((s) => !earned.includes(s.id));
  const shown = all ? toCome : toCome.slice(0, Math.max(2, 8 - got.length));

  return (
    <section className="ruled stickers" aria-labelledby="stickers-h">
      <div className="row" style={{ gap: 8 }}>
        <span className="hand grow" id="stickers-h">Stickers</span>
        <span className="small muted" style={{ fontWeight: 800 }}>{got.length} of {STICKERS.length}</span>
      </div>
      <ul className="sticker-grid">
        {got.map((s) => (
          <li key={s.id} className={fresh.has(s.id) ? 'new' : ''}>
            <StickerBadge s={s} got />
            <span className="sticker-name">{s.name}</span>
            {fresh.has(s.id) && <span className="sticker-new">New</span>}
          </li>
        ))}
        {shown.map((s) => (
          <li key={s.id} className="locked">
            <StickerBadge s={s} got={false} />
            <span className="sticker-name">{s.hint}</span>
          </li>
        ))}
      </ul>
      {toCome.length > shown.length || all ? (
        <button type="button" className="linkish" style={{ alignSelf: 'center' }} onClick={() => setAll(!all)}>
          {all ? 'Fewer' : `${toCome.length - shown.length} more to earn`}
        </button>
      ) : null}
    </section>
  );
}
