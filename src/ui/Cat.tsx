// The kitchen cats. Every cat shares one face drawing; coat, eye and collar presets colour it in.
// Screens ask for a job (head chef, dice roller, envelope guard) and get whichever cat holds it.
import { createContext, useContext, useId, type CSSProperties } from 'react';
import { usePrefs } from '../prefs';
import { seasonOutfit, type Outfit } from '../game/stickers';
import { catForRole, DEFAULT_CATS, type CharmId, type CoatId, type CollarId, type EyeId, type HatId, type Role } from '../game/cats';
import type { HouseCat } from '../game/types';

type Pattern = 'patches' | 'tabby' | 'solid' | 'tuxedo' | 'points';

interface Coat {
  label: string;
  pattern: Pattern;
  base: string;
  earL?: string;
  earR?: string;
  nose: string;
  noseLine: string;
  // tabby / solid
  stripe?: string;
  surround?: string;
  muzzle?: string;
  chin?: string;
  // patches (calico, tortoiseshell)
  patchA?: string;
  blush?: string;
  patchB?: string;
  patchStripe?: string;
  freckle?: string;
  // points (siamese)
  point?: string;
}

export const COATS: Record<CoatId, Coat> = {
  calico: {
    label: 'Calico', pattern: 'patches', base: '#FFFBF7', earL: '#EDA66C', earR: '#A3988F', nose: '#F38FA0', noseLine: '#C9707F',
    patchA: '#EDA66C', blush: '#F4C39A', patchB: '#A3988F', patchStripe: '#675E57', freckle: '#E39A62',
  },
  tortie: {
    label: 'Tortoiseshell', pattern: 'patches', base: '#5A3E30', earL: '#D08848', earR: '#2E211B', nose: '#8A5A50', noseLine: '#2E211B',
    patchA: '#D08848', blush: '#E0A060', patchB: '#2E211B', freckle: '#C9773E',
  },
  'brown-tabby': {
    label: 'Brown tabby', pattern: 'tabby', base: '#857565', stripe: '#2E241E', surround: '#D9B994', muzzle: '#D3C0A8', chin: '#E9DFD2',
    nose: '#A86F66', noseLine: '#2E241E',
  },
  'light-tabby': {
    label: 'Light tabby', pattern: 'tabby', base: '#9C8670', stripe: '#3A2C23', surround: '#E6C7A2', muzzle: '#F1E7DA', chin: '#F7F0E7',
    nose: '#E39C98', noseLine: '#8A5A55',
  },
  'orange-tabby': {
    label: 'Orange tabby', pattern: 'tabby', base: '#E39A55', stripe: '#B5612A', surround: '#F6C99A', muzzle: '#FBE3C8', chin: '#FFF3E4',
    nose: '#E8858A', noseLine: '#B5612A',
  },
  'gray-tabby': {
    label: 'Silver tabby', pattern: 'tabby', base: '#9A9EA6', stripe: '#4D525B', surround: '#D3D6DB', muzzle: '#E6E8EB', chin: '#F4F5F7',
    nose: '#D99AA2', noseLine: '#6B6F78',
  },
  black: { label: 'Black', pattern: 'solid', base: '#2B2523', muzzle: '#3A3230', chin: '#3A3230', nose: '#4A3A38', noseLine: '#14100F' },
  gray: { label: 'Gray', pattern: 'solid', base: '#7E8794', muzzle: '#8E97A3', chin: '#A4ACB6', nose: '#B98A95', noseLine: '#4D525B' },
  white: { label: 'White', pattern: 'solid', base: '#FFFBF7', nose: '#F38FA0', noseLine: '#C9707F' },
  cream: { label: 'Cream', pattern: 'solid', base: '#F1D9B5', muzzle: '#F8E9D2', chin: '#FFF6EA', nose: '#E8A3A0', noseLine: '#B98262' },
  tuxedo: { label: 'Tuxedo', pattern: 'tuxedo', base: '#2B2523', muzzle: '#FFFBF7', chin: '#FFFBF7', nose: '#F2A0A8', noseLine: '#C9707F' },
  siamese: { label: 'Siamese', pattern: 'points', base: '#F3E6D3', earL: '#5A4334', earR: '#5A4334', point: '#6B5040', nose: '#4A3328', noseLine: '#2E211B' },
};

export const EYES: Record<EyeId, { label: string; outer: string; inner: string }> = {
  gold: { label: 'Gold', outer: '#C3BD55', inner: '#E2DA8C' },
  green: { label: 'Green', outer: '#94B46A', inner: '#D4CD80' },
  sage: { label: 'Sage', outer: '#A3C07A', inner: '#DCD38A' },
  amber: { label: 'Amber', outer: '#D9962E', inner: '#F2C46B' },
  copper: { label: 'Copper', outer: '#C26A2E', inner: '#E5994F' },
  blue: { label: 'Blue', outer: '#6FA8DC', inner: '#B9DBF5' },
};

export const COLLARS: Record<CollarId, { label: string; color: string | null }> = {
  none: { label: 'No collar', color: null },
  pink: { label: 'Pink', color: '#F4AEBB' },
  berry: { label: 'Berry', color: '#B24C66' },
  sky: { label: 'Sky', color: '#8CC4E8' },
  lavender: { label: 'Lavender', color: '#B9A2F0' },
  peach: { label: 'Peach', color: '#F6B48E' },
  plum: { label: 'Plum', color: '#8E3B7A' },
  caramel: { label: 'Caramel', color: '#B0754A' },
  cream: { label: 'Cream', color: '#F6E7CF' },
};

export const CHARMS: Record<CharmId, string> = {
  tag: 'Name tag', bell: 'Bell', bow: 'Bow', heart: 'Heart', flower: 'Flower', pearls: 'Pearls', bandana: 'Bandana',
};

export const HATS: Record<HatId, string> = {
  none: 'No hat', beret: 'Beret', bow: 'Big bow', flowers: 'Flower crown', beanie: 'Beanie',
  party: 'Party hat', crown: 'Crown', sunhat: 'Sun hat', witch: 'Witch hat',
};

const OL = '#4A2C22';
const GOLD = '#E2B84C';

/** A point along the collar's curve, 0 at the left end and 1 at the right. */
const onCollar = (t: number): [number, number] => [
  (1 - t) ** 2 * 60 + 2 * (1 - t) * t * 100 + t * t * 140,
  (1 - t) ** 2 * 172 + 2 * (1 - t) * t * 194 + t * t * 172,
];

function Collar({ color, charm }: { color: string; charm: CharmId }) {
  const band = <path d="M60 172 Q100 194 140 172" stroke={color} strokeWidth={10} strokeLinecap="round" fill="none" />;
  const studs = (
    <>
      <circle cx={78} cy={181} r={2} fill="#FFFFFF" />
      <circle cx={122} cy={181} r={2} fill="#FFFFFF" />
    </>
  );
  if (charm === 'bandana') {
    return (
      <g>
        <path d="M56 168 Q100 194 144 168 L106 216 Q100 222 94 216 Z" fill={color} stroke={OL} strokeWidth={3.5} strokeLinejoin="round" />
        {[[82, 186], [100, 196], [118, 186], [100, 208], [90, 200], [110, 200]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={2.4} fill="#FFFBF7" opacity={0.85} />)}
      </g>
    );
  }
  if (charm === 'pearls') {
    return (
      <g>
        {Array.from({ length: 11 }, (_, k) => {
          const [x, y] = onCollar(k / 10);
          return <circle key={k} cx={x} cy={y} r={4.6} fill="#FFF8F0" stroke="#B8A49C" strokeWidth={1.4} />;
        })}
        <path d="M100 196 l-6 8 l6 8 l6 -8 z" fill={color} stroke={OL} strokeWidth={2} strokeLinejoin="round" />
      </g>
    );
  }
  return (
    <g>
      {band}
      {charm !== 'bow' && studs}
      {charm === 'tag' && (
        <>
          <circle cx={100} cy={190} r={7} fill={GOLD} stroke={OL} strokeWidth={2} />
          <path d="M96 192 h8" stroke={OL} strokeWidth={1.5} />
        </>
      )}
      {charm === 'bell' && (
        <>
          <path d="M92 196 q0 -12 8 -12 q8 0 8 12 z" fill={GOLD} stroke={OL} strokeWidth={2} strokeLinejoin="round" />
          <path d="M90 196 h20" stroke={OL} strokeWidth={2.5} strokeLinecap="round" />
          <circle cx={100} cy={199} r={2} fill={OL} />
          <circle cx={97} cy={189} r={1.8} fill="#FFF3C4" />
        </>
      )}
      {charm === 'bow' && (
        <>
          <path d="M100 188 L82 178 Q76 189 82 200 Z M100 188 L118 178 Q124 189 118 200 Z" fill={color} stroke={OL} strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M86 184 l6 4 M114 184 l-6 4" stroke={OL} strokeWidth={1.2} opacity={0.5} />
          <circle cx={100} cy={189} r={5} fill={color} stroke={OL} strokeWidth={2.5} />
        </>
      )}
      {charm === 'heart' && (
        <path d="M100 204 l-8 -8 c-5 -6 3 -12 8 -6 c5 -6 13 0 8 6 z" fill="#F2A0B0" stroke={OL} strokeWidth={2} strokeLinejoin="round" />
      )}
      {charm === 'flower' && (
        <g transform="translate(126 182)">
          {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 6} cy={Math.sin((a * Math.PI) / 180) * 6} r={5} fill="#FFF3F6" stroke={OL} strokeWidth={1.5} />)}
          <circle r={3.6} fill="#F6D58A" stroke={OL} strokeWidth={1.2} />
        </g>
      )}
    </g>
  );
}

function Flower({ x, y, fill, r = 6 }: { x: number; y: number; fill: string; r?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={Math.cos(((a - 90) * Math.PI) / 180) * r} cy={Math.sin(((a - 90) * Math.PI) / 180) * r} r={r * 0.85} fill={fill} stroke={OL} strokeWidth={1.8} />)}
      <circle r={r * 0.55} fill="#F6D58A" stroke={OL} strokeWidth={1.5} />
    </g>
  );
}

/** A cat's own hat, drawn over the ears. */
function Hat({ id }: { id: HatId }) {
  switch (id) {
    case 'beret':
      return (
        <g>
          <path d="M50 70 Q44 40 100 34 Q158 32 152 64 Q100 80 50 70 Z" fill="#D86A86" stroke={OL} strokeWidth={5} strokeLinejoin="round" />
          <path d="M100 34 q2 -10 9 -12" stroke={OL} strokeWidth={5} strokeLinecap="round" fill="none" />
          <path d="M62 62 Q100 70 140 58" stroke="#B24C66" strokeWidth={3} fill="none" opacity={0.6} />
        </g>
      );
    case 'bow':
      return (
        <g transform="rotate(-14 138 60)">
          <path d="M138 60 L112 44 Q105 60 112 76 Z M138 60 L164 44 Q171 60 164 76 Z" fill="#F4AEBB" stroke={OL} strokeWidth={4} strokeLinejoin="round" />
          <path d="M118 52 l10 6 M158 52 l-10 6" stroke="#D88FA2" strokeWidth={2.5} strokeLinecap="round" />
          <circle cx={138} cy={60} r={7.5} fill="#E7A9B8" stroke={OL} strokeWidth={4} />
        </g>
      );
    case 'flowers':
      return (
        <g>
          <path d="M48 78 Q100 50 152 78" stroke="#C49B76" strokeWidth={4} fill="none" strokeLinecap="round" />
          <Flower x={54} y={74} fill="#F6C9A4" />
          <Flower x={76} y={64} fill="#F4AEBB" r={7} />
          <Flower x={100} y={60} fill="#D6C8EA" r={8} />
          <Flower x={124} y={64} fill="#F4AEBB" r={7} />
          <Flower x={146} y={74} fill="#F6C9A4" />
        </g>
      );
    case 'beanie':
      return (
        <g>
          <path d="M58 78 Q58 30 100 28 Q142 30 142 78 Z" fill="#E7A9B8" stroke={OL} strokeWidth={5} strokeLinejoin="round" />
          <path d="M80 36 v40 M100 30 v46 M120 36 v40" stroke="#D88FA2" strokeWidth={3} />
          <rect x={52} y={66} width={96} height={18} rx={9} fill="#F2CBD4" stroke={OL} strokeWidth={5} />
          <path d="M62 70 v10 M72 70 v10 M82 70 v10 M92 70 v10 M102 70 v10 M112 70 v10 M122 70 v10 M132 70 v10 M142 70 v10" stroke="#D88FA2" strokeWidth={2.5} />
          <circle cx={100} cy={24} r={12} fill="#FFFBF7" stroke={OL} strokeWidth={4.5} />
        </g>
      );
    case 'party':
      return (
        <g transform="rotate(14 108 44)">
          <path d="M88 72 L108 8 L128 72 Z" fill="#B9A2F0" stroke={OL} strokeWidth={4.5} strokeLinejoin="round" />
          <path d="M97 44 L120 46 M92 60 L124 62" stroke="#F4AEBB" strokeWidth={5} />
          <circle cx={108} cy={8} r={8} fill="#F6D58A" stroke={OL} strokeWidth={3.5} />
          <path d="M84 72 h48" stroke={OL} strokeWidth={4.5} strokeLinecap="round" />
        </g>
      );
    case 'crown':
      return (
        <g>
          <path d="M64 74 L62 38 L82 54 L100 30 L118 54 L138 38 L136 74 Z" fill="#E8C35A" stroke={OL} strokeWidth={4.5} strokeLinejoin="round" />
          <path d="M64 66 Q100 72 136 66" stroke="#C99A2E" strokeWidth={3} fill="none" />
          <circle cx={100} cy={58} r={5} fill="#F2A0B0" stroke={OL} strokeWidth={2} />
          <circle cx={80} cy={62} r={3.6} fill="#9CC0E2" stroke={OL} strokeWidth={1.8} />
          <circle cx={120} cy={62} r={3.6} fill="#9CC0E2" stroke={OL} strokeWidth={1.8} />
          <circle cx={100} cy={30} r={3.5} fill="#FFF3C4" stroke={OL} strokeWidth={1.8} />
        </g>
      );
    case 'sunhat':
      return (
        <g>
          <ellipse cx={100} cy={70} rx={76} ry={16} fill="#EBCF9E" stroke={OL} strokeWidth={5} />
          <path d="M64 68 Q64 30 100 30 Q136 30 136 68 Z" fill="#EBCF9E" stroke={OL} strokeWidth={5} strokeLinejoin="round" />
          <path d="M64 58 Q100 66 136 58 L136 67 Q100 75 64 67 Z" fill="#F4AEBB" stroke={OL} strokeWidth={3} strokeLinejoin="round" />
          <path d="M40 74 q60 10 120 0" stroke="#C9A877" strokeWidth={2} fill="none" />
          <Flower x={132} y={60} fill="#FFF3F6" r={6} />
        </g>
      );
    case 'witch':
      return (
        <g>
          <ellipse cx={100} cy={70} rx={68} ry={13} fill="#6C3F6A" stroke={OL} strokeWidth={5} />
          <path d="M70 68 Q90 46 94 14 Q98 2 112 8 Q104 12 106 22 L132 68 Z" fill="#6C3F6A" stroke={OL} strokeWidth={5} strokeLinejoin="round" />
          <path d="M74 56 Q100 62 128 56 L131 66 Q100 72 71 66 Z" fill="#E7A9B8" stroke={OL} strokeWidth={3} strokeLinejoin="round" />
          <path d="M98 61 l2 -5 l2 5 l5 1 l-4 3 l1 5 l-4 -3 l-4 3 l1 -5 l-4 -3 z" fill="#F6D58A" />
        </g>
      );
    default:
      return null;
  }
}

const HEAD = 'M100 64 C142 64 170 90 170 128 C170 162 140 184 100 184 C60 184 30 162 30 128 C30 90 58 64 100 64 Z';

/**
 * Each cat keeps its own rhythm, so two cats side by side never blink or twitch in step.
 * Worked out from the cat's id, so the same cat always moves the same way.
 */
function rhythm(cat: HouseCat): CSSProperties {
  let h = 7;
  for (const ch of cat.id || cat.name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return {
    '--blink': `${4.2 + (h % 23) / 10}s`,
    '--ear': `${6.5 + (h % 31) / 10}s`,
    '--tail': `${2.8 + (h % 13) / 10}s`,
    '--dl': `-${(h % 47) / 10}s`,
  } as CSSProperties;
}

function Eye({ x, outer, inner }: { x: number; outer: string; inner: string }) {
  return (
    <>
      <circle cx={x} cy={120} r={16} fill={outer} stroke="#2A1E18" strokeWidth={3.5} />
      <circle cx={x} cy={121} r={9} fill={inner} />
      <ellipse cx={x} cy={121} rx={4.5} ry={10} fill="#1F1612" />
      <circle cx={x + 5} cy={114} r={3.8} fill="#FFFFFF" />
    </>
  );
}

function Patches({ c }: { c: Coat }) {
  return (
    <>
      <path d="M97 56 C92 78 90 96 84 108 C78 120 68 128 60 142 C48 152 32 150 20 140 L20 56 Z" fill={c.patchA} />
      <ellipse cx={72} cy={119} rx={21} ry={16} fill={c.blush} opacity={0.9} />
      <path d="M105 56 C110 76 116 92 128 100 C140 106 158 104 180 98 L180 56 Z" fill={c.patchB} />
      {c.patchStripe && (
        <path d="M118 66 q5 10 2 22 M133 64 q5 12 1 24 M148 68 q3 10 -1 20 M160 76 q1 8 -2 14" stroke={c.patchStripe} strokeWidth={5} strokeLinecap="round" fill="none" />
      )}
      <ellipse cx={132} cy={134} rx={15} ry={8} fill={c.blush} opacity={0.75} />
      <circle cx={80} cy={153} r={2.6} fill={c.freckle} />
      <circle cx={86} cy={159} r={2.2} fill={c.freckle} />
      <circle cx={75} cy={160} r={2} fill={c.freckle} />
    </>
  );
}

function Tabby({ c }: { c: Coat }) {
  const s = c.stripe!;
  return (
    <>
      <ellipse cx={72} cy={120} rx={22} ry={18} fill={c.surround} />
      <ellipse cx={128} cy={120} rx={22} ry={18} fill={c.surround} />
      <path d="M74 94 L84 72 L92 88 L100 68 L108 88 L116 72 L126 94" stroke={s} strokeWidth={4.5} strokeLinejoin="round" strokeLinecap="round" fill="none" />
      <path d="M92 62 l2 14 M100 58 v18 M108 62 l-2 14" stroke={s} strokeWidth={4} strokeLinecap="round" fill="none" />
      <path d="M34 130 q14 4 24 -2 M38 146 q12 2 20 -4 M166 130 q-14 4 -24 -2 M162 146 q-12 2 -20 -4" stroke={s} strokeWidth={4.5} strokeLinecap="round" fill="none" />
      <path d="M56 119 q-9 3 -17 -1 M144 119 q9 3 17 -1" stroke={s} strokeWidth={3.5} strokeLinecap="round" fill="none" />
      <ellipse cx={100} cy={161} rx={34} ry={22} fill={c.muzzle} />
      <ellipse cx={100} cy={180} rx={20} ry={9} fill={c.chin} />
      <circle cx={80} cy={155} r={2.2} fill={s} />
      <circle cx={74} cy={161} r={2.2} fill={s} />
      <circle cx={82} cy={163} r={2} fill={s} />
      <circle cx={120} cy={155} r={2.2} fill={s} />
      <circle cx={126} cy={161} r={2.2} fill={s} />
      <circle cx={118} cy={163} r={2} fill={s} />
    </>
  );
}

function Solid({ c }: { c: Coat }) {
  if (!c.muzzle) return null;
  return (
    <>
      <ellipse cx={100} cy={161} rx={34} ry={22} fill={c.muzzle} />
      <ellipse cx={100} cy={180} rx={20} ry={9} fill={c.chin} />
    </>
  );
}

function Tuxedo({ c }: { c: Coat }) {
  return (
    <>
      <path d="M100 96 C93 112 88 128 84 142 L116 142 C112 128 107 112 100 96 Z" fill={c.muzzle} />
      <ellipse cx={100} cy={163} rx={40} ry={26} fill={c.muzzle} />
      <ellipse cx={100} cy={182} rx={26} ry={12} fill={c.chin} />
    </>
  );
}

function Points({ c }: { c: Coat }) {
  return (
    <>
      <ellipse cx={100} cy={152} rx={46} ry={38} fill={c.point} opacity={0.88} />
      <ellipse cx={72} cy={122} rx={20} ry={15} fill={c.point} opacity={0.35} />
      <ellipse cx={128} cy={122} rx={20} ry={15} fill={c.point} opacity={0.35} />
    </>
  );
}

const MARKS: Record<Pattern, (p: { c: Coat }) => React.ReactNode> = { patches: Patches, tabby: Tabby, solid: Solid, tuxedo: Tuxedo, points: Points };

/** Draws one cat. */
export function CatFace({ cat, size = 64, hat = false, sleepy = false, className, outfit, still = false }: {
  cat: HouseCat;
  size?: number;
  hat?: boolean;
  sleepy?: boolean;
  className?: string;
  /** No blinking or ear twitches (pickers and tiny icons). */
  still?: boolean;
  /** Leave it out for the season's outfit (if this phone has them on); null for none. */
  outfit?: Outfit;
}) {
  const prefs = usePrefs();
  const wear = outfit !== undefined ? outfit : prefs.outfits ? seasonOutfit(new Date()) : null;
  const c = COATS[cat.coat] ?? COATS['orange-tabby'];
  const eye = EYES[cat.eyes] ?? EYES.gold;
  const collar = COLLARS[cat.collar]?.color ?? null;
  const clip = `cat-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const Marks = MARKS[c.pattern];
  const dark = c.base === '#2B2523';
  const alive = !still && size >= 32;
  return (
    <svg className={`cat${alive ? (sleepy ? ' dozing' : ' alive') : ''}${className ? ` ${className}` : ''}`} style={{ overflow: 'visible', ...rhythm(cat) }} viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={cat.name + (hat ? ' in a chef hat' : cat.hat && cat.hat !== 'none' ? ` in a ${HATS[cat.hat].toLowerCase()}` : wear === 'santa' ? ' in a Santa hat' : '') + (wear === 'scarf' ? ' in a scarf' : '') + (sleepy ? ', napping' : '')}>
      <defs>
        <clipPath id={clip}>
          <path d={HEAD} />
        </clipPath>
      </defs>
      <g className="cat-ear l">
        <path d="M44 112 Q37 62 44 30 Q47 21 55 27 Q79 46 95 72 Z" fill={c.earL ?? c.base} stroke={OL} strokeWidth={5} strokeLinejoin="round" />
        <path d="M55 98 Q50 66 54 42 Q70 56 84 76 Z" fill={dark ? '#C98C98' : '#F4AEBB'} />
      </g>
      <g className="cat-ear r">
        <path d="M156 112 Q163 62 156 30 Q153 21 145 27 Q121 46 105 72 Z" fill={c.earR ?? c.base} stroke={OL} strokeWidth={5} strokeLinejoin="round" />
        <path d="M145 98 Q150 66 146 42 Q130 56 116 76 Z" fill={dark ? '#C98C98' : '#F4AEBB'} />
      </g>
      <path d={HEAD} fill={c.base} />
      <g clipPath={`url(#${clip})`}><Marks c={c} /></g>
      <path d={HEAD} fill="none" stroke={OL} strokeWidth={5} />
      {sleepy ? (
        <path d="M58 120 q14 12 28 0 M114 120 q14 12 28 0" stroke="#2A1E18" strokeWidth={5} strokeLinecap="round" fill="none" />
      ) : (
        <g className="cat-eyes">
          <Eye x={72} outer={eye.outer} inner={eye.inner} />
          <Eye x={128} outer={eye.outer} inner={eye.inner} />
        </g>
      )}
      <path d="M90 140 Q100 136 110 140 Q109 148 100 152 Q91 148 90 140 Z" fill={c.nose} stroke={c.noseLine} strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M100 152 v4 M100 156 q-6 7 -13 3 M100 156 q6 7 13 3" stroke={dark && c.pattern === 'solid' ? '#9A8A86' : OL} strokeWidth={3} strokeLinecap="round" fill="none" />
      <path d="M62 152 h-36 M62 160 l-34 8 M138 152 h36 M138 160 l34 8" stroke={dark ? '#D8CCC8' : '#8A6A60'} strokeWidth={2.5} strokeLinecap="round" opacity={0.75} fill="none" />
      {wear === 'scarf' && (
        <g className="outfit-scarf">
          <path d="M50 166 Q100 200 150 166" stroke="#4A2C22" strokeWidth={22} strokeLinecap="round" fill="none" />
          <path d="M50 166 Q100 200 150 166" stroke={collar ?? '#E7A9B8'} strokeWidth={17} strokeLinecap="round" fill="none" />
          <path d="M62 176 l4 -9 M78 184 l3 -10 M96 188 l1 -10 M114 186 l-1 -10 M131 180 l-3 -10" stroke={collar ? 'rgba(74, 44, 34, 0.35)' : '#B24C66'} strokeWidth={3.5} strokeLinecap="round" />
          <path d="M126 180 l14 30 l14 -6 l-10 -28 z" fill={collar ?? '#E7A9B8'} stroke="#4A2C22" strokeWidth={4} strokeLinejoin="round" />
          <path d="M138 206 l2 6 M145 203 l2 6 M151 200 l2 6" stroke={collar ? 'rgba(74, 44, 34, 0.35)' : '#B24C66'} strokeWidth={3} strokeLinecap="round" />
        </g>
      )}
      {collar && wear !== 'scarf' && <Collar color={collar} charm={cat.charm ?? 'tag'} />}
      {!hat && cat.hat && cat.hat !== 'none' && <Hat id={cat.hat} />}
      {wear === 'santa' && !hat && (!cat.hat || cat.hat === 'none') && (
        <g className="outfit-santa">
          <path d="M58 62 Q66 18 112 10 Q150 6 170 34 Q150 26 136 30 Q146 44 142 62 Z" fill="#C8475E" stroke={OL} strokeWidth={5} strokeLinejoin="round" />
          <rect x={48} y={54} width={104} height={20} rx={10} fill="#FFFBF7" stroke={OL} strokeWidth={5} />
          <circle cx={170} cy={36} r={12} fill="#FFFBF7" stroke={OL} strokeWidth={5} />
        </g>
      )}
      {hat && (
        <>
          <circle cx={74} cy={36} r={20} fill="#FFFFFF" stroke={OL} strokeWidth={5} />
          <circle cx={126} cy={36} r={20} fill="#FFFFFF" stroke={OL} strokeWidth={5} />
          <circle cx={100} cy={26} r={24} fill="#FFFFFF" stroke={OL} strokeWidth={5} />
          <rect x={68} y={44} width={64} height={28} rx={6} fill="#FFFFFF" stroke={OL} strokeWidth={5} />
        </>
      )}
    </svg>
  );
}

/** The kitchen's cats, provided once at the top of the app. */
export const CatsContext = createContext<HouseCat[]>(DEFAULT_CATS);

export function useCats() {
  const cats = useContext(CatsContext);
  return {
    all: cats,
    chef: catForRole(cats, 'chef'),
    dice: catForRole(cats, 'dice'),
    guard: catForRole(cats, 'guard'),
  };
}

/** Draws whichever cat holds a job in this kitchen. */
export function Cat({ role, size = 64, hat = false, className }: { role: Role; size?: number; hat?: boolean; className?: string }) {
  const cats = useContext(CatsContext);
  return <CatFace cat={catForRole(cats, role)} size={size} hat={hat} className={className} />;
}

/** All of the kitchen's cats side by side, the head chef in the middle. */
export function CatRow({ size = 44, hat = false }: { size?: number; hat?: boolean }) {
  const cats = useContext(CatsContext);
  const order = cats.length === 3 ? [cats[1]!, cats[0]!, cats[2]!] : cats.length === 2 ? [cats[1]!, cats[0]!] : cats;
  return (
    <div className="cats">
      {order.map((c) => <CatFace key={c.id} cat={c} size={size} hat={hat && c === cats[0]} />)}
    </div>
  );
}

const coatBase = (cat: HouseCat) => (COATS[cat.coat] ?? COATS['orange-tabby']).base;

/** A cat hanging over the top edge of a card, paws first. */
export function PeekCat({ role, size = 64, hat = false, sleepy = false, className, lean }: {
  role: Role;
  size?: number;
  hat?: boolean;
  sleepy?: boolean;
  className?: string;
  /** Degrees to lean the head. The paws stay put. */
  lean?: number;
}) {
  const cats = useContext(CatsContext);
  const cat = catForRole(cats, role);
  const base = coatBase(cat);
  return (
    <span className={`peek${className ? ` ${className}` : ''}`} style={{ width: size, height: Math.round(size * 1.08) }}>
      <span className={`peek-head${sleepy ? ' low' : ''}`} style={lean ? { transform: `rotate(${lean}deg)` } : undefined}><CatFace cat={cat} size={size} hat={hat} sleepy={sleepy} /></span>
      <span className="pw l" style={{ background: base }} />
      <span className="pw r" style={{ background: base }} />
    </span>
  );
}

/** A cat curled up asleep. */
export function NapCat({ role, size = 44 }: { role: Role; size?: number }) {
  const cats = useContext(CatsContext);
  const cat = catForRole(cats, role);
  return (
    <span className="nap" style={{ width: Math.round(size * 2.1), height: Math.round(size * 1.2) }}>
      <span className="nap-body" style={{ background: coatBase(cat) }} />
      <CatFace cat={cat} size={size} sleepy />
      <span className="zz" aria-hidden="true">z z</span>
    </span>
  );
}

/** The colour a cat's body, paws and tail take from its coat. */
function bodyColours(c: Coat) {
  const chest = c.pattern === 'tuxedo' ? '#FFFBF7' : c.chin ?? (c.pattern === 'points' ? '#FBF3E8' : null);
  const paw = c.pattern === 'tuxedo' ? '#FFFBF7' : c.pattern === 'points' ? c.point! : c.base;
  const tail = c.pattern === 'points' ? c.point! : c.pattern === 'patches' ? c.patchB ?? c.base : c.base;
  return { chest, paw, tail };
}

function Paw({ x, y, fill }: { x: number; y: number; fill: string }) {
  return (
    <g>
      <ellipse cx={x} cy={y} rx={15} ry={10} fill={fill} stroke={OL} strokeWidth={4} />
      <path d={`M${x - 5} ${y + 1} v6 M${x + 5} ${y + 1} v6`} stroke={OL} strokeWidth={2.2} strokeLinecap="round" opacity={0.7} />
    </g>
  );
}

/**
 * A whole cat: the face on a body. Sitting up with paws together and the tail curled round, or
 * loafed up asleep. Drawn in a 240 x 300 box, bottom of the paws at the bottom edge.
 */
export function CatFigure({ cat, pose = 'sit', hat = false, sleepy = false }: { cat: HouseCat; pose?: 'sit' | 'loaf'; hat?: boolean; sleepy?: boolean }) {
  const c = COATS[cat.coat] ?? COATS['orange-tabby'];
  const { chest, paw, tail } = bodyColours(c);
  const clip = `body-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const stripes = c.pattern === 'tabby' ? c.stripe : null;

  if (pose === 'loaf') {
    return (
      <g className="cat-fig" style={rhythm(cat)}>
        <defs><clipPath id={clip}><ellipse cx={120} cy={246} rx={96} ry={46} /></clipPath></defs>
        <g className="cat-body slow">
        <ellipse cx={120} cy={246} rx={96} ry={46} fill={c.base} stroke={OL} strokeWidth={5} />
        <g clipPath={`url(#${clip})`}>
          {c.pattern === 'patches' && (
            <>
              <ellipse cx={186} cy={226} rx={34} ry={26} fill={c.patchA} />
              <ellipse cx={60} cy={270} rx={30} ry={22} fill={c.patchB} />
            </>
          )}
          {stripes && <path d="M170 210 q8 18 2 36 M190 216 q8 16 4 32 M150 206 q6 18 2 34" stroke={stripes} strokeWidth={6} strokeLinecap="round" fill="none" opacity={0.8} />}
        </g>
        </g>
        <g className="cat-tail loaf">
          <path d="M206 262 Q214 298 150 296 Q80 294 44 280" stroke={OL} strokeWidth={24} strokeLinecap="round" fill="none" />
          <path d="M206 262 Q214 298 150 296 Q80 294 44 280" stroke={tail} strokeWidth={15} strokeLinecap="round" fill="none" />
          {stripes && <path d="M206 262 Q214 298 150 296 Q80 294 44 280" stroke={stripes} strokeWidth={15} strokeDasharray="7 14" fill="none" opacity={0.75} />}
        </g>
        <g transform="translate(10 66)"><g className="cat-head asleep"><CatFace cat={cat} size={200} sleepy hat={hat} /></g></g>
      </g>
    );
  }

  return (
    <g className="cat-fig" style={rhythm(cat)}>
      <defs><clipPath id={clip}><path d="M78 294 C52 294 52 236 70 202 C86 172 154 172 170 202 C188 236 188 294 162 294 Z" /></clipPath></defs>
      <g className={`cat-tail${sleepy ? ' asleep' : ''}`}>
        <path d="M160 288 C214 296 228 236 204 200" stroke={OL} strokeWidth={24} strokeLinecap="round" fill="none" />
        <path d="M160 288 C214 296 228 236 204 200" stroke={tail} strokeWidth={15} strokeLinecap="round" fill="none" />
        {stripes && <path d="M160 288 C214 296 228 236 204 200" stroke={stripes} strokeWidth={15} strokeDasharray="7 13" fill="none" opacity={0.75} />}
      </g>
      <g className={`cat-body${sleepy ? ' slow' : ''}`}>
      <path d="M78 294 C52 294 52 236 70 202 C86 172 154 172 170 202 C188 236 188 294 162 294 Z" fill={c.base} stroke={OL} strokeWidth={5} />
      <g clipPath={`url(#${clip})`}>
        {c.pattern === 'patches' && (
          <>
            <ellipse cx={64} cy={226} rx={26} ry={34} fill={c.patchA} />
            <ellipse cx={176} cy={262} rx={24} ry={30} fill={c.patchB} />
          </>
        )}
        {stripes && <path d="M60 222 q16 6 24 -4 M58 246 q18 6 28 -4 M180 222 q-16 6 -24 -4 M182 246 q-18 6 -28 -4" stroke={stripes} strokeWidth={5} strokeLinecap="round" fill="none" opacity={0.85} />}
        {chest && <ellipse cx={120} cy={240} rx={30} ry={42} fill={chest} />}
      </g>
      <path d="M82 290 Q78 254 98 242 M158 290 Q162 254 142 242" stroke={OL} strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.45} />
      </g>
      <Paw x={104} y={288} fill={paw} />
      <Paw x={136} y={288} fill={paw} />
      <g transform="translate(20 4)"><g className={`cat-head${sleepy ? ' asleep' : ''}`}><CatFace cat={cat} size={200} hat={hat} sleepy={sleepy} /></g></g>
    </g>
  );
}

/** A whole cat on its own: sitting up, or curled in a loaf. */
export function FullCat({ cat, size = 96, pose = 'sit', hat = false, className }: { cat: HouseCat; size?: number; pose?: 'sit' | 'loaf'; hat?: boolean; className?: string }) {
  const box = pose === 'loaf' ? [0, 40, 240, 262] : [0, -10, 240, 312];
  return (
    <svg className={className} aria-hidden="true" viewBox={box.join(' ')} width={size} height={Math.round((size * box[3]!) / 240)} style={{ overflow: 'visible', display: 'block', flex: 'none' }}>
      <CatFigure cat={cat} pose={pose} hat={hat} sleepy={pose === 'loaf'} />
    </svg>
  );
}

/** A cat from the side, walking along. It faces right; `back` turns it round. */
export function WalkCat({ cat, size = 86, walking, back = false }: { cat: HouseCat; size?: number; walking: boolean; back?: boolean }) {
  const c = COATS[cat.coat] ?? COATS['orange-tabby'];
  const { chest, paw, tail } = bodyColours(c);
  const clip = `walk-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg className={`walk-cat${walking ? ' go' : ''}${back ? ' back' : ''}`} aria-hidden="true" viewBox="0 0 232 172" width={size} height={Math.round((size * 172) / 232)}>
      <defs><clipPath id={clip}><rect x={42} y={66} width={142} height={72} rx={36} /></clipPath></defs>
      <g className="walk-all">
        <g className="walk-tail" fill="none" strokeLinecap="round">
          <path d="M52 92 C18 86 8 52 24 24" stroke={OL} strokeWidth={21} />
          <path d="M52 92 C18 86 8 52 24 24" stroke={tail} strokeWidth={12} />
          {c.pattern === 'tabby' && <path d="M52 92 C18 86 8 52 24 24" stroke={c.stripe} strokeWidth={12} strokeDasharray="6 13" strokeLinecap="butt" opacity={0.75} />}
        </g>
        {([[58, 'a'], [86, 'b'], [132, 'a'], [156, 'b']] as const).map(([x, leg]) => (
          <g key={x} className={`walk-leg ${leg}`}>
            <rect x={x} y={112} width={20} height={54} rx={10} fill={c.base} stroke={OL} strokeWidth={4.5} />
            {paw !== c.base && <path d={`M${x + 2.5} 150 h15 v5 a7.5 9 0 0 1 -15 0 z`} fill={paw} />}
          </g>
        ))}
        <rect x={42} y={66} width={142} height={72} rx={36} fill={c.base} />
        <g clipPath={`url(#${clip})`}>
          {c.pattern === 'patches' && (
            <>
              <ellipse cx={82} cy={76} rx={26} ry={22} fill={c.patchA} />
              <ellipse cx={122} cy={118} rx={24} ry={20} fill={c.patchB} />
            </>
          )}
          {c.pattern === 'tabby' && <path d="M80 66 q8 14 2 30 M102 66 q8 14 2 30 M124 66 q7 12 2 28" stroke={c.stripe} strokeWidth={6} fill="none" strokeLinecap="round" opacity={0.85} />}
          {chest && <ellipse cx={172} cy={128} rx={30} ry={22} fill={chest} />}
        </g>
        <rect x={42} y={66} width={142} height={72} rx={36} fill="none" stroke={OL} strokeWidth={5} />
        <svg x={116} y={-2} width={112} height={112} viewBox="0 0 200 200" overflow="visible"><CatFace cat={cat} size={200} /></svg>
      </g>
    </svg>
  );
}
