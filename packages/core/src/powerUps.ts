import { DEFAULT_WEIGHTS } from './config';
import { bestIndices, urinalCost } from './cost';
import type { Difficulty } from './difficulty';
import type { Board, CostWeights } from './types';

const HINT_COUNT: Record<Difficulty, number> = { easy: 2, medium: 3, hard: 3 };

/** Hinted urinals, ascending: best ones first, then cheapest free, ties by index. */
export function hintIndices(board: Board, mode: Difficulty, w: CostWeights = DEFAULT_WEIGHTS): number[] {
  const best = bestIndices(board, w);
  const rest = board
    .map((s, i) => ({ i, free: !s.occupant, c: urinalCost(board, i, w) }))
    .filter((x) => x.free && !best.includes(x.i))
    .sort((a, b) => a.c - b.c || a.i - b.i)
    .map((x) => x.i);
  return [...best, ...rest].slice(0, HINT_COUNT[mode]).sort((a, b) => a - b);
}

/** Nose plugs: smelly person counts as plain, pee floor (slot and scent) weighs 0. */
export function plugsWeights(w: CostWeights = DEFAULT_WEIGHTS): CostWeights {
  return {
    ...w,
    floor: { ...w.floor, pee: 0 },
    occupants: { ...w.occupants, smelly: { ...w.occupants.smelly, ...pickCost(w.occupants.plain) } },
  };
}

function pickCost(s: CostWeights['occupants']['plain']) {
  return { weight: s.weight, decayBase: s.decayBase };
}

/** Mop: wet floors become clean; pee and occupants stay. */
export function mopBoard(board: Board): Board {
  return board.map((s) => ({ ...s, floor: s.floor === 'wet' ? 'clean' : s.floor }));
}
