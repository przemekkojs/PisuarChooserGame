import type { GameState } from '@pisuar/core';
import { t } from '../i18n';
import { GAME_WIDTH } from '../constants';
import type { Rect } from './layout';

/** Pure summary-overlay presentation (no Phaser): timeout wets the hero, a voluntary end does not. */
export function summaryInfo(s: Readonly<GameState>): { title: string; wet: boolean } {
  return s.endedByPlayer ? { title: t('summary.ended'), wet: false } : { title: t('summary.peed'), wet: true };
}

/** Big hero on the left half, stats to his right, buttons along the bottom. */
export const SUMMARY_HERO_RECT: Rect = { x: 330, y: 230, w: 460, h: 600 };
export const SUMMARY_STATS_X = 900;
const BTN_W = 520;
const BTN_H = 140;
const BTN_Y = 880;

/** Menu (green) always; Kontynuuj (yellow) next to it only after a timeout, not after a voluntary end. */
export function summaryButtons(endedByPlayer: boolean): { menu: Rect; cont: Rect | null } {
  if (endedByPlayer) return { menu: { x: GAME_WIDTH / 2 - BTN_W / 2, y: BTN_Y, w: BTN_W, h: BTN_H }, cont: null };
  return {
    cont: { x: GAME_WIDTH / 2 - BTN_W - 30, y: BTN_Y, w: BTN_W, h: BTN_H },
    menu: { x: GAME_WIDTH / 2 + 30, y: BTN_Y, w: BTN_W, h: BTN_H },
  };
}
