import { shopPrice, type GameState } from '@pisuar/core';
import { t } from '../i18n';

/** Pure perk-button state (no Phaser) so it can be unit-tested. */

/** "Pomiń poziom (×n owned)" label + whether the player can use one now (owned, unused on this board, PLAYING). */
export function skipInfo(s: Readonly<GameState>): { label: string; enabled: boolean } {
  const n = s.inventory.skip;
  const usable = s.phase === 'PLAYING' && !s.paused && !s.usedThisBoard.includes('skip');
  return { label: t('perk.skip', { n }), enabled: usable && n > 0 };
}

/**
 * Summary continue button: uses owned pants, or buys one at the in-run price.
 * Enabled on a peed summary when pants are owned or affordable.
 */
export function continueInfo(s: Readonly<GameState>): {
  label: string;
  price: number;
  enabled: boolean;
} {
  const price = shopPrice('pants', true);
  const owned = s.inventory.pants;
  return {
    label: owned > 0 ? t('perk.continueOwned', { n: owned }) : t('perk.continue', { price }),
    price,
    enabled: s.phase === 'SUMMARY' && !s.endedByPlayer && (owned > 0 || s.balance >= price),
  };
}
