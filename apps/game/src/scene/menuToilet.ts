import { applyEvent, createRng, generateBoard, levelParams } from '@pisuar/core';
import type { Board, DynamicKind, Rng, ScheduledEvent } from '@pisuar/core';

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

/** Kinds in the order they should be tried: the forced one first, else a weighted draw without replacement. */
function kindOrder(board: Board, rng: Rng): DynamicKind[] {
  const occ = occupancy(board);
  const all = Object.keys(WEIGHTS) as DynamicKind[];
  const order: DynamicKind[] = [];
  if (occ < LOW_OCCUPANCY) order.push('arrive');
  else if (occ > HIGH_OCCUPANCY) order.push('leave');
  const rest = all.filter((k) => !order.includes(k));
  while (rest.length > 0) {
    let left = rng.next() * rest.reduce((sum, k) => sum + WEIGHTS[k], 0);
    let at = rest.length - 1;
    for (let i = 0; i < rest.length; i++) {
      left -= WEIGHTS[rest[i]!];
      if (left < 0) {
        at = i;
        break;
      }
    }
    order.push(rest.splice(at, 1)[0]!);
  }
  return order;
}

/** Upper bound of applyEvent attempts per step (a failed attempt may be retried on another target/kind). */
const MAX_ATTEMPTS = 6;

/**
 * Backdrop board: a mid-run medium board (10 urinals, 4 people, 1 out of order),
 * close to the pre-modes backdrop. Run openers are deliberately packed (mode
 * warm-up: 2 free urinals), which leaves no clean free slot for the mop.
 */
const MENU_MODE = 'medium';
const MENU_LEVEL = 9;

/**
 * Deterministic toilet for the start menu backdrop (see MENU_MODE / MENU_LEVEL).
 * levelParams yields a fixed slot count for that level and the generator cannot
 * be fitted to another length without breaking pairs/validity, so the board keeps
 * its own length and the scene must read `board.length`.
 */
export function createMenuToilet(seed: number): MenuToilet {
  const rng = createRng(seed);
  const level = MENU_LEVEL;
  let board = generateBoard(levelParams(level, MENU_MODE), rng);
  let nextId = 1;
  return {
    get board() {
      return board;
    },
    step() {
      let attempts = 0;
      for (const kind of kindOrder(board, rng)) {
        const pool = targets(board, kind);
        while (pool.length > 0 && attempts < MAX_ATTEMPTS) {
          attempts++;
          const index = pool.splice(rng.int(0, pool.length - 1), 1)[0]!;
          const ev: ScheduledEvent = { id: nextId++, kind, index, telegraphAtMs: 0, applyAtMs: 0, telegraphed: true };
          const next = applyEvent(board, ev, rng, level);
          if (next) {
            board = next;
            return { kind, index, board };
          }
        }
      }
      return null;
    },
  };
}
