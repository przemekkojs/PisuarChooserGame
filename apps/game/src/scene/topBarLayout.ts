import type { Rect } from './layout';

/** Height of the top bar shown in every scene (of the 1080 px canvas). */
export const BAR_H = 120;
export const BAR_ALPHA = 0.6;
/** Above the pause (90), settings (95) and summary (100) overlays, below the perf overlay (1000). */
export const BAR_DEPTH = 110;
export const BAR_FONT = 48;
/** The scene's own control (menu: gear, game: pause) lives here. */
export const LEFT_SLOT: Rect = { x: 16, y: 10, w: 100, h: 100 };

export function insideBar(y: number): boolean {
  return y < BAR_H;
}
