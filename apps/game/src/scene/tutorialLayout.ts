import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import { urinalRects, type Rect } from './layout';
import { LEFT_SLOT } from './topBarLayout';

/** Pure layout of the tutorial screen (no Phaser). */
export const SKIP_RECT: Rect = { x: LEFT_SLOT.x, y: LEFT_SLOT.y, w: 240, h: LEFT_SLOT.h };
const ARROW = 160;
const ARROW_Y = 450;
const ARROW_EDGE = 40;
export const PREV_RECT: Rect = { x: ARROW_EDGE, y: ARROW_Y, w: ARROW, h: ARROW };
export const NEXT_RECT: Rect = { x: GAME_WIDTH - ARROW_EDGE - ARROW, y: ARROW_Y, w: ARROW, h: ARROW };
/** Green "Graj!" replaces the right arrow on the last slide (wider, same centre). */
export const PLAY_RECT: Rect = { x: GAME_WIDTH - ARROW_EDGE - 280, y: ARROW_Y, w: 280, h: ARROW };
export const RETRY_RECT: Rect = { x: GAME_WIDTH / 2 - 260, y: 890, w: 520, h: 100 };
export const TITLE_POS = { x: GAME_WIDTH / 2, y: 190 };
export const TEXT_POS = { x: GAME_WIDTH / 2, y: 880 };
export const DOTS_Y = 1030;
const DOT_STEP = 44;
export const CONFIRM_YES_RECT: Rect = { x: GAME_WIDTH / 2 - 550, y: 600, w: 520, h: 130 };
export const CONFIRM_NO_RECT: Rect = { x: GAME_WIDTH / 2 + 30, y: 600, w: 520, h: 130 };

export function dotX(i: number, n: number): number {
  return GAME_WIDTH / 2 + (i - (n - 1) / 2) * DOT_STEP;
}

/** The board sits between the arrows. */
const SIDE = 220;
export function boardRects(count: number): Rect[] {
  return urinalRects(count, GAME_WIDTH - 2 * SIDE, GAME_HEIGHT).map((r) => ({ ...r, x: r.x + SIDE }));
}
