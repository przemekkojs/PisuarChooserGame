import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import type { Rect } from './layout';
import { BAR_H, LEFT_SLOT } from './topBarLayout';

/** Pure layout of the shop screen (no Phaser). */

/** Smallest tap target edge (px of the 1080 px canvas). */
export const MIN_TOUCH = 96;

const MAX_COLS = 6;
const SIDE_MARGIN = 80;
const GAP_X = 56;
const GAP_Y = 36;
const TOP = BAR_H + 30;
const BOTTOM = GAME_HEIGHT - 20;
const MAX_W = 300;
const MAX_H = 440;
/** "?" button inset from its basket's top-right corner. */
const HELP_INSET = 6;

/**
 * One urinal-basket per item, in rows of up to six (the whole shop in two rows), each row centred; a "?"
 * button in each basket's top-right corner. The basket rect is the buy target
 * (urinal art on top, price at the bottom); the "?" takes precedence.
 */
export function shopLayout(count: number): { baskets: Rect[]; help: Rect[] } {
  const n = Math.max(0, Math.floor(count));
  if (n === 0) return { baskets: [], help: [] };
  const cols = Math.min(n, MAX_COLS);
  const rows = Math.ceil(n / cols);
  const w = Math.min(MAX_W, (GAME_WIDTH - 2 * SIDE_MARGIN - (cols - 1) * GAP_X) / cols);
  const h = Math.min(MAX_H, (BOTTOM - TOP - (rows - 1) * GAP_Y) / rows);
  const blockH = rows * h + (rows - 1) * GAP_Y;
  const top = TOP + (BOTTOM - TOP - blockH) / 2;
  const baskets: Rect[] = [];
  for (let row = 0; row < rows; row++) {
    const inRow = Math.min(cols, n - row * cols);
    const rowW = inRow * w + (inRow - 1) * GAP_X;
    const left = (GAME_WIDTH - rowW) / 2;
    for (let c = 0; c < inRow; c++) baskets.push({ x: left + c * (w + GAP_X), y: top + row * (h + GAP_Y), w, h });
  }
  const help = baskets.map((b) => ({ x: b.x + b.w - HELP_INSET - MIN_TOUCH, y: b.y + HELP_INSET, w: MIN_TOUCH, h: MIN_TOUCH }));
  return { baskets, help };
}

/** Item description popup and its single OK button. */
export const POPUP_RECT: Rect = { x: (GAME_WIDTH - 1100) / 2, y: 260, w: 1100, h: 600 };
export const POPUP_OK_RECT: Rect = { x: (GAME_WIDTH - 400) / 2, y: POPUP_RECT.y + POPUP_RECT.h - 60 - 130, w: 400, h: 130 };

/** Back (close the shop) in the top bar's left slot. */
export const SHOP_BACK_RECT: Rect = LEFT_SLOT;
