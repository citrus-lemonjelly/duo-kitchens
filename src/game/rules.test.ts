import { describe, expect, it } from 'vitest';
import {
  RuleError, addCustomCuisine, allCuisines, callLifeline, emptyGame, finishRound, initials,
  isOffMenu, monthKey, normalizeGame, openRound, renameCooks, rollPool, sealRound, wildAvailable,
} from './rules';
import type { GameState, SealFields } from './types';

const NOV = new Date(2026, 10, 28, 18, 0);
const DEC = new Date(2026, 11, 5, 18, 0);
const fields = (recipe = 'Pad see ew'): SealFields => ({ recipe, link: '', playlist: '', drinks: '', table: '' });
const start = (): GameState => emptyGame({ a: 'Sam', b: 'Alex' }, 'a');

describe('setup', () => {
  it('starts with no envelope and the chosen picker', () => {
    const g = emptyGame({ a: '  Sam ', b: 'Alex' }, 'b');
    expect(g.names).toEqual({ a: 'Sam', b: 'Alex' });
    expect(g.nextPicker).toBe('b');
    expect(g.round).toBeNull();
  });

  it('reads damaged stored data without crashing', () => {
    const g = normalizeGame({ names: { a: 3 }, nextPicker: 'z', customCuisines: ['Filipino', 4, ''], round: { picker: 'a', cook: 'a' } });
    expect(g.names).toEqual({ a: 'Cook 1', b: 'Cook 2' });
    expect(g.nextPicker).toBe('a');
    expect(g.customCuisines).toEqual(['Filipino']);
    expect(g.round).toBeNull();
    expect(normalizeGame(null).round).toBeNull();
  });

  it('round-trips a sealed game through normalize', () => {
    const g = sealRound(start(), 'a', { cuisine: 'Thai', wild: false }, fields(), NOV, 'r1');
    expect(normalizeGame(JSON.parse(JSON.stringify(g)))).toEqual(g);
  });

  it('renames cooks but needs both names', () => {
    expect(renameCooks(start(), { a: 'Jo', b: 'Pat' }).names).toEqual({ a: 'Jo', b: 'Pat' });
    expect(() => renameCooks(start(), { a: 'Jo', b: ' ' })).toThrow(RuleError);
  });
});

describe('cuisines', () => {
  it('adds your own cuisine once, ignoring capitalisation', () => {
    const { game, chosen } = addCustomCuisine(start(), '  filipino  ');
    expect(chosen).toBe('filipino');
    expect(allCuisines(game)).toContain('filipino');
    const again = addCustomCuisine(game, 'FILIPINO');
    expect(again.chosen).toBe('filipino');
    expect(again.game).toBe(game);
  });

  it('matches a built-in cuisine instead of duplicating it', () => {
    const { game, chosen } = addCustomCuisine(start(), 'thai');
    expect(chosen).toBe('Thai');
    expect(game.customCuisines).toEqual([]);
  });

  it("puts last time's cuisine off the menu and out of the dice", () => {
    const g = { ...start(), lastCuisine: 'Thai' };
    expect(isOffMenu(g, 'thai')).toBe(true);
    expect(rollPool(g)).not.toContain('Thai');
    expect(() => sealRound(g, 'a', { cuisine: 'Thai', wild: false }, fields(), NOV, 'r1')).toThrow(/last time/);
  });
});

describe('a full weekend', () => {
  it('seals, opens, calls the lifeline, and stamps the passport', () => {
    let g = sealRound(start(), 'a', { cuisine: 'Thai', wild: false }, { ...fields(), playlist: 'Bossa nova' }, NOV, 'r1');
    expect(g.round).toMatchObject({ picker: 'a', cook: 'b', status: 'sealed', playlist: 'Bossa nova' });

    expect(() => openRound(g, 'a', NOV)).toThrow(/No peeking/);
    g = openRound(g, 'b', NOV);
    expect(g.round?.status).toBe('opened');

    expect(() => callLifeline(g, 'a', 'Chopping', NOV)).toThrow(/Only the cook/);
    g = callLifeline(g, 'b', 'Chopping', NOV);
    expect(g.round?.lifeline?.task).toBe('Chopping');
    expect(() => callLifeline(g, 'b', 'Plating', NOV)).toThrow(/already used/);

    const { game, entry } = finishRound(g);
    expect(game.round).toBeNull();
    expect(game.lastCuisine).toBe('Thai');
    expect(game.nextPicker).toBe('b'); // the cook picks next
    expect(entry).toEqual({ cuisine: 'Thai', recipe: 'Pad see ew', chef: 'b', picker: 'a', wild: false, lifeline: 'Chopping' });
  });

  it('only the picker can seal, once, with a recipe', () => {
    expect(() => sealRound(start(), 'b', { cuisine: 'Thai', wild: false }, fields(), NOV, 'r1')).toThrow(/turn to pick/);
    expect(() => sealRound(start(), 'a', { cuisine: 'Thai', wild: false }, fields('  '), NOV, 'r1')).toThrow(/recipe name/);
    expect(() => sealRound(start(), 'a', { cuisine: null, wild: false }, fields(), NOV, 'r1')).toThrow(/cuisine/);
    const g = sealRound(start(), 'a', { cuisine: 'Thai', wild: false }, fields(), NOV, 'r1');
    expect(() => sealRound(g, 'a', { cuisine: 'Greek', wild: false }, fields(), NOV, 'r2')).toThrow(/already sealed/);
  });

  it("can't stamp before the envelope is opened", () => {
    const g = sealRound(start(), 'a', { cuisine: 'Thai', wild: false }, fields(), NOV, 'r1');
    expect(() => finishRound(g)).toThrow(RuleError);
  });

  it('keeps recipe notes on separate lines', () => {
    const g = sealRound(start(), 'a', { cuisine: 'Thai', wild: false }, { ...fields(), link: 'Step 1\r\nStep 2' }, NOV, 'r1');
    expect(g.round?.link).toBe('Step 1\nStep 2');
  });
});

describe('wild card', () => {
  it('is one per calendar month', () => {
    const g = sealRound(start(), 'a', { cuisine: 'Greek', wild: true }, fields(), NOV, 'r1');
    expect(g.wildMonth).toBe(monthKey(NOV));
    expect(wildAvailable(g, NOV)).toBe(false);
    expect(wildAvailable(g, DEC)).toBe(true);

    const next = finishRound(openRound(g, 'b', NOV)).game;
    expect(() => sealRound(next, 'b', { cuisine: 'Thai', wild: true }, fields(), NOV, 'r2')).toThrow(/wild card/);
    expect(sealRound(next, 'b', { cuisine: 'Thai', wild: true }, fields(), DEC, 'r2').round?.wild).toBe(true);
  });
});

describe('initials', () => {
  it('makes passport stamp letters', () => {
    expect(initials('Middle Eastern')).toBe('ME');
    expect(initials('thai')).toBe('Th');
    expect(initials('')).toBe('?');
  });
});
