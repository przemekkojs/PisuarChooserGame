import { contains, hitIndex, type Rect } from './layout';
import { BAR_H } from './topBarLayout';
import { NEXT_RECT, PREV_RECT, SKIP_RECT } from './tutorialLayout';

export const SWIPE_MIN_PX = 120;
export const TAP_MAX_PX = 20;
export type Gesture = 'tap' | 'swipeLeft' | 'swipeRight' | 'none';
type Pt = { x: number; y: number };

export function classifyGesture(down: Pt, up: Pt): Gesture {
  const dx = up.x - down.x;
  const dy = up.y - down.y;
  if (Math.hypot(dx, dy) < TAP_MAX_PX) return 'tap';
  if (Math.abs(dx) >= SWIPE_MIN_PX && Math.abs(dx) > 1.5 * Math.abs(dy)) return dx < 0 ? 'swipeLeft' : 'swipeRight';
  return 'none';
}

export type Target =
  | { kind: 'skip' }
  | { kind: 'prev' }
  | { kind: 'next' }
  | { kind: 'urinal'; index: number }
  | { kind: 'none' };

/** Skip and the arrows are checked before the board. */
export function hitTarget(x: number, y: number, rects: Rect[], boardActive: boolean): Target {
  if (y < BAR_H) return contains(SKIP_RECT, x, y) ? { kind: 'skip' } : { kind: 'none' };
  if (contains(PREV_RECT, x, y)) return { kind: 'prev' };
  if (contains(NEXT_RECT, x, y)) return { kind: 'next' };
  if (!boardActive) return { kind: 'none' };
  const i = hitIndex(rects, x, y, 20);
  return i >= 0 ? { kind: 'urinal', index: i } : { kind: 'none' };
}
