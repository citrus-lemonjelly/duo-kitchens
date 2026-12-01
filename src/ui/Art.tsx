// Little drawings for the page headers: the kitchen's own cats (whatever coats you gave them) up
// to something in each room. The grocery bag, the stack of cookbooks and the calendar page are
// drawn here; the cats come from CatFace, so they match the ones in Settings.
import { useContext } from 'react';
import { catForRole } from '../game/cats';
import { CatFace, CatsContext, COATS } from './Cat';

function useCat(role: 'chef' | 'dice' | 'guard') {
  const cat = catForRole(useContext(CatsContext), role);
  return { cat, base: (COATS[cat.coat] ?? COATS['orange-tabby']).base };
}

/** The head chef peeking out of a paper grocery bag, a baguette and an autumn leaf beside it. */
export function BasketCat() {
  const { cat, base } = useCat('chef');
  return (
    <span className="art basket-cat" aria-hidden="true">
      <svg className="art-back" viewBox="0 0 120 110" width="104" height="96">
        <path className="a-bread" d="M84 10 q10 -6 16 2 l-14 52 h-14 z" />
        <path className="a-score" d="M88 16 l8 4 M85 26 l8 4 M82 36 l8 4" />
        <path className="a-leaf" d="M16 34 q-2 -16 14 -20 q2 14 -14 20 z M16 34 l10 -14" />
        <path className="a-bag-in" d="M24 46 h74 l-4 -6 h-66 z" />
      </svg>
      <span className="art-cat" style={{ left: 30, top: 6 }}><CatFace cat={cat} size={50} hat /></span>
      <svg className="art-front" viewBox="0 0 120 110" width="104" height="96">
        <path className="a-bag" d="M22 50 h78 l-6 56 h-66 z" />
        <path className="a-fold" d="M22 50 l4 8 l4 -8 l4 8 l4 -8 l4 8 l4 -8 l4 8 l4 -8 l4 8 l4 -8 l4 8 l4 -8 l4 8 l4 -8 l4 8 l4 -8 l4 8 l4 -8 l2 4" />
        <path className="a-heart" d="M61 86 c-6 -6 -12 -1 -8 5 l8 8 l8 -8 c4 -6 -2 -11 -8 -5 z" />
        <ellipse cx="46" cy="52" rx="7" ry="4.5" style={{ fill: base }} className="a-paw" />
        <ellipse cx="74" cy="52" rx="7" ry="4.5" style={{ fill: base }} className="a-paw" />
      </svg>
    </span>
  );
}

/** The dice cat asleep on a stack of cookbooks. */
export function BookCat() {
  const { cat, base } = useCat('dice');
  return (
    <span className="art book-cat" aria-hidden="true">
      <svg className="art-back" viewBox="0 0 120 100" width="104" height="86">
        <ellipse className="a-body" cx="70" cy="46" rx="30" ry="13" style={{ fill: base }} />
        <path className="a-tail" d="M98 50 q14 2 10 -12" style={{ stroke: base }} />
        <rect className="a-book1" x="14" y="56" width="92" height="13" rx="3" />
        <rect className="a-book2" x="20" y="69" width="84" height="13" rx="3" />
        <rect className="a-book3" x="10" y="82" width="96" height="14" rx="3" />
        <path className="a-pages" d="M20 62 h80 M26 75 h72 M16 89 h84" />
        <path className="a-ribbon" d="M86 69 v16 l4 -4 l4 4 v-16" />
      </svg>
      <span className="art-cat" style={{ left: 12, top: 14 }}><CatFace cat={cat} size={46} sleepy /></span>
      <span className="art-zz">z z</span>
    </span>
  );
}

/** The envelope guard holding up a calendar page with a night circled. */
export function CalendarCat() {
  const { cat, base } = useCat('guard');
  return (
    <span className="art cal-cat" aria-hidden="true">
      <span className="art-cat" style={{ left: 4, top: 22 }}><CatFace cat={cat} size={48} /></span>
      <svg className="art-front" viewBox="0 0 120 100" width="104" height="86">
        <g transform="rotate(6 84 52)">
          <rect className="a-page" x="56" y="20" width="56" height="62" rx="5" />
          <rect className="a-page-top" x="56" y="20" width="56" height="14" rx="5" />
          <path className="a-rings" d="M68 16 v8 M84 16 v8 M100 16 v8" />
          <path className="a-grid" d="M62 44 h44 M62 56 h44 M62 68 h44 M73 38 v38 M84 38 v38 M95 38 v38" />
          <ellipse className="a-circle" cx="90" cy="62" rx="8" ry="6" />
        </g>
        <ellipse cx="56" cy="60" rx="7" ry="5" style={{ fill: base }} className="a-paw" />
        <ellipse cx="58" cy="76" rx="7" ry="5" style={{ fill: base }} className="a-paw" />
      </svg>
    </span>
  );
}

/** The head chef beside a little chalkboard menu, a cake on the stand. */
export function MenuCat() {
  const { cat, base } = useCat('chef');
  return (
    <span className="art menu-cat" aria-hidden="true">
      <svg className="art-back" viewBox="0 0 120 100" width="104" height="86">
        <path className="a-leg" d="M66 92 l8 -60 M110 92 l-8 -60" />
        <rect className="a-board-frame" x="60" y="10" width="54" height="60" rx="5" />
        <rect className="a-board" x="65" y="15" width="44" height="50" rx="2" />
        <text className="a-chalk-title" x="87" y="30" textAnchor="middle">menu</text>
        <path className="a-chalk" d="M71 40 q8 -3 16 0 t16 0 M71 49 q6 -3 12 0 t12 0 M71 58 q9 -3 18 0" />
        <path className="a-chalk-heart" d="M102 55 c-3 -3 -6 0 -4 3 l4 4 l4 -4 c2 -3 -1 -6 -4 -3 z" />
      </svg>
      <span className="art-cat" style={{ left: 2, top: 30 }}><CatFace cat={cat} size={52} hat /></span>
      <svg className="art-front" viewBox="0 0 120 100" width="104" height="86">
        <ellipse cx="50" cy="88" rx="7" ry="5" style={{ fill: base }} className="a-paw" />
        <path className="a-stand" d="M28 92 h30 M43 92 v-8 M30 84 h26" />
        <path className="a-cake" d="M32 84 v-12 h22 v12 z" />
        <path className="a-icing" d="M32 72 h22 v4 q-3 3 -5 0 q-3 3 -6 0 q-3 3 -6 0 q-3 3 -5 0 z" />
        <path className="a-candle" d="M43 72 v-7" />
        <path className="a-flame" d="M43 64 q-3 -4 0 -8 q3 4 0 8 z" />
      </svg>
    </span>
  );
}
