import type { Board, Phase } from '@pisuar/core';

export type HintColor = 'yellow' | 'green' | 'red';
export interface HintMark {
  index: number;
  color: HintColor;
}

/**
 * Pure: which hint arrows to draw. Yellow while the board is played; after the
 * pick (`best` known) green on best urinals, red on the others. Never over an
 * urinal someone has taken since the hint (late arrivals), never on the summary
 * or behind the closed door.
 */
export function hintMarks(
  hint: readonly number[] | null,
  board: Board,
  best: readonly number[] | null,
  phase: Phase,
): HintMark[] {
  if (!hint || (phase !== 'PLAYING' && phase !== 'LEVEL_RESULT')) return [];
  const out: HintMark[] = [];
  for (const index of hint) {
    const slot = board[index];
    if (!slot || slot.occupant) continue;
    const color: HintColor = best === null ? 'yellow' : best.includes(index) ? 'green' : 'red';
    out.push({ index, color });
  }
  return out;
}
