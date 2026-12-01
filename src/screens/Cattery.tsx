// The Cattery tab: the kitchen's cats hanging out in their own room. Tap a cat to say hi. Toys
// and furniture unlock as you cook; the wallpaper, floor, colours, view and who sits where are
// yours to choose on each phone.
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import {
  catSpots, FLOORS, nextUnlock, openSpots, progressOf, ROOM_ITEMS, roomItems, SOFT, SOFT_IDS, SPOT_LABEL, unlockedItems, VIEWS, WALLS,
  type FloorId, type Progress, type RoomItemId, type SharedRoom, type SoftId, type Spot, type ViewId, type WallId,
} from '../game/cattery';
import { seasonOutfit } from '../game/stickers';
import type { HouseCat } from '../game/types';
import { errText, useKit } from '../kit';
import { setRoom } from '../game/rules';
import { getPrefs, setPrefs, usePrefs } from '../prefs';
import { CatFigure, useCats } from '../ui/Cat';

const OL = '#4A2C22';
const SCALE = 0.29;

/** Where each spot is in the room: the cat's middle, and the line it sits on. */
const SPOT_AT: Record<Spot, { x: number; y: number }> = {
  tower: { x: 300, y: 78 },
  shelf: { x: 226, y: 152 },
  window: { x: 73, y: 124 },
  cushion: { x: 80, y: 238 },
  box: { x: 222, y: 262 },
  rug: { x: 172, y: 250 },
  'floor-a': { x: 150, y: 256 },
  'floor-b': { x: 196, y: 262 },
};

/** Where a cat is, said in a sentence: "Cleo is on top of the tower". */
const SPOT_WHERE: Record<Spot, string> = {
  tower: 'on top of the tower', shelf: 'up on the wall shelf', window: 'in the window seat', cushion: 'curled up on the cushion',
  box: 'in the box', rug: 'on the rug', 'floor-a': 'by the door', 'floor-b': 'on the floor',
};

function sleepyLine(cat: HouseCat, k: number): string {
  const n = cat.name;
  const lines = [
    `${n} opens one sleepy eye, then closes it again.`,
    `${n} stretches, yawns and flops back down.`,
    `${n} mrrps softly. It's very late, you know.`,
    `${n} curls up tighter. Five more minutes.`,
  ];
  return lines[k % lines.length]!;
}

function lineFor(cat: HouseCat, spot: Spot, items: Set<RoomItemId>, k: number): string {
  const n = cat.name;
  const here: Record<Spot, string> = {
    tower: `${n} has claimed the top of the tower. Nobody else is allowed up.`,
    shelf: `${n} is up on the shelf, judging everyone below.`,
    window: `${n} is watching the birds. Very important work.`,
    cushion: `${n} is napping. Do not disturb.`,
    box: `${n} is in the box. If it fits, it sits.`,
    rug: `${n} is rolling around on the rug for no reason.`,
    'floor-a': `${n} is waiting by the door in case dinner is early.`,
    'floor-b': `${n} would like to remind you it's almost snack time.`,
  };
  const more = [
    here[spot],
    items.has('yarn') ? `${n} is guarding the yarn. It's theirs now.` : `${n} purrs.`,
    items.has('fishbowl') ? `${n} has been staring at the fish for an hour.` : `${n} blinks slowly. That's a cat "I love you".`,
    items.has('mouse') ? `${n} caught the toy mouse. Again.` : `${n} wants to know what's for dinner.`,
    cat.hat ? `${n} would like everyone to notice the hat.` : `${n} knocked something off a shelf. Unrelated, probably.`,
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

function Floor({ floor }: { floor: FloorId }) {
  if (floor === 'tiles') {
    const tiles: ReactNode[] = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 15; c++) {
      if ((r + c) % 2) tiles.push(<rect key={`${r}-${c}`} x={c * 24} y={190 + r * 18} width={24} height={18} fill="#EEC4CE" />);
    }
    return <g><rect y={190} width={360} height={90} fill="#FBEEF1" />{tiles}</g>;
  }
  if (floor === 'latte') {
    return (
      <g>
        <rect y={190} width={360} height={90} fill="#EAD7C0" />
        <path d="M0 208 H360 M0 226 H360 M0 244 H360 M0 262 H360 M30 190 v18 M150 190 v18 M270 190 v18 M90 208 v18 M210 208 v18 M330 208 v18 M40 226 v18 M160 226 v18 M280 226 v18 M100 244 v18 M220 244 v18 M340 244 v18 M50 262 v18 M170 262 v18 M290 262 v18" stroke="#D2B595" strokeWidth={1.5} />
      </g>
    );
  }
  return (
    <g>
      <rect y={190} width={360} height={90} fill="#DDBA94" />
      <path d="M0 212 H360 M0 236 H360 M0 260 H360 M60 190 v22 M180 190 v22 M300 190 v22 M120 212 v24 M240 212 v24 M40 236 v24 M160 236 v24 M280 236 v24 M90 260 v20 M210 260 v20 M330 260 v20" stroke="#C49B76" strokeWidth={1.5} />
    </g>
  );
}

const dots = (pts: number[][], r: number, fill: string) => <g fill={fill}>{pts.map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />)}</g>;

/** What's outside the window. */
function View({ view }: { view: ViewId }) {
  const season = seasonOutfit(new Date());
  const v = view === 'season' ? (season === 'santa' ? 'snow' : season === 'scarf' ? 'leaves' : 'blossoms') : view;
  const sky = v === 'night' ? '#4C5384' : v === 'snow' ? '#E3ECF5' : '#D7E6F3';
  return (
    <g>
      <rect x={28} y={30} width={90} height={92} rx={6} fill={sky} />
      {v === 'snow' && dots([[44, 48], [70, 60], [98, 44], [56, 84], [88, 96], [104, 74], [40, 106], [62, 40], [108, 104]], 2.6, '#FFFFFF')}
      {v === 'snow' && <path d="M30 112 q22 -10 44 0 t44 0 v10 h-88 z" fill="#FFFFFF" />}
      {v === 'leaves' && <g fill="#D98A4E">{[[48, 52], [92, 66], [62, 96], [106, 98]].map(([cx, cy]) => <path key={`${cx}`} d={`M${cx} ${cy} q-2 -8 6 -9 q1 8 -6 9 z`} />)}</g>}
      {v === 'blossoms' && (
        <g>
          <path d="M28 52 Q60 60 86 46 M60 56 q8 10 4 22" stroke="#8A5532" strokeWidth={3} fill="none" strokeLinecap="round" />
          {dots([[50, 50], [70, 54], [84, 44], [64, 76], [40, 58]], 5, '#F2B6C6')}
          {dots([[50, 50], [70, 54], [84, 44], [64, 76], [40, 58]], 1.8, '#FFF3F6')}
          {dots([[98, 92], [106, 70]], 3, '#F2B6C6')}
        </g>
      )}
      {v === 'sunny' && (
        <g>
          <circle cx={96} cy={52} r={11} fill="#F6D58A" />
          <path d="M40 84 q6 -10 16 -6 q6 -8 14 0 q8 0 8 8 h-38 z" fill="#FFFFFF" />
        </g>
      )}
      {v === 'night' && (
        <g>
          <path d="M98 44 a12 12 0 1 0 8 20 a10 10 0 1 1 -8 -20 z" fill="#FFF3C4" />
          {dots([[44, 48], [66, 40], [52, 76], [84, 90], [104, 102], [40, 100], [76, 62]], 1.6, '#FFF3C4')}
        </g>
      )}
    </g>
  );
}

/** What a cat does when you tap it. Each tap picks the next one, so they don't repeat. */
export type Act = 'hop' | 'wiggle' | 'stretch' | 'love' | 'spin';
const ACTS: Act[] = ['hop', 'love', 'wiggle', 'stretch', 'spin'];

/** Morning to late afternoon, evening, or night (when the cats are asleep). */
export type TimeOfDay = 'day' | 'evening' | 'night';
export function timeOfDay(d: Date): TimeOfDay {
  const h = d.getHours();
  return h >= 21 || h < 6 ? 'night' : h >= 17 ? 'evening' : 'day';
}

function RoomCat({ cat, spot, act, sleepy, onTap }: { cat: HouseCat; spot: Spot; act: Act | null; sleepy: boolean; onTap: () => void }) {
  const { x, y } = SPOT_AT[spot];
  const loaf = spot === 'cushion';
  const dozing = loaf || sleepy;
  return (
    <g
      className={`room-cat${act ? ` ${act}` : ''}`} role="button" tabIndex={0} aria-label={`Say hi to ${cat.name}`}
      onClick={onTap} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(); } }}
    >
      <g transform={`translate(${x - 120 * SCALE} ${y - 300 * SCALE}) scale(${SCALE})`}>
        <CatFigure cat={cat} pose={loaf ? 'loaf' : 'sit'} sleepy={sleepy} />
        {dozing && !act && (
          <g className="room-zs" aria-hidden="true">
            <text x={loaf ? 196 : 206} y={loaf ? 110 : 58} className="room-z">z</text>
            <text x={loaf ? 196 : 206} y={loaf ? 110 : 58} className="room-z two">z</text>
            <text x={loaf ? 196 : 206} y={loaf ? 110 : 58} className="room-z three">Z</text>
          </g>
        )}
        {act === 'love' && (
          <g aria-hidden="true">
            {[0, 1, 2].map((k) => (
              <path
                key={k} className={`room-heart h${k}`} fill="#E7A9B8" stroke={OL} strokeWidth={4}
                d={`M${74 + k * 46} ${loaf ? 110 : 30} c-20 -28 -60 -8 -40 20 l40 36 l40 -36 c20 -28 -20 -48 -40 -20 z`}
              />
            ))}
          </g>
        )}
      </g>
    </g>
  );
}

function Room({ items, prefs, cats, spots, onCat, act, tod }: {
  items: Set<RoomItemId>;
  prefs: SharedRoom;
  cats: HouseCat[];
  spots: Spot[];
  onCat: (i: number, s: Spot) => void;
  act: { i: number; kind: Act } | null;
  tod: TimeOfDay;
}) {
  const glow = `glow-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const pat = `wall-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const castle = items.has('castle');
  const tall = castle || items.has('tower');
  const rug = SOFT[prefs.rug];
  const soft = SOFT[prefs.cushion];
  const inBox = spots.indexOf('box');
  return (
    <svg className="cattery-svg" viewBox="0 0 360 280" role="img" aria-label="The cats' room">
      <defs><WallPattern id={pat} wall={prefs.wall} /></defs>
      <rect width={360} height={190} fill={`url(#${pat})`} />
      <Floor floor={prefs.floor} />
      <rect y={184} width={360} height={8} fill="#FFF6EE" stroke="#C49B76" strokeWidth={1.5} />

      {/* the window */}
      <View view={prefs.view} />
      <rect x={28} y={30} width={90} height={92} rx={6} fill="none" stroke={OL} strokeWidth={4} />
      <path d="M73 32 V120 M30 76 H116" stroke={OL} strokeWidth={3.5} />
      <path d="M22 26 h18 q-6 50 4 100 h-22 z M124 26 h-18 q6 50 -4 100 h22 z" fill="#E7A9B8" stroke={OL} strokeWidth={3} strokeLinejoin="round" />
      <rect x={18} y={22} width={110} height={8} rx={4} fill="#C49B76" stroke={OL} strokeWidth={2.5} />
      {items.has('window-seat') && (
        <g>
          <rect x={18} y={122} width={110} height={14} rx={5} fill="#C49B76" stroke={OL} strokeWidth={3} />
          <rect x={24} y={116} width={98} height={9} rx={4.5} fill={soft.main} stroke={OL} strokeWidth={2.5} />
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
          <rect x={150} y={40} width={56} height={46} rx={3} fill="#FFF6EE" stroke="#C49B76" strokeWidth={6} />
          <circle cx={178} cy={63} r={13} fill="none" stroke="#B24C66" strokeWidth={2} strokeDasharray="3 2" />
          <path d="M178 69 l-6 -6 c-3 -4 2 -8 6 -4 c4 -4 9 0 6 4 z" fill="#B24C66" />
        </g>
      )}
      {items.has('fishbowl') && (
        <g>
          <rect x={148} y={132} width={60} height={7} rx={3} fill="#C49B76" stroke={OL} strokeWidth={2.5} />
          <path d="M170 132 q-14 -22 6 -34 h4 q20 12 6 34 z" fill="#D7E6F3" stroke={OL} strokeWidth={2.5} />
          <path d="M172 118 q6 -6 12 0 q-6 6 -12 0 z M184 118 l5 -4 v8 z" fill="#E0975A" />
          <path d="M164 104 h28" stroke={OL} strokeWidth={2} />
        </g>
      )}
      {items.has('shelves') && (
        <g>
          <rect x={194} y={150} width={62} height={8} rx={3} fill="#C49B76" stroke={OL} strokeWidth={2.5} />
          <path d="M202 158 l6 10 M248 158 l-6 10" stroke={OL} strokeWidth={2.5} strokeLinecap="round" />
        </g>
      )}
      {items.has('lamp') && (
        <g>
          <ellipse cx={140} cy={264} rx={12} ry={4} fill="#C49B76" stroke={OL} strokeWidth={2} />
          <path d="M140 262 V118" stroke={OL} strokeWidth={3} />
          <ellipse className="room-glow" cx={140} cy={128} rx={30} ry={22} fill="#FFF3C4" opacity={0.45} />
          <path d="M128 96 h24 l6 22 h-36 z" fill={soft.main} stroke={OL} strokeWidth={2.5} strokeLinejoin="round" />
        </g>
      )}

      {tall && (
        <g>
          <rect x={256} y={250} width={88} height={14} rx={4} fill="#C49B76" stroke={OL} strokeWidth={3} />
          <rect x={293} y={78} width={14} height={174} fill="#E8CFB2" stroke={OL} strokeWidth={3} />
          <path d="M293 100 h14 M293 116 h14 M293 132 h14 M293 182 h14 M293 198 h14 M293 214 h14 M293 230 h14" stroke="#C49B76" strokeWidth={2} />
          {castle && (
            <g>
              <rect x={262} y={176} width={76} height={56} rx={6} fill={soft.main} stroke={OL} strokeWidth={3} />
              <ellipse cx={300} cy={208} rx={14} ry={16} fill="#4A2C22" opacity={0.85} />
              <path d="M330 76 v-30 l16 7 -16 7" fill={soft.deep} stroke={OL} strokeWidth={2.5} strokeLinejoin="round" />
            </g>
          )}
          <rect x={262} y={162} width={76} height={11} rx={4} fill={soft.deep} stroke={OL} strokeWidth={3} />
          <rect x={270} y={120} width={66} height={11} rx={4} fill={soft.deep} stroke={OL} strokeWidth={3} />
          <rect x={264} y={76} width={72} height={11} rx={4} fill={soft.deep} stroke={OL} strokeWidth={3} />
          <path d="M276 131 v18" stroke={OL} strokeWidth={1.5} />
          <circle className="room-pom" cx={276} cy={152} r={5} fill="#F6D58A" stroke={OL} strokeWidth={2} />
        </g>
      )}
      {items.has('post') && (
        <g>
          <ellipse cx={243} cy={256} rx={18} ry={6} fill="#C49B76" stroke={OL} strokeWidth={2.5} />
          <rect x={236} y={198} width={15} height={58} fill="#E8CFB2" stroke={OL} strokeWidth={2.5} />
          <path d="M236 210 h15 M236 222 h15 M236 234 h15 M236 246 h15" stroke="#C49B76" strokeWidth={2} />
          <rect x={232} y={194} width={23} height={7} rx={3} fill={soft.deep} stroke={OL} strokeWidth={2.5} />
        </g>
      )}
      {items.has('rug') && (
        <g>
          <ellipse cx={172} cy={250} rx={64} ry={17} fill={rug.main} stroke={rug.deep} strokeWidth={3} />
          <ellipse cx={172} cy={250} rx={48} ry={11} fill="none" stroke="#FFF6EE" strokeWidth={2} strokeDasharray="5 4" />
        </g>
      )}
      {items.has('cushion') && (
        <g>
          <ellipse cx={80} cy={242} rx={42} ry={14} fill={soft.deep} stroke={OL} strokeWidth={3} />
          <ellipse cx={80} cy={237} rx={34} ry={9} fill={soft.main} />
        </g>
      )}
      {items.has('bed') && (
        <g>
          <path d="M34 232 Q36 260 80 260 Q124 260 126 232 Z" fill="#D9B48F" stroke={OL} strokeWidth={3} strokeLinejoin="round" />
          <path d="M40 240 q40 10 80 0 M44 250 q36 8 72 0" stroke="#B88E66" strokeWidth={2} fill="none" />
          <ellipse cx={80} cy={232} rx={46} ry={10} fill={soft.main} stroke={OL} strokeWidth={3} />
        </g>
      )}
      {items.has('box') && (
        <path d="M194 236 L202 226 H242 L250 236 Z" fill="#B88E66" stroke={OL} strokeWidth={2.5} strokeLinejoin="round" />
      )}
      {items.has('feather') && (
        <g>
          <path d="M120 268 L132 206" stroke="#C49B76" strokeWidth={3} strokeLinecap="round" />
          <path d="M132 206 q-12 -14 2 -26 q10 14 -2 26 z" fill="#D6C8EA" stroke={OL} strokeWidth={2} />
        </g>
      )}
      {items.has('yarn') && (
        <g>
          <path d="M112 268 q-20 6 -30 -2 t-22 4" stroke="#B24C66" strokeWidth={2} fill="none" />
          <circle cx={120} cy={264} r={11} fill="#E7A9B8" stroke={OL} strokeWidth={2.5} />
          <path d="M112 258 q8 4 14 14 M110 266 q10 -6 20 -6 M116 254 q6 8 2 20" stroke="#B24C66" strokeWidth={1.6} fill="none" />
        </g>
      )}
      {items.has('mouse') && (
        <g>
          <path d="M178 274 q10 6 20 -2" stroke={OL} strokeWidth={1.8} fill="none" />
          <ellipse cx={170} cy={272} rx={10} ry={6} fill="#C9B8B2" stroke={OL} strokeWidth={2} />
          <circle cx={163} cy={266} r={3.5} fill="#F2CBD4" stroke={OL} strokeWidth={1.5} />
          <circle cx={161} cy={272} r={1.2} fill={OL} />
        </g>
      )}

      {cats.map((c, i) => spots[i] && (
        <RoomCat
          key={c.id ?? i} cat={c} spot={spots[i]!} act={act?.i === i ? act.kind : null}
          sleepy={tod === 'night' && act?.i !== i} onTap={() => onCat(i, spots[i]!)}
        />
      ))}

      {/* the box's front goes over whoever's in it */}
      {items.has('box') && (
        <g>
          <path d="M194 236 H250 V276 H194 Z" fill="#D9B48F" stroke={OL} strokeWidth={3} strokeLinejoin="round" />
          <path d="M194 236 l-10 12 M250 236 l10 12" stroke={OL} strokeWidth={3} strokeLinecap="round" />
          <path d="M210 254 h24" stroke="#B88E66" strokeWidth={3} strokeLinecap="round" />
          {inBox >= 0 && <path d="M214 262 l4 4 l4 -4" stroke="#B24C66" strokeWidth={2.5} fill="none" strokeLinecap="round" />}
        </g>
      )}
      {/* the light changes with the time of day; at night the lamp and the fairy lights glow through */}
      {tod !== 'day' && (
        <g pointerEvents="none" aria-hidden="true">
          <defs>
            <radialGradient id={glow}>
              <stop offset="0%" stopColor="#FFE7A8" stopOpacity={0.75} />
              <stop offset="100%" stopColor="#FFE7A8" stopOpacity={0} />
            </radialGradient>
          </defs>
          <rect width={360} height={280} fill={tod === 'night' ? '#2B2453' : '#E58F5A'} opacity={tod === 'night' ? 0.38 : 0.12} />
          {items.has('lamp') && <circle className="room-lamp-glow" cx={140} cy={124} r={tod === 'night' ? 78 : 54} fill={`url(#${glow})`} />}
          {items.has('lights') && tod === 'night' && <rect x={150} y={6} width={200} height={40} rx={20} fill={`url(#${glow})`} opacity={0.7} />}
        </g>
      )}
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

function Choice<T extends string>({ label, value, options, onChange, swatch }: {
  label: string;
  value: T;
  options: ReadonlyArray<{ id: T; name: string }>;
  onChange: (v: T) => void;
  swatch?: (id: T) => string;
}) {
  return (
    <div className="stack tight">
      <span className="lab">{label}</span>
      <div className="room-choice" role="group" aria-label={label}>
        {options.map((o) => (
          <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
            {swatch && <span className="room-dot" style={{ background: swatch(o.id) }} aria-hidden="true" />}
            {o.name}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CatteryScreen() {
  const { snap, go, game, duo, say: toast } = useKit();
  const { all } = useCats();
  const prefs = usePrefs();
  const p = useMemo(() => progressOf(snap.entries), [snap.entries]);
  const unlocked = unlockedItems(p);
  const shared: SharedRoom = game.room ?? {
    wall: prefs.room.wall, floor: prefs.room.floor, rug: prefs.room.rug, cushion: prefs.room.cushion,
    view: prefs.room.view, seats: prefs.room.seats, away: prefs.room.away,
  };
  const items = roomItems(p, shared.away);
  const wall = WALLS.find((w) => w.id === shared.wall && w.unlocked(p))?.id ?? 'cream';
  const spots = catSpots(items, all.length, all.map((c) => shared.seats[c.id]));
  const open = openSpots(items);
  const next = nextUnlock(p);
  const [tod] = useState(() => timeOfDay(new Date()));
  const [say, setSay] = useState(tod === 'night' ? "Shh, everyone's asleep. Tap one to wake them." : 'Tap a cat to say hi.');
  const [act, setAct] = useState<{ i: number; kind: Act } | null>(null);
  const [taps, setTaps] = useState(0);
  const [tab, setTab] = useState<'look' | 'things' | 'seats'>('look');
  // What's new on this phone, worked out once when the room opens.
  const [fresh] = useState(() => new Set(unlocked.filter((id) => !getPrefs().room.seen.includes(id))));

  // Visiting the room clears the tab's dot for anything newly unlocked.
  const key = unlocked.join(',');
  useEffect(() => {
    const seen = prefs.room.seen;
    if (key.split(',').some((id) => !seen.includes(id))) setPrefs({ room: { ...prefs.room, seen: key.split(',') } });
  }, [key, prefs.room]);
  useEffect(() => {
    if (act == null) return;
    // A woken cat stays up a little while at night before drifting back off.
    const t = window.setTimeout(() => setAct(null), tod === 'night' ? 4000 : 1100);
    return () => window.clearTimeout(t);
  }, [act, taps, tod]);

  // The look and the seats live in the kitchen, so both phones see the same room. A kitchen that
  // hasn't decorated yet starts from what this phone had chosen before rooms were shared.
  const room = (patch: Partial<SharedRoom>) => {
    duo.update((g) => setRoom(g, { ...(g.room ?? shared), ...patch })).catch((e: unknown) => toast(errText(e), 'guard'));
  };
  const toggle = (id: RoomItemId) => room({ away: shared.away.includes(id) ? shared.away.filter((x) => x !== id) : [...shared.away, id] });
  const seat = (catId: string, s: string) => {
    const seats = { ...shared.seats };
    if (s === 'auto') delete seats[catId];
    else {
      // One cat to a spot: whoever had it goes back to choosing for themselves.
      for (const [k, v] of Object.entries(seats)) if (v === s) delete seats[k];
      seats[catId] = s;
    }
    room({ seats });
  };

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
        <Room items={items} prefs={{ ...shared, wall }} cats={all} spots={spots} act={act} tod={tod} onCat={(i, s) => {
          setAct({ i, kind: ACTS[taps % ACTS.length]! });
          setTaps(taps + 1);
          setSay(tod === 'night' ? sleepyLine(all[i]!, taps) : lineFor(all[i]!, s, items, taps));
        }} />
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
        <div className="row" style={{ gap: 8 }}>
          <h2 className="grow">Decorate</h2>
        </div>
        <div className="seg" role="tablist" aria-label="Decorate">
          {([['look', 'The look'], ['things', 'Things'], ['seats', 'Who sits where']] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>
          ))}
        </div>

        {tab === 'look' && (
          <div className="stack" style={{ gap: 14 }}>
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
            <Choice<FloorId> label="Floor" value={shared.floor} options={FLOORS} onChange={(floor) => room({ floor })} />
            <Choice<SoftId> label="Rug" value={shared.rug} options={SOFT_IDS.map((id) => ({ id, name: SOFT[id].name }))} onChange={(rug) => room({ rug })} swatch={(id) => SOFT[id].main} />
            <Choice<SoftId> label="Cushions and the cat tower" value={shared.cushion} options={SOFT_IDS.map((id) => ({ id, name: SOFT[id].name }))} onChange={(cushion) => room({ cushion })} swatch={(id) => SOFT[id].deep} />
            <Choice<ViewId> label="Out the window" value={shared.view} options={VIEWS} onChange={(view) => room({ view })} />
          </div>
        )}

        {tab === 'things' && (
          <ul className="plain-list room-items">
            {ROOM_ITEMS.map((it) => {
              const ok = unlocked.includes(it.id);
              const out = ok && !shared.away.includes(it.id);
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
        )}

        {tab === 'seats' && (
          <div className="stack" style={{ gap: 10 }}>
            {all.map((c, i) => (
              <label key={c.id} className="row room-seat">
                <span className="grow"><b>{c.name}</b> <span className="small muted">is {SPOT_WHERE[spots[i]!]}</span></span>
                <select className="field" value={shared.seats[c.id] && open.includes(shared.seats[c.id] as Spot) ? shared.seats[c.id] : 'auto'} onChange={(e) => seat(c.id, e.target.value)}>
                  <option value="auto">Wherever they like</option>
                  {open.map((s) => <option key={s} value={s}>{SPOT_LABEL[s]}</option>)}
                </select>
              </label>
            ))}
            <p className="small muted">More spots open up as you add things: the tower, the shelf, the window seat, the box.</p>
          </div>
        )}

        <button type="button" className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={() => go('cats')}>Change their coats, collars and hats</button>
        <p className="small muted">Toys unlock as you cook: stamps, new cuisines and passport stickers. How the room looks is chosen on each phone.</p>
      </section>
    </>
  );
}
