import type { GameState } from '@pisuar/core';
import { t } from '../i18n';

/** Pure summary-overlay presentation (no Phaser): timeout wets the hero, a voluntary end does not. */
export function summaryInfo(s: Readonly<GameState>): { title: string; wet: boolean } {
  return s.endedByPlayer ? { title: t('summary.ended'), wet: false } : { title: t('summary.peed'), wet: true };
}
