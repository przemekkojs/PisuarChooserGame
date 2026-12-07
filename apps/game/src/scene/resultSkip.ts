/** When a tap may skip the wait after a pick (pure, no Phaser). */

/** After a wrong pick the reaction (the explanation) always plays this long. */
export const MIN_REACTION_MS = 500;
/** Double-tap guard: no skip sooner than this after any pick. */
export const SKIP_GUARD_MS = 150;

export type ResultKind = 'best' | 'worse';

export function canSkipResult(kind: ResultKind, sinceResultMs: number): boolean {
  if (!(sinceResultMs >= 0)) return false;
  return sinceResultMs >= (kind === 'worse' ? MIN_REACTION_MS : SKIP_GUARD_MS);
}
