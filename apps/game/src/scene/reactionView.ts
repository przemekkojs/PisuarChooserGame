import type { OccupantKind, PickReason } from '@pisuar/core';

/** Hero reaction after a free-urinal pick (pure mapping, no Phaser). */
export type HeroReaction = 'happy' | 'slip' | 'sick' | 'stare';
/** Reaction after tapping an occupied urinal. */
export type OccupiedReaction = 'brawl' | 'stare';

export function heroReaction(kind: 'best' | 'worse', reason: PickReason | null): HeroReaction {
  if (kind === 'best') return 'happy';
  switch (reason) {
    case 'floorWet': return 'slip';
    case 'buddyA':
    case 'buddyB': return 'stare';
    default: return 'sick';
  }
}

export function occupiedReaction(occupant: OccupantKind): OccupiedReaction {
  return occupant === 'gap' ? 'stare' : 'brawl';
}
