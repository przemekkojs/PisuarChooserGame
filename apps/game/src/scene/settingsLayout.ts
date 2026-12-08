import { LEFT_SLOT } from './topBarLayout';
import { GAME_WIDTH } from '../constants';
import type { Rect } from './layout';

/** Pure layout and slider maths of the settings window (no Phaser). */

/** Gear button on the start screen, top-right. */
/** The gear lives in the top bar's left slot. */
export const GEAR_RECT: Rect = LEFT_SLOT;
/** Music volume track (the knob moves along its x range). */
export const SLIDER_TRACK: Rect = { x: 560, y: 400, w: 800, h: 24 };
/** Effects volume track, under the music one. */
export const SFX_SLIDER_TRACK: Rect = { x: 560, y: 550, w: 800, h: 24 };
export const CHECKBOX_RECT: Rect = { x: 560, y: 660, w: 90, h: 90 };
export const CLOSE_RECT: Rect = { x: GAME_WIDTH / 2 - 200, y: 850, w: 400, h: 130 };

/** Volume 0-100 for a pointer at `x` over the track (clamped, whole numbers). */
export function sliderValueAt(track: Rect, x: number): number {
  const f = (x - track.x) / track.w;
  return Math.round(Math.min(1, Math.max(0, f)) * 100);
}

/** Knob x for a volume (clamped to 0-100). */
export function sliderKnobX(track: Rect, value: number): number {
  return track.x + (Math.min(100, Math.max(0, value)) / 100) * track.w;
}

/** "?" button (replays the tutorial), right of the gear. */
export const HELP_RECT: Rect = { x: LEFT_SLOT.x + LEFT_SLOT.w + 16, y: LEFT_SLOT.y, w: LEFT_SLOT.w, h: LEFT_SLOT.h };
