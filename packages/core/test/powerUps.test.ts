import { describe, it, expect } from 'vitest';
import { hintIndices, plugsWeights, mopBoard } from '../src/powerUps';
import { bestIndices, urinalCost } from '../src/cost';
import { DEFAULT_WEIGHTS } from '../src/config';
import { parseBoard } from './helpers';

describe('hintIndices', () => {
  const board = parseBoard('X _ _ _ _ _ _ X _');
  it('contains a best index', () => {
    const h = hintIndices(board, 'hard');
    expect(h.some((i) => bestIndices(board).includes(i))).toBe(true);
  });
  it('has 2 on easy, 3 on medium and hard, sorted', () => {
    expect(hintIndices(board, 'easy')).toHaveLength(2);
    expect(hintIndices(board, 'medium')).toHaveLength(3);
    const h = hintIndices(board, 'hard');
    expect(h).toHaveLength(3);
    expect([...h].sort((a, b) => a - b)).toEqual(h);
  });
  it('falls back to the free count', () => {
    expect(hintIndices(parseBoard('X _ X X _'), 'hard')).toEqual([1, 4]);
    expect(hintIndices(parseBoard('X X _'), 'easy')).toEqual([2]);
  });
  it('is deterministic for equal boards', () => {
    expect(hintIndices(parseBoard('_ _ _ _ _'), 'hard')).toEqual(hintIndices(parseBoard('_ _ _ _ _'), 'hard'));
  });
});

describe('plugsWeights', () => {
  it('treats smelly as plain and pee floor as clean', () => {
    const w = plugsWeights();
    const smelly = parseBoard('Z _ _ X');
    expect(urinalCost(smelly, 1, w)).toBeCloseTo(urinalCost(smelly, 2, w));
    const pee = parseBoard('X S _ _ X');
    expect(urinalCost(pee, 1, w)).toBeCloseTo(urinalCost(pee, 3, w));
    expect(w.floor.wet).toBe(DEFAULT_WEIGHTS.floor.wet);
  });
  it('does not mutate the defaults', () => {
    plugsWeights();
    expect(DEFAULT_WEIGHTS.floor.pee).toBe(3);
    expect(DEFAULT_WEIGHTS.occupants.smelly).not.toEqual(DEFAULT_WEIGHTS.occupants.plain);
  });
});

describe('mopBoard', () => {
  it('cleans wet floors only, keeps pee and occupants', () => {
    const b = parseBoard('M S X:M Z:S _');
    const m = mopBoard(b);
    expect(m.map((s) => s.floor)).toEqual(['clean', 'pee', 'clean', 'pee', 'clean']);
    expect(m.map((s) => s.occupant?.kind ?? null)).toEqual([null, null, 'plain', 'smelly', null]);
    expect(b[0]!.floor).toBe('wet');
  });
});
