// The shopping list the picker chose to share: the ingredients only, from Friday, so the cook
// can shop before cook night without seeing the recipe. Ticks carry over to cook night.
import { shoppingOpen, shoppingOpens } from '../game/rules';
import { useKit } from '../kit';
import { Cat, useCats } from '../ui/Cat';
import { Checklist, useTicks } from '../ui/RecipeBits';

function ShopList({ roundId, items }: { roundId: string; items: string[] }) {
  const [ticks, toggle] = useTicks(roundId);
  return (
    <section className="ruled recipe-card" aria-label="Shopping list">
      <h3>To buy <span className="small muted" style={{ fontWeight: 400 }}>{ticks.length}/{items.length} in the basket</span></h3>
      <Checklist items={items} ticks={ticks} toggle={toggle} swaps />
    </section>
  );
}

export function ShopScreen() {
  const { game, me, name, go } = useKit();
  const { guard } = useCats();
  const r = game.round;
  const ok = !!r && r.cook === me && r.status === 'sealed' && shoppingOpen(r, new Date());

  if (!r || !ok || !r.card) {
    const opens = r?.shareList && r.cook === me && r.status === 'sealed' ? shoppingOpens(r.sealedAt) : null;
    return (
      <div className="card center">
        <Cat role="guard" size={84} />
        <h2>{opens ? 'Not until Friday' : 'No shopping list'}</h2>
        <p className="muted">
          {opens
            ? `${guard.name} is holding the list until ${opens.toLocaleDateString(undefined, { weekday: 'long' })}.`
            : r?.status === 'opened' ? 'The envelope is open, so the whole recipe is on the cook screen.' : 'There is no shared shopping list right now.'}
        </p>
        <button className="btn ghost" type="button" onClick={() => go(r?.status === 'opened' && r.cook === me ? 'cook' : 'home')}>
          {r?.status === 'opened' && r.cook === me ? 'Go to cook night' : 'Back home'}
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="stack" style={{ gap: 4 }}>
        <span className="hand">{r.cuisine} night · from {name(r.picker)}</span>
        <h1>Shopping list</h1>
        <p className="muted">Just the ingredients. The recipe stays sealed until you open the envelope. {r.card.serves ? `It serves ${r.card.serves}.` : ''}</p>
      </div>
      <ShopList roundId={r.id} items={r.card.ingredients} />
      <div className="soft row">
        <Cat role="guard" size={48} />
        <span className="small grow">Ticks stay on this phone, and what you bought shows as ready on cook night.</span>
      </div>
      <button className="btn ghost" type="button" onClick={() => go('home')}>Back home</button>
    </>
  );
}
