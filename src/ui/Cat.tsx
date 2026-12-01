// The kitchen cats. Every cat shares one face drawing; coat, eye and collar presets colour it in.
// Screens ask for a job (head chef, dice roller, envelope guard) and get whichever cat holds it.
import { createContext, useContext, useId } from 'react';
import { usePrefs } from '../prefs';
import { seasonOutfit, type Outfit } from '../game/stickers';
import { catForRole, DEFAULT_CATS, type CoatId, type CollarId, type EyeId, type Role } from '../game/cats';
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
};

const OL = '#4A2C22';
const HEAD = 'M100 64 C142 64 170 90 170 128 C170 162 140 184 100 184 C60 184 30 162 30 128 C30 90 58 64 100 64 Z';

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
export function CatFace({ cat, size = 64, hat = false, sleepy = false, className, outfit }: {
  cat: HouseCat;
  size?: number;
  hat?: boolean;
  sleepy?: boolean;
  className?: string;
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
  return (
    <svg className={`cat${className ? ` ${className}` : ''}`} style={{ overflow: 'visible' }} viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={cat.name + (hat ? ' in a chef hat' : wear === 'santa' ? ' in a Santa hat' : '') + (wear === 'scarf' ? ' in a scarf' : '') + (sleepy ? ', napping' : '')}>
      <defs>
        <clipPath id={clip}>
          <path d={HEAD} />
        </clipPath>
      </defs>
      <path d="M44 112 Q37 62 44 30 Q47 21 55 27 Q79 46 95 72 Z" fill={c.earL ?? c.base} stroke={OL} strokeWidth={5} strokeLinejoin="round" />
      <path d="M156 112 Q163 62 156 30 Q153 21 145 27 Q121 46 105 72 Z" fill={c.earR ?? c.base} stroke={OL} strokeWidth={5} strokeLinejoin="round" />
      <path d="M55 98 Q50 66 54 42 Q70 56 84 76 Z" fill={dark ? '#C98C98' : '#F4AEBB'} />
      <path d="M145 98 Q150 66 146 42 Q130 56 116 76 Z" fill={dark ? '#C98C98' : '#F4AEBB'} />
      <path d={HEAD} fill={c.base} />
      <g clipPath={`url(#${clip})`}><Marks c={c} /></g>
      <path d={HEAD} fill="none" stroke={OL} strokeWidth={5} />
      {sleepy ? (
        <path d="M58 120 q14 12 28 0 M114 120 q14 12 28 0" stroke="#2A1E18" strokeWidth={5} strokeLinecap="round" fill="none" />
      ) : (
        <>
          <Eye x={72} outer={eye.outer} inner={eye.inner} />
          <Eye x={128} outer={eye.outer} inner={eye.inner} />
        </>
      )}
      <path d="M90 140 Q100 136 110 140 Q109 148 100 152 Q91 148 90 140 Z" fill={c.nose} stroke={c.noseLine} strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M100 152 v4 M100 156 q-6 7 -13 3 M100 156 q6 7 13 3" stroke={dark && c.pattern === 'solid' ? '#9A8A86' : OL} strokeWidth={3} strokeLinecap="round" fill="none" />
      <path d="M62 152 h-36 M62 160 l-34 8 M138 152 h36 M138 160 l34 8" stroke={dark ? '#D8CCC8' : '#8A6A60'} strokeWidth={2.5} strokeLinecap="round" opacity={0.75} fill="none" />
      {wear === 'scarf' && (
        <g className="outfit-scarf">
          <path d="M50 166 Q100 200 150 166" stroke="#4A2C22" strokeWidth={22} strokeLinecap="round" fill="none" />
          <path d="M50 166 Q100 200 150 166" stroke="#E7A9B8" strokeWidth={17} strokeLinecap="round" fill="none" />
          <path d="M62 176 l4 -9 M78 184 l3 -10 M96 188 l1 -10 M114 186 l-1 -10 M131 180 l-3 -10" stroke="#B24C66" strokeWidth={3.5} strokeLinecap="round" />
          <path d="M126 180 l14 30 l14 -6 l-10 -28 z" fill="#E7A9B8" stroke="#4A2C22" strokeWidth={4} strokeLinejoin="round" />
          <path d="M138 206 l2 6 M145 203 l2 6 M151 200 l2 6" stroke="#B24C66" strokeWidth={3} strokeLinecap="round" />
        </g>
      )}
      {collar && wear !== 'scarf' && (
        <>
          <path d="M60 172 Q100 194 140 172" stroke={collar} strokeWidth={10} strokeLinecap="round" fill="none" />
          <circle cx={78} cy={181} r={2} fill="#FFFFFF" />
          <circle cx={122} cy={181} r={2} fill="#FFFFFF" />
          <circle cx={100} cy={190} r={7} fill="#E2B84C" stroke={OL} strokeWidth={2} />
          <path d="M96 192 h8" stroke={OL} strokeWidth={1.5} />
        </>
      )}
      {wear === 'santa' && !hat && (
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
export function PeekCat({ role, size = 64, hat = false, className }: { role: Role; size?: number; hat?: boolean; className?: string }) {
  const cats = useContext(CatsContext);
  const cat = catForRole(cats, role);
  const base = coatBase(cat);
  return (
    <span className={`peek${className ? ` ${className}` : ''}`} style={{ width: size, height: Math.round(size * 1.08) }}>
      <CatFace cat={cat} size={size} hat={hat} />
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
