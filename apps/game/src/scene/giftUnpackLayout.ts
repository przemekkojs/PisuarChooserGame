import { POWER_UP_IDS, type GiftPrize, type PowerUpId } from '@pisuar/core';
import { GAME_WIDTH } from '../constants';
import type { Rect } from './layout';

/** Pure layout of the gift unpack overlay (no Phaser). */

const COLS = 6;
const ROWS = 2;
/** Boxes shown at once; more are opened page by page. */
export const GIFT_PER_PAGE = COLS * ROWS;

const GAP = 40;
const MAX_CELL = 260;

export const GIFT_TITLE_Y = 120;
/** Small "page / pages" line under the title. */
export const GIFT_PAGE_Y = 200;
/** Where the boxes live: each cell is a box (top) with its prize label (bottom). */
export const GIFT_GRID_AREA: Rect = { x: 80, y: 240, w: GAME_WIDTH - 160, h: 2 * MAX_CELL + GAP };
export const GIFT_TOTAL_Y = 860;
export const GIFT_OK_RECT: Rect = { x: (GAME_WIDTH - 400) / 2, y: 920, w: 400, h: 130 };

/**
 * Box cells grouped in pages of up to 12 (two rows of six), each row centred,
 * the block centred vertically in the grid area. [] for no boxes.
 */
export function giftUnpackLayout(count: number): Rect[][] {
  const n = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const pages: Rect[][] = [];
  const a = GIFT_GRID_AREA;
  for (let start = 0; start < n; start += GIFT_PER_PAGE) {
    const k = Math.min(GIFT_PER_PAGE, n - start);
    const cols = Math.min(k, COLS);
    const rows = Math.ceil(k / cols);
    const size = Math.min(MAX_CELL, (a.w - (COLS - 1) * GAP) / COLS, (a.h - (ROWS - 1) * GAP) / ROWS);
    const blockH = rows * size + (rows - 1) * GAP;
    const top = a.y + (a.h - blockH) / 2;
    const page: Rect[] = [];
    for (let row = 0; row < rows; row++) {
      const inRow = Math.min(cols, k - row * cols);
      const rowW = inRow * size + (inRow - 1) * GAP;
      const left = (GAME_WIDTH - rowW) / 2;
      for (let c = 0; c < inRow; c++) page.push({ x: left + c * (size + GAP), y: top + row * (size + GAP), w: size, h: size });
    }
    pages.push(page);
  }
  return pages;
}

/** What a set of opened boxes gave in total: coins summed, power-ups counted in catalogue order. */
export function giftTotals(prizes: readonly GiftPrize[]): { coins: number; powerUps: [PowerUpId, number][] } {
  let coins = 0;
  const counts = new Map<PowerUpId, number>();
  for (const p of prizes) {
    if (p.kind === 'coins') coins += p.amount;
    else counts.set(p.id, (counts.get(p.id) ?? 0) + 1);
  }
  const powerUps: [PowerUpId, number][] = [];
  for (const id of POWER_UP_IDS) {
    const c = counts.get(id);
    if (c) powerUps.push([id, c]);
  }
  return { coins, powerUps };
}
