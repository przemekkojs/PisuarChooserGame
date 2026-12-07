import { applyEvent, createRng, generateBoard, levelParams, startDifficultyLevel } from '@pisuar/core';
import type { Board, DynamicKind, ScheduledEvent } from '@pisuar/core';

/** A single change the menu toilet went through; `board` is the new state. */
export interface MenuChange {
  kind: DynamicKind;
  index: number;
  board: Board;
}

export interface MenuToilet {
  readonly board: Board;
  /** Advances the simulation by one event, or returns null when nothing happened. */
  step(): MenuChange | null;
}

export const MENU_STEP_MIN_MS = 2000;
export const MENU_STEP_MAX_MS = 4000;

/** Maps `rand` in 0..1 linearly onto MENU_STEP_MIN_MS..MENU_STEP_MAX_MS. */
export function nextMenuDelayMs(rand: number): number {
  return MENU_STEP_MIN_MS + rand * (MENU_STEP_MAX_MS - MENU_STEP_MIN_MS);
}

const WEIGHTS: Record<DynamicKind, number> = { arrive: 5, leave: 5, mop: 1 };
/** Outside this share of people-occupied slots, the choice is forced towards arrive / leave. */
const LOW_OCCUPANCY = 0.3;
const HIGH_OCCUPANCY = 0.65;

function targets(board: Board, kind: DynamicKind): number[] {
  const out: number[] = [];
  board.forEach((s, i) => {
    const k = s.occupant?.kind;
    const ok =
      kind === 'arrive' ? !s.occupant : kind === 'leave' ? k === 'plain' || k === 'smelly' : !s.occupant && s.floor === 'clean';
    if (ok) out.push(i);
  });
  return out;
}

function occupancy(board: Board): number {
  const people = board.filter((s) => s.occupant && s.occupant.kind !== 'gap' && s.occupant.kind !== 'outOfOrder').length;
  return people / board.length;
}

function pickKind(board: Board, roll: number): DynamicKind {
  const occ = occupancy(board);
  if (occ < LOW_OCCUPANCY) return 'arrive';
  if (occ > HIGH_OCCUPANCY) return 'leave';
  const kinds = Object.keys(WEIGHTS) as DynamicKind[];
  let left = roll * kinds.reduce((sum, k) => sum + WEIGHTS[k], 0);
  for (const k of kinds) {
    left -= WEIGHTS[k];
    if (left < 0) return k;
  }
  return 'arrive';
}

/**
 * Deterministic toilet for the start menu backdrop. Starts from a 'hard' board.
 * `size` is a request only: levelParams yields a fixed slot count for that
 * level (10 for 'hard'), and the generator cannot be fitted to another length
 * without breaking pairs/validity, so the board keeps its own length and the
 * scene must read `board.length`.
 */
export function createMenuToilet(seed: number, size = 8): MenuToilet {
  void size; // see above: the params' own slot count wins
  const rng = createRng(seed);
  const level = startDifficultyLevel('hard');
  let board = generateBoard(levelParams(level), rng);
  let nextId = 1;
  return {
    get board() {
      return board;
    },
    step() {
      const kind = pickKind(board, rng.next());
      const pool = targets(board, kind);
      if (pool.length === 0) return null;
      const index = pool[rng.int(0, pool.length - 1)]!;
      const ev: ScheduledEvent = { id: nextId++, kind, index, telegraphAtMs: 0, applyAtMs: 0, telegraphed: true };
      const next = applyEvent(board, ev, rng, level);
      if (!next) return null;
      board = next;
      return { kind, index, board };
    },
  };
}
