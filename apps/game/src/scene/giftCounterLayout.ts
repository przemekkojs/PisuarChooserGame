import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import { BAR_ICON_SIZE } from './powerUpBarLayout';

/** Pure layout and label of the in-game gift counter (no Phaser). */

export const GIFT_ICON_SIZE = BAR_ICON_SIZE;
/** Centre of the box icon: right of the power-up bar (which ends at ~1534 px), on its row. */
export const GIFT_ICON_CENTRE = { x: GAME_WIDTH - 250, y: GAME_HEIGHT - 18 - BAR_ICON_SIZE / 2 };
/** The count sits to the right of the icon. */
export const GIFT_COUNT_POS = { x: GIFT_ICON_CENTRE.x + BAR_ICON_SIZE / 2 + 56, y: GIFT_ICON_CENTRE.y };
/** Where the won box pops up: the board centre. */
export const GIFT_POP_CENTRE = { x: GAME_WIDTH / 2, y: 560 };

/** Count shown next to the box: "x N", capped at 99+. */
export function giftCountLabel(n: number): string {
  return `×${n > 99 ? '99+' : Math.max(0, n)}`;
}

/** Count to draw while `flying` boxes have not landed yet (never negative). */
export function displayedGifts(total: number, flying: number): number {
  return Math.max(0, total - flying);
}
