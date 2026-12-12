import { POWER_UP_IDS, type PowerUpId } from '@pisuar/core';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import { contains, type Rect } from './layout';

/** Pure layout of the in-game power-up bar (no Phaser). */

export const BAR_ICON_IDS: readonly PowerUpId[] = POWER_UP_IDS;

export const BAR_ICON_SIZE = 108;
const GAP = 22;
const BOTTOM_MARGIN = 18;
export const BAR_BADGE_R = 24;

export interface BarIconLayout {
  id: PowerUpId;
  rect: Rect;
  /** Owned-count circle, centred on the icon's top-right corner. */
  badge: { x: number; y: number; r: number };
}

/**
 * One row of 9 icons, centred along the bottom edge: below the urinal row and its
 * floor strip (which ends at ~78 % of the height) and far from the top-left pause button.
 */
export function powerUpBarLayout(): BarIconLayout[] {
  const n = BAR_ICON_IDS.length;
  const rowW = n * BAR_ICON_SIZE + (n - 1) * GAP;
  const left = (GAME_WIDTH - rowW) / 2;
  const y = GAME_HEIGHT - BOTTOM_MARGIN - BAR_ICON_SIZE;
  return BAR_ICON_IDS.map((id, i) => {
    const x = left + i * (BAR_ICON_SIZE + GAP);
    return {
      id,
      rect: { x, y, w: BAR_ICON_SIZE, h: BAR_ICON_SIZE },
      badge: { x: x + BAR_ICON_SIZE - 6, y: y + 6, r: BAR_BADGE_R },
    };
  });
}

/** Bounding box of the whole bar, badges included. */
export function barBounds(icons: readonly BarIconLayout[]): Rect {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const { rect, badge } of icons) {
    x0 = Math.min(x0, rect.x, badge.x - badge.r);
    y0 = Math.min(y0, rect.y, badge.y - badge.r);
    x1 = Math.max(x1, rect.x + rect.w, badge.x + badge.r);
    y1 = Math.max(y1, rect.y + rect.h, badge.y + badge.r);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** The icon under a tap, or null. */
export function barHit(icons: readonly BarIconLayout[], x: number, y: number): PowerUpId | null {
  for (const icon of icons) if (contains(icon.rect, x, y)) return icon.id;
  return null;
}
