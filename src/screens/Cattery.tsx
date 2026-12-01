// The Cattery tab: the kitchen's cats hanging out in their own room. Tap a cat to say hi. Toys
// and furniture unlock as you cook, and you choose what's out and the wallpaper.
import { useEffect, useId, useMemo, useState } from 'react';
import {
  catSpots, nextUnlock, progressOf, ROOM_ITEMS, roomItems, unlockedItems, WALLS,
  type Progress, type RoomItemId, type Spot, type WallId,
} from '../game/cattery';
import { seasonOutfit } from '../game/stickers';
import type { HouseCat } from '../game/types';
import { useKit } from '../kit';
import { getPrefs, setPrefs, usePrefs } from '../prefs';
import { CatFace, COATS, useCats } from '../ui/Cat';

const OL = '#4A2C22';

/** Where each spot is in the room (the cat's middle, and where it sits). */
const SPOT_AT: Record<Spot, { x: number; y: number }> = {
  tower: { x: 300, y: 78 },
  window: { x: 73, y: 126 },
  cushion: { x: 80, y: 236 },
  rug: { x: 178, y: 244 },
  'floor-a': { x: 150, y: 252 },
  'floor-b': { x: 212, y: 256 },
};

function lineFor(cat: HouseCat, spot: Spot, items: Set<RoomItemId>, k: number): string {
  const n = cat.name;
  const here: Record<Spot, string> = {
    tower: `${n} has claimed the top of the tower. Nobody else is allowed up.`,
    window: `${n} is watching the birds. Very important work.`,
    cushion: `${n} is napping on the cushion. Do not disturb.`,
    rug: `${n} is rolling around on the rug for no reason.`,
    'floor-a': `${n} is waiting by the door in case dinner is early.`,
    'floor-b': `${n} would like to remind you it's almost snack time.`,
  };
  const more = [
    here[spot],
    items.has('yarn') ? `${n} is guarding the yarn. It's theirs now.` : `${n} purrs.`,
    items.has('fishbowl') ? `${n} has been staring at the fish for an hour.` : `${n} blinks slowly. That's a cat "I love you".`,
    items.has('mouse') ? `${n} caught the toy mouse. Again.` : `${n} wants to know what's for dinner.`,
    `${n} knocked something off a shelf. Unrelated, probably.`,
  ];
  return more[k % more.length]!;
}

function WallPattern({ id, wall }: { id: string; wall: WallId }) {
  if (wall === 'rose') {
    return (
      <pattern id={id} width={28} height={28} patternUnits="userSpaceOnUse">
        <rect width={28} height={28} fill="#F8E1E6" />
        <rect width={13} height={28} fill="#F2CBD4" />
      </pattern>
    );
  }
  if (wall === 'latte') {
    return (
      <pattern id={id} width={24} height={24} patternUnits="userSpaceOnUse">
        <rect width={24} height={24} fill="#EFDFCD" />
        <circle cx={6} cy={6} r={2.6} fill="#D9BD9F" />
        <circle cx={18} cy={18} r={2.6} fill="#D9BD9F" />
      </pattern>
    );
  }
  if (wall === 'lavender') {
    return (
      <pattern id={id} width={26} height={26} patternUnits="userSpaceOnUse">
        <rect width={26} height={26} fill="#ECE4F4" />
        <path d="M0 0 L26 26 M26 0 L0 26" stroke="#D6C8EA" strokeWidth={2} />
      </pattern>
    );
  }
  return (
    <pattern id={id} width={20} height={20} patternUnits="userSpaceOnUse">
      <rect width={20} height={20} fill="#FBF1E6" />
      <circle cx={10} cy={10} r={1.6} fill="#EFD9C7" />
    </pattern>
  );
}

function RoomCat({ cat, spot, sleepy, hop, onTap }: { cat: HouseCat; spot: Spot; sleepy: boolean; hop: boolean; onTap: () => void }) {
  const { x, y } = SPOT_AT[spot];
  const base = (COATS[cat.coat] ?? COATS['orange-tabby']).base;
  return (
    <g
      className={`room-cat${hop ? ' hop' : ''}`} role="button" tabIndex={0} aria-label={`Say hi to ${cat.name}`}
      onClick={onTap} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(); } }}
    >
      <path d={`M${x + 16} ${y - 8} q22 -2 18 -26`} stroke={OL} strokeWidth={9} fill="none" strokeLinecap="round" />
      <path d={`M${x + 16} ${y - 8} q22 -2 18 -26`} stroke={base} strokeWidth={5} fill="none" strokeLinecap="round" />
      <ellipse cx={x} cy={y - 15} rx={23} ry={17} fill={base} stroke={OL} strokeWidth={2.5} />
      <g transform={`translate(${x - 27} ${y - 64})`}>
        <CatFace cat={cat} size={54} sleepy={sleepy} />
      </g>
      <ellipse cx={x - 9} cy={y - 2} rx={6.5} ry={4} fill={base} stroke={OL} strokeWidth={2} />
      <ellipse cx={x + 9} cy={y - 2} rx={6.5} ry={4} fill={base} stroke={OL} strokeWidth={2} />
    </g>
  );
}

function Room({ items, wall, cats, onCat, hop }: { items: Set<RoomItemId>; wall: WallId; cats: HouseCat[]; onCat: (i: number, s: Spot) => void; hop: number | null }) {
  const pat = `wall-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const season = seasonOutfit(new Date());
  const spots = catSpots(items, cats.length);
  const castle = items.has('castle');
  const tall = castle || items.has('tower');
  return (
    <svg className="cattery-svg" viewBox="0 0 360 280" role="img" aria-label="The cats' room">
      <defs><WallPattern id={pat} wall={wall} /></defs>
      <rect width={360} height={190} fill={`url(#${pat})`} />
      <rect y={190} width={360} height={90} fill="#DDBA94" />
      <path d="M0 212 H360 M0 236 H360 M0 260 H360 M60 190 v22 M180 190 v22 M300 190 v22 M120 212 v24 M240 212 v24 M40 236 v24 M160 236 v24 M280 236 v24 M90 260 v20 M210 260 v20 M330 260 v20" stroke="#C49B76" strokeWidth={1.5} />
      <rect y={184} width={360} height={8} fill="#FFF6EE" stroke="#C49B76" strokeWidth={1.5} />

      {/* the window, with the season outside */}
      <rect x={28} y={30} width={90} height={92} rx={6} fill="#D7E6F3" stroke={OL} strokeWidth={4} />
      {season === 'santa' && <g fill="#FFFFFF">{[[44, 48], [70, 60], [98, 44], [56, 84], [88, 96], [104, 74], [40, 106]].map(([cx, cy]) => <circle key={`${cx}`} cx={cx} cy={cy} r={2.6} />)}</g>}
      {season === 'scarf' && <g fill="#D98A4E">{[[48, 52], [92, 66], [62, 96]].map(([cx, cy]) => <path key={`${cx}`} d={`M${cx} ${cy} q-2 -8 6 -9 q1 8 -6 9 z`} />)}</g>}
      {!season && <g fill="#F2B6C6">{[[50, 50], [94, 62], [66, 92], [100, 100]].map(([cx, cy]) => <circle key={`${cx}`} cx={cx} cy={cy} r={4} />)}</g>}
      <path d="M73 32 V120 M30 76 H116" stroke={OL} strokeWidth={3.5} />
      <path d="M22 26 h18 q-6 50 4 100 h-22 z M124 26 h-18 q6 50 -4 100 h22 z" fill="#E7A9B8" stroke={OL} strokeWidth={3} strokeLinejoin="round" />
      <rect x={18} y={22} width={110} height={8} rx={4} fill="#C49B76" stroke={OL} strokeWidth={2.5} />
      {items.has('window-seat') && (
        <g>
          <rect x={18} y={122} width={110} height={14} rx={5} fill="#C49B76" stroke={OL} strokeWidth={3} />
          <rect x={24} y={116} width={98} height={9} rx={4.5} fill="#F2CBD4" stroke={OL} strokeWidth={2.5} />
        </g>
      )}
      {items.has('pumpkin') && (
        <g transform="translate(20 236)">
          <ellipse cx={0} cy={0} rx={15} ry={12} fill="#E0975A" stroke={OL} strokeWidth={2.5} />
          <path d="M-5 -11 q-3 11 0 22 M5 -11 q3 11 0 22" stroke="#B8703A" strokeWidth={2} fill="none" />
          <path d="M0 -12 q1 -6 5 -7" stroke="#8A5532" strokeWidth={3} fill="none" strokeLinecap="round" />
        </g>
      )}

      {items.has('lights') && (
        <g>
          <path d="M0 12 Q90 40 180 14 T360 12" stroke={OL} strokeWidth={1.5} fill="none" />
          {[[22, 18, '#F6D58A'], [58, 27, '#F2B6C6'], [96, 30, '#D6C8EA'], [134, 25, '#F6D58A'], [172, 16, '#F2B6C6'], [210, 13, '#D6C8EA'], [250, 22, '#F6D58A'], [292, 24, '#F2B6C6'], [334, 15, '#D6C8EA']].map(([cx, cy, f]) => (
            <ellipse key={`${cx}`} className="room-bulb" cx={cx as number} cy={(cy as number) + 5} rx={3.5} ry={5} fill={f as string} stroke={OL} strokeWidth={1.2} />
          ))}
        </g>
      )}

      {items.has('painting') && (
        <g>
          <rect x={158} y={40} width={60} height={48} rx={3} fill="#FFF6EE" stroke="#C49B76" strokeWidth={6} />
          <circle cx={188} cy={64} r={14} fill="none" stroke="#B24C66" strokeWidth={2} strokeDasharray="3 2" />
          <path d="M188 70 l-6 -6 c-3 -4 2 -8 6 -4 c4 -4 9 0 6 4 z" fill="#B24C66" />
        </g>
      )}
      {items.has('fishbowl') && (
        <g>
          <rect x={150} y={132} width={76} height={7} rx={3} fill="#C49B76" stroke={OL} strokeWidth={2.5} />
          <path d="M174 132 q-14 -22 6 -34 h16 q20 12 6 34 z" fill="#D7E6F3" stroke={OL} strokeWidth={2.5} />
          <path d="M184 118 q6 -6 12 0 q-6 6 -12 0 z M196 118 l5 -4 v8 z" fill="#E0975A" />
          <path d="M172 104 h32" stroke={OL} strokeWidth={2} />
        </g>
      )}

      {tall && (
        <g>
          <rect x={256} y={250} width={88} height={14} rx={4} fill="#C49B76" stroke={OL} strokeWidth={3} />
          <rect x={293} y={78} width={14} height={174} fill="#E8CFB2" stroke={OL} strokeWidth={3} />
          <path d="M293 100 h14 M293 116 h14 M293 132 h14 M293 182 h14 M293 198 h14 M293 214 h14 M293 230 h14" stroke="#C49B76" strokeWidth={2} />
          {castle && (
            <g>
              <rect x={262} y={176} width={76} height={56} rx={6} fill="#F2CBD4" stroke={OL} strokeWidth={3} />
              <ellipse cx={300} cy={208} rx={14} ry={16} fill="#4A2C22" opacity={0.85} />
              <path d="M330 76 v-30 l16 7 -16 7" fill="#E7A9B8" stroke={OL} strokeWidth={2.5} strokeLinejoin="round" />
            </g>
          )}
          <rect x={262} y={162} width={76} height={11} rx={4} fill="#E7A9B8" stroke={OL} strokeWidth={3} />
          <rect x={270} y={120} width={66} height={11} rx={4} fill="#E7A9B8" stroke={OL} strokeWidth={3} />
          <rect x={264} y={76} width={72} height={11} rx={4} fill="#E7A9B8" stroke={OL} strokeWidth={3} />
          <path d="M276 131 v18" stroke={OL} strokeWidth={1.5} />
          <circle className="room-pom" cx={276} cy={152} r={5} fill="#F6D58A" stroke={OL} strokeWidth={2} />
        </g>
      )}
      {items.has('post') && (
        <g>
          <ellipse cx={243} cy={256} rx={18} ry={6} fill="#C49B76" stroke={OL} strokeWidth={2.5} />
          <rect x={236} y={198} width={15} height={58} fill="#E8CFB2" stroke={OL} strokeWidth={2.5} />
          <path d="M236 210 h15 M236 222 h15 M236 234 h15 M236 246 h15" stroke="#C49B76" strokeWidth={2} />
          <rect x={232} y={194} width={23} height={7} rx={3} fill="#E7A9B8" stroke={OL} strokeWidth={2.5} />
        </g>
      )}
      {items.has('rug') && (
        <g>
          <ellipse cx={178} cy={248} rx={66} ry={17} fill="#F2CBD4" stroke="#E7A9B8" strokeWidth={3} />
          <ellipse cx={178} cy={248} rx={50} ry={11} fill="none" stroke="#FFF6EE" strokeWidth={2} strokeDasharray="5 4" />
        </g>
      )}
      {items.has('cushion') && (
        <g>
          <ellipse cx={80} cy={240} rx={42} ry={14} fill="#D88FA2" stroke={OL} strokeWidth={3} />
          <ellipse cx={80} cy={235} rx={34} ry={9} fill="#F2CBD4" />
        </g>
      )}
      {items.has('feather') && (
        <g>
          <path d="M128 268 L146 206" stroke="#C49B76" strokeWidth={3} strokeLinecap="round" />
          <path d="M146 206 q-12 -14 2 -26 q10 14 -2 26 z" fill="#D6C8EA" stroke={OL} strokeWidth={2} />
          <path d="M146 206 l3 -22" stroke={OL} strokeWidth={1.2} />
        </g>
      )}
      {items.has('yarn') && (
        <g>
          <path d="M120 266 q-20 6 -30 -2 t-22 4" stroke="#B24C66" strokeWidth={2} fill="none" />
          <circle cx={128} cy={262} r={11} fill="#E7A9B8" stroke={OL} strokeWidth={2.5} />
          <path d="M120 256 q8 4 14 14 M118 264 q10 -6 20 -6 M124 252 q6 8 2 20" stroke="#B24C66" strokeWidth={1.6} fill="none" />
        </g>
      )}
      {items.has('mouse') && (
        <g>
          <path d="M228 272 q10 6 20 -2" stroke={OL} strokeWidth={1.8} fill="none" />
          <ellipse cx={220} cy={270} rx={10} ry={6} fill="#C9B8B2" stroke={OL} strokeWidth={2} />
          <circle cx={213} cy={264} r={3.5} fill="#F2CBD4" stroke={OL} strokeWidth={1.5} />
          <circle cx={211} cy={270} r={1.2} fill={OL} />
        </g>
      )}

      {cats.map((c, i) => spots[i] && (
        <RoomCat key={c.id ?? i} cat={c} spot={spots[i]!} sleepy={spots[i] === 'cushion'} hop={hop === i} onTap={() => onCat(i, spots[i]!)} />
      ))}
    </svg>
  );
}

function ToGo({ p, item }: { p: Progress; item: (typeof ROOM_ITEMS)[number] }) {
  const m = item.need.match(/^(Stamp|Cook) (\d+)/);
  if (!m) return null;
  const goal = Number(m[2]);
  const have = m[1] === 'Stamp' ? p.stamps : p.cuisines;
  return <span className="small muted"> ({goal - have} to go)</span>;
}

export function CatteryScreen() {
  const { snap, go } = useKit();
  const { all } = useCats();
  const prefs = usePrefs();
  const p = useMemo(() => progressOf(snap.entries), [snap.entries]);
  const unlocked = unlockedItems(p);
  const items = roomItems(p, prefs.room.away);
  const wall = WALLS.find((w) => w.id === prefs.room.wall && w.unlocked(p))?.id ?? 'cream';
  const next = nextUnlock(p);
  const [say, setSay] = useState('Tap a cat to say hi.');
  const [hop, setHop] = useState<number | null>(null);
  const [taps, setTaps] = useState(0);
  // What's new on this phone, worked out once when the room opens.
  const [fresh] = useState(() => new Set(unlocked.filter((id) => !getPrefs().room.seen.includes(id))));

  // Visiting the room clears the tab's dot for anything newly unlocked.
  const key = unlocked.join(',');
  useEffect(() => {
    const seen = prefs.room.seen;
    if (key.split(',').some((id) => !seen.includes(id))) setPrefs({ room: { ...prefs.room, seen: key.split(',') } });
  }, [key, prefs.room]);
  useEffect(() => {
    if (hop == null) return;
    const t = window.setTimeout(() => setHop(null), 700);
    return () => window.clearTimeout(t);
  }, [hop, taps]);

  const room = (patch: Partial<typeof prefs.room>) => setPrefs({ room: { ...prefs.room, ...patch } });
  const toggle = (id: RoomItemId) => room({ away: prefs.room.away.includes(id) ? prefs.room.away.filter((x) => x !== id) : [...prefs.room.away, id] });

  return (
    <>
      <header className="page-head">
        <div className="grow stack tight">
          <span className="hand">Where the cats hang out</span>
          <h1>Cattery</h1>
        </div>
        <span className="small muted" style={{ fontWeight: 800 }}>{unlocked.length} of {ROOM_ITEMS.length} things</span>
      </header>

      <section className="cattery-room">
        <Room items={items} wall={wall} cats={all} hop={hop} onCat={(i, s) => { setHop(i); setTaps(taps + 1); setSay(lineFor(all[i]!, s, items, taps)); }} />
        <p className="cattery-say hand" role="status" aria-live="polite">{say}</p>
      </section>

      {next ? (
        <section className="ruled row" aria-label="Next for the room" style={{ gap: 10 }}>
          <span className="grow stack tight">
            <span className="hand">Next for the room</span>
            <span className="t">{next.name}</span>
            <span className="small">{next.need}<ToGo p={p} item={next} /></span>
          </span>
          <button type="button" className="btn ghost small" onClick={() => go('home')}>Cook something</button>
        </section>
      ) : (
        <section className="ruled" aria-label="The room is done"><span className="hand">Every toy unlocked. The cats are living their best life.</span></section>
      )}

      <section className="card cattery-deco" aria-label="Decorate">
        <h2>Decorate</h2>
        <div className="stack tight">
          <span className="lab">Wallpaper</span>
          <div className="wall-picks" role="group" aria-label="Wallpaper">
            {WALLS.map((w) => {
              const ok = w.unlocked(p);
              return (
                <button key={w.id} type="button" className={`wall-pick wall-${w.id}`} aria-pressed={wall === w.id} disabled={!ok} onClick={() => room({ wall: w.id })}>
                  <span className="wall-swatch" aria-hidden="true" />
                  <span className="small">{w.name}</span>
                  {!ok && <span className="small muted wall-need">{w.need}</span>}
                </button>
              );
            })}
          </div>
        </div>
        <div className="stack tight">
          <span className="lab">In the room</span>
          <ul className="plain-list room-items">
            {ROOM_ITEMS.map((it) => {
              const ok = unlocked.includes(it.id);
              const out = ok && !prefs.room.away.includes(it.id);
              return (
                <li key={it.id}>
                  {ok ? (
                    <button type="button" className="room-item" aria-pressed={out} onClick={() => toggle(it.id)}>
                      <span className="grow">{it.name}{fresh.has(it.id) && <span className="sticker-new room-new">New</span>}</span>
                      <span className="small muted">{out ? 'Out' : 'Put away'}</span>
                    </button>
                  ) : (
                    <span className="room-item locked">
                      <span className="grow">{it.name}</span>
                      <span className="small muted">{it.need}</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        <button type="button" className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={() => go('cats')}>Change how the cats look</button>
        <p className="small muted">Toys unlock as you cook: stamps, new cuisines and passport stickers. What's out and the wallpaper are chosen on each phone.</p>
      </section>
    </>
  );
}
