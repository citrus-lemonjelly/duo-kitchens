// Small line icons and the paw used on the wax seal.

export function Paw({ size = 22, color = '#FBEAE6' }: { size?: number; color?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="-20 -20 40 40" fill={color}>
      <ellipse cx={0} cy={7} rx={7} ry={6} />
      <circle cx={-9} cy={-4} r={3.5} />
      <circle cx={-2} cy={-9} r={3.5} />
      <circle cx={6} cy={-8} r={3.5} />
      <circle cx={11} cy={0} r={3} />
    </svg>
  );
}

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const HomeIcon = () => (
  <svg aria-hidden="true" width={24} height={24} viewBox="0 0 24 24" {...line}>
    <path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z" />
  </svg>
);
export const PickIcon = () => (
  <svg aria-hidden="true" width={24} height={24} viewBox="0 0 24 24" {...line}>
    <path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-2.5 0-4 2.5-4 6s1.5 4 4 4" />
  </svg>
);
export const PassportIcon = () => (
  <svg aria-hidden="true" width={24} height={24} viewBox="0 0 24 24" {...line}>
    <path d="M6 3h11a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
    <circle cx={11.5} cy={11} r={3.5} />
  </svg>
);
export const KitchenIcon = () => (
  <svg aria-hidden="true" width={24} height={24} viewBox="0 0 24 24" {...line}>
    <path d="M6 13a6 6 0 0 1 12 0v1H6z" />
    <path d="M4 17h16M12 7V5M10 5h4" />
  </svg>
);
export const CatteryIcon = () => (
  <svg aria-hidden="true" width={24} height={24} viewBox="0 0 24 24" {...line}>
    <path d="M5 19c-1-3-1-7 0-10L4 4l4.5 3a8 8 0 0 1 7 0L20 4l-1 5c1 3 1 7 0 10z" />
    <path d="M9.5 13h.01M14.5 13h.01M11 16q1 1 2 0" />
  </svg>
);
export const CameraIcon = () => (
  <svg aria-hidden="true" width={34} height={34} viewBox="0 0 24 24" {...line} strokeWidth={1.8}>
    <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
    <circle cx={12} cy={13} r={3.5} />
  </svg>
);
export const DiceIcon = () => (
  <svg aria-hidden="true" width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth={2} strokeLinejoin="round">
    <rect x={4} y={4} width={16} height={16} rx={4} />
    <circle cx={9} cy={9} r={1.2} fill="#FFFFFF" />
    <circle cx={15} cy={15} r={1.2} fill="#FFFFFF" />
    <circle cx={15} cy={9} r={1.2} fill="#FFFFFF" />
    <circle cx={9} cy={15} r={1.2} fill="#FFFFFF" />
  </svg>
);
export const PlusIcon = () => (
  <svg aria-hidden="true" width={18} height={18} viewBox="0 0 24 24" {...line} strokeWidth={2.5}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
export const DocIcon = () => (
  <svg aria-hidden="true" width={22} height={22} viewBox="0 0 24 24" {...line}>
    <path d="M6 3h9l4 4v14H6z" />
    <path d="M9 11h7M9 15h7" />
  </svg>
);
export const BellIcon = () => (
  <svg aria-hidden="true" width={22} height={22} viewBox="0 0 24 24" {...line}>
    <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
    <path d="M10 20a2 2 0 0 0 4 0" />
  </svg>
);

const LEAF_COLORS = ['#E8A77C', '#D9A5A0', '#C9A27E', '#F2A7B5'];
export function Leaf({ i }: { i: number }) {
  return (
    <svg width={22} height={26} viewBox="-12 -14 24 28" aria-hidden="true">
      <path d="M0 -12 C9 -6 9 6 0 13 C-9 6 -9 -6 0 -12 Z" fill={LEAF_COLORS[i % LEAF_COLORS.length]} />
      <path d="M0 -9 L0 11" stroke="#4A2C22" strokeOpacity={0.25} strokeWidth={1.5} />
    </svg>
  );
}
export const GearIcon = () => (
  <svg aria-hidden="true" width={24} height={24} viewBox="0 0 24 24" {...line}>
    <circle cx={12} cy={12} r={3} />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </svg>
);
export const BackIcon = () => (
  <svg aria-hidden="true" width={20} height={20} viewBox="0 0 24 24" {...line} strokeWidth={2.5}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);
export const TimerIcon = ({ size = 18 }: { size?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" {...line}>
    <circle cx={12} cy={13} r={8} />
    <path d="M12 9v4l2.5 2M10 2h4M12 2v3" />
  </svg>
);
export const CloseIcon = () => (
  <svg aria-hidden="true" width={22} height={22} viewBox="0 0 24 24" {...line} strokeWidth={2.5}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
export const ListIcon = () => (
  <svg aria-hidden="true" width={20} height={20} viewBox="0 0 24 24" {...line}>
    <path d="M4 6.5l1.3 1.3L7.8 5M4 12.5l1.3 1.3 2.5-2.8M4 18.5l1.3 1.3 2.5-2.8M12 6.5h8M12 12.5h8M12 18.5h8" />
  </svg>
);
export const PlayIcon = () => (
  <svg aria-hidden="true" width={20} height={20} viewBox="0 0 24 24" {...line}>
    <circle cx={12} cy={12} r={9} />
    <path d="M10 8.5l6 3.5-6 3.5z" />
  </svg>
);
export const SearchIcon = () => (
  <svg aria-hidden="true" width={20} height={20} viewBox="0 0 24 24" {...line}>
    <circle cx={11} cy={11} r={7} />
    <path d="M16 16l5 5" />
  </svg>
);
export const DotsIcon = () => (
  <svg aria-hidden="true" width={20} height={20} viewBox="0 0 24 24" fill="currentColor">
    <circle cx={5} cy={12} r={2.2} /><circle cx={12} cy={12} r={2.2} /><circle cx={19} cy={12} r={2.2} />
  </svg>
);
export const NextIcon = () => (
  <svg aria-hidden="true" width={22} height={22} viewBox="0 0 24 24" {...line} strokeWidth={2.5}>
    <path d="M9 5l7 7-7 7" />
  </svg>
);
export const CartIcon = () => (
  <svg aria-hidden="true" width={22} height={22} viewBox="0 0 24 24" {...line}>
    <path d="M3 4h2l2.4 11h10.2L20 7H6.2" />
    <circle cx={9} cy={19.5} r={1.5} />
    <circle cx={17} cy={19.5} r={1.5} />
  </svg>
);
export const BookIcon = () => (
  <svg aria-hidden="true" width={24} height={24} viewBox="0 0 24 24" {...line}>
    <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z" />
    <path d="M12 6.5v13" />
  </svg>
);
export const BulbIcon = () => (
  <svg aria-hidden="true" width={20} height={20} viewBox="0 0 24 24" {...line}>
    <path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z" />
    <path d="M9.5 19h5M10.5 21.5h3" />
  </svg>
);
export const PenIcon = () => (
  <svg aria-hidden="true" width={20} height={20} viewBox="0 0 24 24" {...line}>
    <path d="M4 20l1-5L16 4l4 4L9 19z" />
  </svg>
);
export const UpIcon = () => (
  <svg aria-hidden="true" width={20} height={20} viewBox="0 0 24 24" {...line}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </svg>
);
export const DownIcon = () => (
  <svg aria-hidden="true" width={20} height={20} viewBox="0 0 24 24" {...line}>
    <path d="M12 5v14M6 13l6 6 6-6" />
  </svg>
);
export const BinIcon = () => (
  <svg aria-hidden="true" width={20} height={20} viewBox="0 0 24 24" {...line}>
    <path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13" />
  </svg>
);
/** Three lines narrowing down: the bookshelf's filters. */
export const FilterIcon = () => (
  <svg aria-hidden="true" width={20} height={20} viewBox="0 0 24 24" {...line}>
    <path d="M4 7h16M7 12h10M10 17h4" />
  </svg>
);
