import { bestIndices, pickReason } from '@pisuar/core';
import type { Board, Floor, OccupantKind, PickReason, Slot } from '@pisuar/core';
import type { StringKey } from '../strings';
import { heroReaction, occupiedReaction, type HeroReaction, type OccupiedReaction } from './reactionView';

export interface InfoSlide {
  kind: 'info';
  id: string;
  titleKey: StringKey;
  textKey: StringKey;
  board: Board;
  /** Slots outlined as "best / look here". */
  highlight?: number[];
  /** Slot where the hero stands. */
  hero?: number;
}
export interface PuzzleSlide {
  kind: 'puzzle';
  id: string;
  titleKey: StringKey;
  textKey: StringKey;
  board: Board;
}
export type Slide = InfoSlide | PuzzleSlide;

/** Board from a compact spec: '.' free, 'w' free + wet, 'p' free + pee, else an occupant. */
const CODES: Record<string, OccupantKind> = {
  P: 'plain', S: 'smelly', R: 'buddyB', C: 'buddyA', G: 'gap', H: 'shy', X: 'splasher', O: 'outOfOrder',
};
function mk(spec: string): Board {
  return [...spec].map((c): Slot => {
    const floor: Floor = c === 'w' ? 'wet' : c === 'p' ? 'pee' : 'clean';
    const kind = CODES[c];
    return { floor, occupant: kind ? { kind } : null };
  });
}

const info = (id: string, spec: string, extra: Partial<InfoSlide> = {}): InfoSlide => ({
  kind: 'info',
  id,
  titleKey: `tutorial.${id}.title` as StringKey,
  textKey: `tutorial.${id}.text` as StringKey,
  board: mk(spec),
  ...extra,
});
const puzzle = (n: number, spec: string): PuzzleSlide => ({
  kind: 'puzzle',
  id: `puzzle${n}`,
  titleKey: `tutorial.puzzle${n}.title` as StringKey,
  textKey: `tutorial.puzzle${n}.text` as StringKey,
  board: mk(spec),
});

const ruleBoard = mk('P...P');
export const SLIDES: readonly Slide[] = [
  info('rule', 'P...P', { highlight: bestIndices(ruleBoard), hero: bestIndices(ruleBoard)[0] }),
  info('board', '..P..'),
  info('oos', '.O..P'),
  info('gap', '.G...'),
  info('wet', '..w..'),
  info('pee', '..p..'),
  info('plain', 'P....'),
  info('smelly', 'S.....'),
  info('buddies', 'RC...'),
  info('shySplasher', 'H..X..'),
  info('shop', 'P...P'),
  puzzle(1, '.P...'),
  puzzle(2, '.p...'),
  puzzle(3, '..SC.'),
  puzzle(4, 'H..X.w'),
];

export type PickJudgement =
  | { ok: true; best: number[] }
  | { ok: false; best: number[]; reason: PickReason | null; reasonKey: StringKey }
  | { ok: 'occupied'; occupant: OccupantKind };

export function reasonKey(r: PickReason | null): StringKey {
  return `tutorial.reason.${r ?? 'plain'}` as StringKey;
}

/** Judges a tap on `index` with core's own rules. */
export function judgePick(board: Board, index: number): PickJudgement {
  const occupant = board[index]?.occupant;
  if (occupant) return { ok: 'occupied', occupant: occupant.kind };
  const best = bestIndices(board);
  if (best.includes(index)) return { ok: true, best };
  const reason = pickReason(board, index);
  return { ok: false, best, reason, reasonKey: reasonKey(reason) };
}

export interface PuzzleOutcome {
  kind: 'hero' | 'occupied';
  reaction: HeroReaction | OccupiedReaction;
  banner: boolean;
  textKey: StringKey;
  /** Slots to outline after a wrong pick. */
  revealBest: number[];
}

export function puzzleOutcome(j: PickJudgement): PuzzleOutcome {
  if (j.ok === true) return { kind: 'hero', reaction: 'happy', banner: true, textKey: 'tutorial.correct', revealBest: [] };
  if (j.ok === false) {
    return { kind: 'hero', reaction: heroReaction('worse', j.reason), banner: false, textKey: j.reasonKey, revealBest: j.best };
  }
  return { kind: 'occupied', reaction: occupiedReaction(j.occupant), banner: false, textKey: 'tutorial.occupied', revealBest: [] };
}
