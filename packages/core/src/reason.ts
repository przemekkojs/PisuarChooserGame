import { DEFAULT_WEIGHTS } from './config';
import type { Board, CostWeights } from './types';

/** Why a free urinal is costly: its own floor, a neighbouring floor's scent, or a neighbour. */
export type PickReason =
  | 'floorPee'
  | 'floorWet'
  | 'smelly'
  | 'buddyA'
  | 'buddyB'
  | 'shy'
  | 'splasher'
  | 'plain';

/** Tie-break order (first wins). */
const ORDER: PickReason[] = ['floorPee', 'floorWet', 'smelly', 'buddyA', 'buddyB', 'shy', 'splasher', 'plain'];

/**
 * The dominant contributor to `urinalCost(board, index)`: contributions are
 * summed per category with the same formulas as the cost (floors of any slot
 * count as floorPee/floorWet, occupants under their own kind). `null` for an
 * occupied/out-of-range slot or when nothing contributes.
 */
export function pickReason(board: Board, index: number, w: CostWeights = DEFAULT_WEIGHTS): PickReason | null {
  const slot = board[index];
  if (!slot || slot.occupant) return null;
  const sums = new Map<PickReason, number>();
  const add = (r: PickReason | null, v: number): void => {
    if (r && v > 0) sums.set(r, (sums.get(r) ?? 0) + v);
  };
  const floorReason = (f: 'clean' | 'wet' | 'pee'): PickReason | null =>
    f === 'pee' ? 'floorPee' : f === 'wet' ? 'floorWet' : null;
  add(floorReason(slot.floor), w.floor[slot.floor]);
  for (let j = 0; j < board.length; j++) {
    const other = board[j];
    if (j === index || !other?.occupant) continue;
    const steps = Math.abs(j - index) - 1;
    const spec = w.occupants[other.occupant.kind];
    const kind = other.occupant.kind;
    add(kind === 'gap' || kind === 'outOfOrder' ? null : (kind as PickReason), spec.weight * Math.pow(spec.decayBase, steps));
    add(floorReason(other.floor), w.floor[other.floor] * Math.pow(w.floorScentDecay, steps));
  }
  let best: PickReason | null = null;
  let bestSum = 0;
  for (const r of ORDER) {
    const v = sums.get(r) ?? 0;
    if (v > bestSum + 1e-9) {
      best = r;
      bestSum = v;
    }
  }
  return best;
}
