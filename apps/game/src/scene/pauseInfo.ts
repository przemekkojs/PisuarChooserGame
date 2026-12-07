import type { Difficulty, GameState } from '@pisuar/core';
import { t } from '../i18n';
import { formatTime } from './format';

/** Localized difficulty name. */
export function difficultyLabel(d: Difficulty): string {
  return t(`difficulty.${d}`);
}

/** Pause-menu info rows (pure, no Phaser). */
export function pauseLines(s: Readonly<GameState>): string[] {
  return [
    t('pause.difficulty', { value: difficultyLabel(s.difficulty) }),
    t('pause.level', { n: s.playerLevel + 1 }),
    t('common.points', { n: s.balance }),
    t('common.record', { n: s.record }),
    t('pause.timeLeft', { t: formatTime(s.timeLeftMs) }),
    t('pause.skips', { n: s.perkUses.skip }),
    t('pause.continues', { n: s.perkUses.continue }),
  ];
}
