// The three house cats, drawn from photos: Cleo the calico, Nellie and Maple the tabbies.
import { useId } from 'react';

export type CatKind = 'cleo' | 'nellie' | 'maple';

interface Coat {
  name: string;
  base: string;
  earL: string;
  earR: string;
  eyeO: string;
  eyeI: string;
  nose: string;
  noseLine: string;
  stripe?: string;
  surround?: string;
  muzzle?: string;
  chin?: string;
}

const COATS: Record<CatKind, Coat> = {
  cleo: { name: 'Cleo', base: '#FFFBF7', earL: '#EDA66C', earR: '#A3988F', eyeO: '#C3BD55', eyeI: '#E2DA8C', nose: '#F38FA0', noseLine: '#C9707F' },
  nellie: {
    name: 'Nellie', base: '#857565', earL: '#857565', earR: '#857565', stripe: '#2E241E', surround: '#D9B994',
    muzzle: '#D3C0A8', chin: '#E9DFD2', eyeO: '#94B46A', eyeI: '#D4CD80', nose: '#A86F66', noseLine: '#2E241E',
  },
  maple: {
    name: 'Maple', base: '#9C8670', earL: '#9C8670', earR: '#9C8670', stripe: '#3A2C23', surround: '#E6C7A2',
    muzzle: '#F1E7DA', chin: '#F7F0E7', eyeO: '#A3C07A', eyeI: '#DCD38A', nose: '#E39C98', noseLine: '#8A5A55',
  },
};

const OL = '#4A2C22';
const HEAD = 'M100 64 C142 64 170 90 170 128 C170 162 140 184 100 184 C60 184 30 162 30 128 C30 90 58 64 100 64 Z';

function Eye({ x, c }: { x: number; c: Coat }) {
  return (
    <>
      <circle cx={x} cy={120} r={16} fill={c.eyeO} stroke="#2A1E18" strokeWidth={3.5} />
      <circle cx={x} cy={121} r={9} fill={c.eyeI} />
      <ellipse cx={x} cy={121} rx={4.5} ry={10} fill="#1F1612" />
      <circle cx={x + 5} cy={114} r={3.8} fill="#FFFFFF" />
    </>
  );
}

function CalicoMarks() {
  return (
    <>
      <path d="M97 56 C92 78 90 96 84 108 C78 120 68 128 60 142 C48 152 32 150 20 140 L20 56 Z" fill="#EDA66C" />
      <ellipse cx={72} cy={119} rx={21} ry={16} fill="#F4C39A" opacity={0.9} />
      <path d="M105 56 C110 76 116 92 128 100 C140 106 158 104 180 98 L180 56 Z" fill="#A3988F" />
      <path d="M118 66 q5 10 2 22 M133 64 q5 12 1 24 M148 68 q3 10 -1 20 M160 76 q1 8 -2 14" stroke="#675E57" strokeWidth={5} strokeLinecap="round" fill="none" />
      <ellipse cx={132} cy={134} rx={15} ry={8} fill="#F4C39A" opacity={0.75} />
      <circle cx={80} cy={153} r={2.6} fill="#E39A62" />
      <circle cx={86} cy={159} r={2.2} fill="#E39A62" />
      <circle cx={75} cy={160} r={2} fill="#E39A62" />
    </>
  );
}

function TabbyMarks({ c }: { c: Coat }) {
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

export function Cat({ kind, size = 64, hat = false, className }: { kind: CatKind; size?: number; hat?: boolean; className?: string }) {
  const c = COATS[kind];
  const clip = `cat-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg className={`cat${className ? ` ${className}` : ''}`} viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={c.name + (hat ? ' in a chef hat' : '')}>
      <defs>
        <clipPath id={clip}>
          <path d={HEAD} />
        </clipPath>
      </defs>
      <path d="M44 112 Q37 62 44 30 Q47 21 55 27 Q79 46 95 72 Z" fill={c.earL} stroke={OL} strokeWidth={5} strokeLinejoin="round" />
      <path d="M156 112 Q163 62 156 30 Q153 21 145 27 Q121 46 105 72 Z" fill={c.earR} stroke={OL} strokeWidth={5} strokeLinejoin="round" />
      <path d="M55 98 Q50 66 54 42 Q70 56 84 76 Z" fill="#F4AEBB" />
      <path d="M145 98 Q150 66 146 42 Q130 56 116 76 Z" fill="#F4AEBB" />
      <path d={HEAD} fill={c.base} />
      <g clipPath={`url(#${clip})`}>{kind === 'cleo' ? <CalicoMarks /> : <TabbyMarks c={c} />}</g>
      <path d={HEAD} fill="none" stroke={OL} strokeWidth={5} />
      <Eye x={72} c={c} />
      <Eye x={128} c={c} />
      <path d="M90 140 Q100 136 110 140 Q109 148 100 152 Q91 148 90 140 Z" fill={c.nose} stroke={c.noseLine} strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M100 152 v4 M100 156 q-6 7 -13 3 M100 156 q6 7 13 3" stroke={OL} strokeWidth={3} strokeLinecap="round" fill="none" />
      <path d="M62 152 h-36 M62 160 l-34 8 M138 152 h36 M138 160 l34 8" stroke="#8A6A60" strokeWidth={2.5} strokeLinecap="round" opacity={0.75} fill="none" />
      {kind === 'cleo' && (
        <>
          <path d="M60 172 Q100 194 140 172" stroke="#F4AEBB" strokeWidth={10} strokeLinecap="round" fill="none" />
          <circle cx={78} cy={181} r={2} fill="#FFFFFF" />
          <circle cx={122} cy={181} r={2} fill="#FFFFFF" />
          <circle cx={91} cy={185} r={1.8} fill="#E07A8F" />
          <circle cx={109} cy={185} r={1.8} fill="#E07A8F" />
          <circle cx={100} cy={190} r={7} fill="#E2B84C" stroke={OL} strokeWidth={2} />
          <path d="M96 192 h8" stroke={OL} strokeWidth={1.5} />
        </>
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

export function CatRow({ size = 44 }: { size?: number }) {
  return (
    <div className="cats">
      <Cat kind="nellie" size={size} />
      <Cat kind="cleo" size={size} />
      <Cat kind="maple" size={size} />
    </div>
  );
}
