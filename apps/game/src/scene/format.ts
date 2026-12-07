/** Pure text formatting helpers for the HUD. */
import type { GameState } from '@pisuar/core';
import { t } from '../i18n';

/** Milliseconds → seconds with one decimal ("12.3"); negatives clamp to "0.0". */
export function formatTime(ms: number): string {
  const tenths = Math.max(0, Math.floor(ms / 100));
  return `${Math.floor(tenths / 10)}.${tenths % 10}`;
}

/** The level the player is attempting: solved levels + 1. */
export function levelLabel(playerLevel: number): string {
  return String(playerLevel + 1);
}

/** Balance actually lost between two readings (never negative). */
export function actualLoss(before: number, after: number): number {
  return Math.max(0, before - after);
}

/**
 * What the top bar shows during a run: "level | record" in the centre (the record as it was when
 * the run started, so beating it mid-run does not change it), balance on the right.
 */
export function hudModel(
  s: Readonly<Pick<GameState, 'playerLevel' | 'balance'>>,
  recordAtStart: number,
): { centre: string; balance: number } {
  return { centre: t('hud.level', { n: levelLabel(s.playerLevel), record: recordAtStart }), balance: s.balance };
}
