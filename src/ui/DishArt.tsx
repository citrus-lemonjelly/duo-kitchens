// The little dish on each recipe's cover, drawn in the app from the recipe's name (see game/dishArt).
// Every dish has a face, like the kitchen cats. The name's seed picks small things (the bowl's
// colour, steam, a sparkle) so two curries don't look exactly alike, but the same name always
// draws the same picture.
import type { ReactNode } from 'react';
import { dishKind, seedOf, type DishKind } from '../game/dishArt';
import type { Course } from '../game/courses';

const INK = '#7A4A36';
const PLATE = '#FFFBF7';
const BOWLS = ['#F3B6C3', '#FFE0B5', '#C9D7F2', '#E3D2F4', '#F6C9A8'];

const line = { stroke: INK, strokeWidth: 1.4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** Two dot eyes, a small smile and pink cheeks, centred on (x, y). */
function Face({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle cx={-4.5} cy={0} r={1.5} fill="#3A2420" />
      <circle cx={4.5} cy={0} r={1.5} fill="#3A2420" />
      <path d="M-2 2.2 q2 2 4 0" fill="none" stroke="#3A2420" strokeWidth={1.1} strokeLinecap="round" />
      <ellipse cx={-7.5} cy={2.6} rx={2} ry={1.2} fill="#F49AB0" opacity={0.75} />
      <ellipse cx={7.5} cy={2.6} rx={2} ry={1.2} fill="#F49AB0" opacity={0.75} />
    </g>
  );
}

const Shadow = ({ w = 30 }: { w?: number }) => <ellipse cx={40} cy={57} rx={w} ry={4.5} fill="#4A2C22" opacity={0.12} />;
const Plate = () => <ellipse cx={40} cy={52} rx={31} ry={7} fill={PLATE} {...line} />;
const Steam = () => <path d="M33 14 q-3 -4 0 -8 M41 12 q-3 -4 0 -8 M49 14 q-3 -4 0 -8" fill="none" stroke="#C79A7C" strokeWidth={1.5} strokeLinecap="round" opacity={0.8} />;
const Sparkle = ({ x, y }: { x: number; y: number }) => <path d={`M${x} ${y - 4} l1.2 2.8 l2.8 1.2 l-2.8 1.2 l-1.2 2.8 l-1.2 -2.8 l-2.8 -1.2 l2.8 -1.2 z`} fill="#FFFFFF" opacity={0.9} />;
const Bowl = ({ fill }: { fill: string }) => <path d="M11 32 h58 q-2 22 -29 22 q-27 0 -29 -22 z" fill={fill} {...line} />;

type Draw = (v: number) => ReactNode;

const DRAW: Record<DishKind, Draw> = {
  noodles: (v) => (
    <>
      <Shadow />
      <path d="M50 4 l14 28 M57 3 l10 29" stroke="#A86A43" strokeWidth={2.2} strokeLinecap="round" />
      <path d="M16 32 q4 -10 8 0 q4 -10 8 0 q4 -10 8 0 q4 -10 8 0 q4 -10 8 0 q4 -8 8 0" fill="#F7D57A" stroke="#D9A73F" strokeWidth={1.2} />
      <circle cx={28} cy={28} r={5} fill="#FFFFFF" stroke={INK} strokeWidth={1} /><circle cx={28} cy={28} r={2.4} fill="#F2A93B" />
      <rect x={38} y={24} width={9} height={6} rx={2} fill="#F3A0A8" stroke={INK} strokeWidth={1} />
      <Bowl fill={BOWLS[v % BOWLS.length]!} />
      <Face x={40} y={42} />
      {v & 8 ? <Steam /> : null}
    </>
  ),
  pasta: (v) => (
    <>
      <Shadow />
      <Plate />
      <path d="M18 46 q2 -20 22 -22 q20 2 22 22 z" fill="#F4D27A" stroke="#D2A23C" strokeWidth={1.2} />
      <path d="M24 44 q6 -12 16 -12 q10 0 16 12 M28 44 q4 -8 12 -8 q8 0 12 8 M32 44 q4 -4 8 -4 q4 0 8 4" fill="none" stroke="#E2B24E" strokeWidth={1.2} />
      <path d="M26 30 q6 -8 14 -6 q10 -2 14 6 q-4 6 -14 5 q-10 1 -14 -5 z" fill="#D9584A" stroke="#A83A30" strokeWidth={1} />
      <circle cx={34} cy={27} r={3.5} fill="#9A5A3C" /><circle cx={46} cy={28} r={3.5} fill="#9A5A3C" />
      {v & 4 ? <path d="M38 22 l1 -1 M44 24 l1 -1 M32 24 l1 -1" stroke="#FFF6D8" strokeWidth={1.6} strokeLinecap="round" /> : null}
      <path d="M62 14 v24 M59 14 v6 M62 14 v6 M65 14 v6 M59 20 q3 3 6 0" fill="none" stroke="#B8A9B8" strokeWidth={1.6} strokeLinecap="round" />
      <Face x={40} y={40} />
    </>
  ),
  curry: (v) => (
    <>
      <Shadow />
      <ellipse cx={40} cy={32} rx={28} ry={8} fill="#E79A45" stroke={INK} strokeWidth={1.2} />
      <path d="M30 31 q6 -4 12 0 q-6 4 -12 0" fill="#FFF3DF" />
      <circle cx={48} cy={31} r={3} fill="#B0502F" /><circle cx={54} cy={33} r={2.4} fill="#B0502F" /><circle cx={25} cy={33} r={2.6} fill="#F3D7A0" />
      <Bowl fill={BOWLS[(v + 1) % BOWLS.length]!} />
      <Face x={40} y={43} />
      {v & 2 ? <Steam /> : <Sparkle x={62} y={20} />}
    </>
  ),
  soup: (v) => (
    <>
      <Shadow />
      <rect x={6} y={28} width={8} height={5} rx={2.5} fill="#A86A43" {...line} />
      <rect x={66} y={28} width={8} height={5} rx={2.5} fill="#A86A43" {...line} />
      <path d="M12 26 h56 v20 q0 9 -9 9 h-38 q-9 0 -9 -9 z" fill={v & 1 ? '#D98B6A' : '#C77B9A'} {...line} />
      <ellipse cx={40} cy={26} rx={28} ry={5} fill="#F1B062" stroke={INK} strokeWidth={1.2} />
      <circle cx={32} cy={26} r={2} fill="#F7E1B5" /><circle cx={46} cy={25} r={2.2} fill="#E06A4A" /><circle cx={52} cy={27} r={1.6} fill="#F7E1B5" />
      <Steam />
      <Face x={40} y={40} />
    </>
  ),
  tacos: (v) => (
    <>
      <Shadow />
      <Plate />
      <path d="M8 48 q4 -26 26 -26 q22 0 26 26 z" fill="#F2C66D" {...line} transform="translate(-4 -2)" />
      <path d="M12 40 q4 -10 10 -12 M18 34 q6 -6 12 -6 M24 30 q8 -2 14 0" stroke={v & 1 ? '#C8649A' : '#D9584A'} strokeWidth={3} fill="none" strokeLinecap="round" />
      <path d="M26 50 q4 -26 26 -26 q22 0 26 26 z" fill="#F7D488" {...line} transform="translate(-6 0)" />
      <path d="M26 40 q6 -10 14 -12 q8 -2 14 2" stroke="#D9584A" strokeWidth={3.4} fill="none" strokeLinecap="round" strokeDasharray="4 3" />
      <path d="M28 36 q8 -6 18 -6" stroke="#FFF6E8" strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <Face x={46} y={42} s={0.9} />
    </>
  ),
  pizza: (v) => (
    <>
      <Shadow />
      <path d="M14 16 q26 -10 52 0 l-26 40 z" fill="#F6D27A" {...line} />
      <path d="M14 16 q26 -10 52 0 l-2 4 q-24 -8 -48 0 z" fill="#D9925A" {...line} />
      <circle cx={30} cy={24} r={4} fill="#D9584A" /><circle cx={48} cy={25} r={4} fill="#D9584A" />
      {v & 2 ? <circle cx={40} cy={40} r={3} fill="#D9584A" /> : <circle cx={44} cy={38} r={2.2} fill="#7E4A86" />}
      <path d="M46 44 q1 6 -1 9" stroke="#F6D27A" strokeWidth={3} strokeLinecap="round" />
      <Face x={39} y={31} s={0.9} />
    </>
  ),
  burger: (v) => (
    <>
      <Shadow w={26} />
      <path d="M16 46 h48 q0 8 -8 8 h-32 q-8 0 -8 -8 z" fill="#E3A35C" {...line} />
      <rect x={14} y={38} width={52} height={8} rx={4} fill="#7A4630" {...line} />
      <path d="M16 38 l6 5 l6 -5 l6 5 l6 -5 l6 5 l6 -5 l6 5 l6 -5 z" fill="#F7C548" stroke="#D9A33A" strokeWidth={1} />
      {v & 1 ? <rect x={16} y={34} width={48} height={4} rx={2} fill="#E0584A" /> : <rect x={16} y={34} width={48} height={4} rx={2} fill="#C8649A" />}
      <path d="M14 34 q0 -22 26 -22 q26 0 26 22 z" fill="#EDB06A" {...line} />
      <path d="M28 20 l2 -1 M38 17 l2 -1 M48 20 l2 -1 M33 25 l2 -1 M45 25 l2 -1" stroke="#FFF6DE" strokeWidth={1.6} strokeLinecap="round" />
      <Face x={40} y={28} s={0.9} />
    </>
  ),
  sandwich: (v) => (
    <>
      <Shadow />
      <Plate />
      <path d="M14 48 l26 -36 l26 36 z" fill="#F4E0BC" {...line} />
      <path d="M17 44 l23 -31 l23 31" fill="none" stroke={v & 1 ? '#E0584A' : '#F49AB0'} strokeWidth={3} strokeLinejoin="round" />
      <path d="M20 40 l20 -27 l20 27" fill="none" stroke="#F7C548" strokeWidth={2.4} strokeLinejoin="round" />
      <path d="M18 50 l22 -30 l22 30 z" fill="#F7E8CB" {...line} />
      <Face x={40} y={40} s={0.9} />
    </>
  ),
  salad: (v) => (
    <>
      <Shadow />
      <circle cx={26} cy={28} r={6} fill="#E0584A" stroke={INK} strokeWidth={1} />
      <circle cx={52} cy={27} r={5} fill="#F49A3B" stroke={INK} strokeWidth={1} />
      <path d="M32 24 q8 -10 16 0 q-8 6 -16 0" fill="#B98AD0" stroke={INK} strokeWidth={1} />
      <rect x={38} y={26} width={7} height={6} rx={1.5} fill="#FFF6E8" stroke={INK} strokeWidth={0.8} />
      <circle cx={20} cy={31} r={2.4} fill="#F7D04A" /><circle cx={60} cy={31} r={2.4} fill="#F7D04A" />
      <Bowl fill={BOWLS[(v + 2) % BOWLS.length]!} />
      <Face x={40} y={42} />
      {v & 4 ? <Sparkle x={64} y={18} /> : null}
    </>
  ),
  rice: (v) => (
    <>
      <Shadow />
      <path d="M52 4 l12 28 M59 3 l9 29" stroke="#A86A43" strokeWidth={2.2} strokeLinecap="round" />
      <path d="M14 32 q4 -16 26 -16 q22 0 26 16 z" fill="#FFFDF8" stroke={INK} strokeWidth={1.2} />
      <path d="M24 24 l1 -1 M30 20 l1 -1 M44 21 l1 -1 M50 25 l1 -1 M36 26 l1 -1" stroke="#E8DCCB" strokeWidth={1.4} strokeLinecap="round" />
      {v & 1
        ? <path d="M30 26 q8 -8 18 -4 q-2 6 -18 4 z" fill="#F59C82" stroke={INK} strokeWidth={1} />
        : <><circle cx={34} cy={24} r={5} fill="#FFFFFF" stroke={INK} strokeWidth={1} /><circle cx={34} cy={24} r={2.4} fill="#F2A93B" /></>}
      <Bowl fill={BOWLS[(v + 3) % BOWLS.length]!} />
      <Face x={40} y={42} />
    </>
  ),
  sushi: (v) => (
    <>
      <Shadow />
      <rect x={8} y={44} width={64} height={8} rx={3} fill="#C99B70" {...line} />
      {[22, 40, 58].map((x, i) => (
        <g key={x}>
          <ellipse cx={x} cy={40} rx={9} ry={4} fill="#3B2A2A" />
          <rect x={x - 9} y={26} width={18} height={14} fill="#3B2A2A" />
          <ellipse cx={x} cy={26} rx={9} ry={4} fill="#FFFDF8" stroke="#3B2A2A" strokeWidth={2} />
          <circle cx={x} cy={26} r={2.6} fill={(v + i) & 1 ? '#F59C82' : '#F7C548'} />
        </g>
      ))}
      <Face x={40} y={34} s={0.8} />
    </>
  ),
  dumplings: (v) => (
    <>
      <Shadow />
      <path d="M8 40 h64 v8 q0 6 -6 6 h-52 q-6 0 -6 -6 z" fill="#D8B27E" {...line} />
      <path d="M8 44 h64" stroke="#B48A58" strokeWidth={1} />
      {[[22, 1], [58, 1], [40, 0]].map(([x, back]) => (
        <g key={x}>
          <path d={`M${x! - 13} 40 q0 -16 13 -16 q13 0 13 16 z`} fill={back ? '#FBEFDF' : '#FFF8EE'} {...line} />
          <path d={`M${x! - 6} 27 l2 4 M${x} 25 v4 M${x! + 6} 27 l-2 4`} stroke="#D9C2A2" strokeWidth={1.2} strokeLinecap="round" />
          <Face x={x!} y={35} s={0.7} />
        </g>
      ))}
      {v & 2 ? <Steam /> : null}
    </>
  ),
  roast: (v) => (
    <>
      <Shadow />
      <Plate />
      <path d="M50 30 l12 -8" stroke="#D9925A" strokeWidth={6} strokeLinecap="round" />
      <circle cx={63} cy={20} r={3} fill="#FFFBF2" stroke={INK} strokeWidth={1} /><circle cx={66} cy={22} r={3} fill="#FFFBF2" stroke={INK} strokeWidth={1} />
      <path d="M16 44 q0 -20 22 -20 q18 0 20 18 q0 6 -8 6 h-28 q-6 0 -6 -4 z" fill="#D9925A" {...line} />
      <path d="M24 32 q6 -4 12 -4" stroke="#F2BE84" strokeWidth={2} fill="none" strokeLinecap="round" />
      {v & 1 ? <><circle cx={60} cy={48} r={3} fill="#E0584A" /><circle cx={20} cy={50} r={2.6} fill="#F7D04A" /></> : <path d="M58 46 q4 -4 8 0" stroke="#F49A3B" strokeWidth={3} strokeLinecap="round" fill="none" />}
      <Face x={36} y={38} />
    </>
  ),
  fish: (v) => (
    <>
      <Shadow />
      <Plate />
      <path d="M14 38 q14 -16 34 -6 l12 -8 v24 l-12 -8 q-20 10 -34 -2 z" fill={v & 1 ? '#F59C82' : '#AFC6EA'} {...line} />
      <path d="M30 30 q4 8 0 14 M38 29 q4 9 0 16" stroke="#FFFFFF" strokeWidth={1.2} fill="none" opacity={0.6} />
      <circle cx={62} cy={44} r={5.5} fill="#F7E07A" stroke={INK} strokeWidth={1} /><path d="M62 39 v11 M57 44 h11" stroke="#FFF6C8" strokeWidth={1} />
      <Face x={24} y={36} s={0.8} />
    </>
  ),
  pie: (v) => (
    <>
      <Shadow />
      <path d="M10 40 h60 l-5 12 h-50 z" fill="#C99268" {...line} />
      <path d="M12 40 q0 -18 28 -18 q28 0 28 18 z" fill="#EDBB7A" {...line} />
      <path d="M22 28 l16 12 M34 24 l18 16 M48 25 l12 11 M20 36 l14 -12 M32 40 l18 -16 M48 40 l12 -10" stroke="#D99A55" strokeWidth={1.4} />
      <path d="M10 40 q3 -3 6 0 q3 -3 6 0 q3 -3 6 0 q3 -3 6 0 q3 -3 6 0 q3 -3 6 0 q3 -3 6 0 q3 -3 6 0 q3 -3 6 0 q3 -3 6 0" fill="#F2C98A" {...line} />
      {v & 1 ? <Steam /> : <Sparkle x={64} y={18} />}
      <Face x={40} y={47} s={0.8} />
    </>
  ),
  cake: (v) => (
    <>
      <Shadow w={26} />
      <rect x={18} y={24} width={44} height={30} rx={5} fill="#FFF3EA" {...line} />
      <rect x={18} y={37} width={44} height={5} fill={v & 1 ? '#E7A9B8' : '#B98A6A'} />
      <path d="M18 29 q0 -5 5 -5 h34 q5 0 5 5 v2 q-3 4 -6 0 q-3 5 -7 0 q-3 4 -6 0 q-3 5 -7 0 q-3 4 -6 0 q-3 5 -7 0 z" fill={v & 2 ? '#F49AB0' : '#8A5040'} {...line} />
      {v & 4
        ? <><rect x={36} y={12} width={3} height={10} rx={1} fill="#C9D7F2" /><rect x={42} y={12} width={3} height={10} rx={1} fill="#F7C548" /><path d="M37.5 10 q-1.5 -3 0 -4 q1.5 1 0 4 M43.5 10 q-1.5 -3 0 -4 q1.5 1 0 4" fill="#F49A3B" /></>
        : <><circle cx={40} cy={20} r={4.5} fill="#E0584A" stroke={INK} strokeWidth={1} /><path d="M40 15 q2 -3 4 -3" stroke="#A86A43" strokeWidth={1.2} fill="none" /></>}
      <Face x={40} y={48} s={0.9} />
    </>
  ),
  cookies: (v) => (
    <>
      <Shadow />
      <circle cx={30} cy={40} r={16} fill="#D9A06A" {...line} />
      <path d="M46 24 a20 20 0 1 0 6 28 a5 5 0 0 1 -4 -8 a5 5 0 0 1 -2 -20 z" fill="#E8B47C" {...line} />
      {[[38, 30], [48, 36], [36, 46], [52, 48], [22, 36], [26, 48]].map(([x, y]) => <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={2.2} ry={1.8} fill={v & 1 ? '#5A3426' : '#E7A9B8'} />)}
      <Face x={42} y={40} s={0.9} />
    </>
  ),
  pancakes: (v) => (
    <>
      <Shadow />
      <Plate />
      {[46, 39, 32].map((y) => <ellipse key={y} cx={40} cy={y} rx={24} ry={6} fill="#E7A86E" {...line} />)}
      <path d="M17 32 q0 10 23 10 q23 0 23 -10" fill="none" stroke="#B9703A" strokeWidth={2.6} opacity={0.5} />
      <rect x={34} y={23} width={12} height={7} rx={2} fill="#FFF0B0" stroke={INK} strokeWidth={1} />
      <path d="M20 33 q-2 6 0 10" stroke="#B5651D" strokeWidth={3} fill="none" strokeLinecap="round" />
      {v & 2 ? <><circle cx={28} cy={26} r={2.6} fill="#7E5AB0" /><circle cx={54} cy={27} r={2.6} fill="#E0584A" /></> : null}
      <Face x={40} y={41} s={0.9} />
    </>
  ),
  eggs: (v) => (
    <>
      <Shadow />
      <path d="M58 40 l18 -10" stroke="#5A3A30" strokeWidth={4} strokeLinecap="round" />
      <ellipse cx={36} cy={42} rx={28} ry={12} fill="#6E5A62" {...line} />
      <ellipse cx={36} cy={40} rx={24} ry={9} fill="#857077" />
      <path d="M18 40 q2 -10 14 -8 q6 -6 14 0 q8 2 6 10 q-2 6 -14 6 q-18 2 -20 -8 z" fill="#FFFDF8" />
      <circle cx={34} cy={38} r={6.5} fill="#F7B53B" />
      {v & 1 ? <circle cx={46} cy={36} r={1.2} fill="#5A3A30" /> : null}
      <Face x={34} y={38} s={0.65} />
    </>
  ),
  bread: (v) => (
    <>
      <Shadow />
      <path d="M10 48 q-2 -26 30 -26 q32 0 30 26 z" fill={v & 1 ? '#D9A06A' : '#E8B47C'} {...line} />
      <path d="M24 28 q4 6 2 12 M38 25 q4 7 2 13 M52 28 q4 6 2 12" stroke="#F7D9A8" strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <rect x={10} y={46} width={60} height={6} rx={3} fill="#C99268" {...line} />
      <Face x={40} y={41} s={0.9} />
    </>
  ),
  drink: (v) => (
    <>
      <Shadow w={18} />
      <path d="M46 4 l-6 30" stroke={v & 2 ? '#F49AB0' : '#C9D7F2'} strokeWidth={2.6} strokeLinecap="round" />
      <path d="M22 18 h36 l-5 36 h-26 z" fill="#FFFFFF" fillOpacity={0.55} {...line} />
      <path d="M24 26 h32 l-3.8 27 h-24.4 z" fill={['#F49AB0', '#F7B07A', '#E3B0E0', '#F7D46A'][v % 4]} />
      <circle cx={34} cy={34} r={1.6} fill="#FFFFFF" opacity={0.8} /><circle cx={44} cy={44} r={1.2} fill="#FFFFFF" opacity={0.8} />
      <circle cx={58} cy={18} r={7} fill="#F7E07A" stroke={INK} strokeWidth={1} /><path d="M58 11 v14 M51 18 h14" stroke="#FFF6C8" strokeWidth={1} />
      <Face x={39} y={40} s={0.85} />
    </>
  ),
  icecream: (v) => (
    <>
      <Shadow w={14} />
      <path d="M28 34 l12 24 l12 -24 z" fill="#E8B47C" {...line} />
      <path d="M31 38 l14 10 M35 36 l13 8 M44 36 l-12 10 M49 36 l-12 14" stroke="#C99268" strokeWidth={1} />
      <circle cx={40} cy={18} r={10} fill={v & 1 ? '#C9D7F2' : '#E3D2F4'} {...line} />
      <path d="M26 34 q-2 -12 14 -12 q16 0 14 12 q-3 3 -5 0 q-3 4 -6 0 q-3 4 -6 0 q-3 3 -6 1 z" fill={v & 2 ? '#F49AB0' : '#FFF3DF'} {...line} />
      <path d="M33 16 l2 -1 M44 13 l1 2 M38 22 l2 1 M46 20 l1 -2" stroke="#E0584A" strokeWidth={1.4} strokeLinecap="round" />
      <Face x={40} y={29} s={0.8} />
    </>
  ),
  skewers: (v) => (
    <>
      <Shadow />
      <Plate />
      {[0, 1].map((i) => (
        <g key={i} transform={`translate(${i * 8} ${i * 10 - 4}) rotate(-12 40 32)`}>
          <path d="M6 34 h68" stroke="#C99268" strokeWidth={2} strokeLinecap="round" />
          {[14, 26, 38, 50, 62].map((x, k) => (
            <rect key={x} x={x - 5} y={28} width={10} height={12} rx={3}
              fill={['#9A5A3C', (v + i) & 1 ? '#E0584A' : '#F49A3B', '#9A5A3C', '#B98AD0', '#9A5A3C'][k]} stroke={INK} strokeWidth={1} />
          ))}
        </g>
      ))}
      <Face x={42} y={41} s={0.7} />
    </>
  ),
  casserole: (v) => (
    <>
      <Shadow />
      <rect x={4} y={34} width={10} height={6} rx={3} fill="#E7A9B8" {...line} />
      <rect x={66} y={34} width={10} height={6} rx={3} fill="#E7A9B8" {...line} />
      <path d="M10 28 h60 v18 q0 8 -8 8 h-44 q-8 0 -8 -8 z" fill={v & 1 ? '#F3B6C3' : '#C9D7F2'} {...line} />
      <path d="M12 30 q6 -6 12 -2 q6 -6 12 -1 q6 -6 12 -1 q6 -6 12 -1 q4 -4 8 1 v2 h-56 z" fill="#EDB25E" stroke={INK} strokeWidth={1.1} />
      <circle cx={24} cy={27} r={1.8} fill="#C96A2E" /><circle cx={44} cy={26} r={2} fill="#C96A2E" /><circle cx={58} cy={28} r={1.6} fill="#C96A2E" />
      {v & 2 ? <Steam /> : null}
      <Face x={40} y={44} />
    </>
  ),
  cloche: (v) => (
    <>
      <Shadow />
      <Plate />
      <path d="M22 26 l-2 -10 l8 6 z M58 26 l2 -10 l-8 6 z" fill="#E3D2F4" {...line} />
      <path d="M12 48 q0 -30 28 -30 q28 0 28 30 z" fill="#E9E0F2" {...line} />
      <path d="M22 34 q4 -10 14 -12" stroke="#FFFFFF" strokeWidth={2.4} fill="none" strokeLinecap="round" opacity={0.8} />
      <circle cx={40} cy={16} r={3.5} fill="#C9B8DC" {...line} />
      {v & 1 ? <Sparkle x={64} y={22} /> : null}
      <Face x={40} y={38} />
    </>
  ),
};

/** The dish drawing for a recipe, made from its name. */
export function DishArt({ title, courses, kind: picked, className }: { title: string; courses?: Course[]; kind?: DishKind; className?: string }) {
  const kind = picked ?? dishKind(title, courses);
  const v = seedOf(title);
  return (
    <svg className={className ?? 'dish-art'} viewBox="0 0 80 64" aria-hidden="true" focusable="false" data-dish={kind}>
      {DRAW[kind](v)}
    </svg>
  );
}
