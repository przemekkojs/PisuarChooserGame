import { describe, expect, it } from 'vitest';
import { GAME_HEIGHT, GAME_WIDTH } from '../src/constants';
import { contains, type Rect } from '../src/scene/layout';
import { GEAR_RECT, HELP_RECT } from '../src/scene/settingsLayout';
import { BAR_H } from '../src/scene/topBarLayout';
import { NEXT_RECT, PLAY_RECT, PREV_RECT, boardRects, dotX } from '../src/scene/tutorialLayout';

const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('tutorial layout', () => {
  it('arrows fit the canvas and never touch the board', () => {
    for (const n of [5, 6]) {
      for (const r of boardRects(n)) {
        expect(overlap(r, PREV_RECT)).toBe(false);
        expect(overlap(r, NEXT_RECT)).toBe(false);
      }
    }
    for (const r of [PREV_RECT, NEXT_RECT, PLAY_RECT]) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(GAME_WIDTH);
      expect(r.y + r.h).toBeLessThanOrEqual(GAME_HEIGHT);
    }
    expect(NEXT_RECT.w).toBeGreaterThanOrEqual(140);
  });
  it('play covers the centre of next', () => {
    expect(contains(PLAY_RECT, NEXT_RECT.x + NEXT_RECT.w / 2, NEXT_RECT.y + NEXT_RECT.h / 2)).toBe(true);
  });
  it('dots are symmetric', () => {
    expect(dotX(0, 5) + dotX(4, 5)).toBeCloseTo(GAME_WIDTH);
  });
  it('help sits beside the gear inside the bar', () => {
    expect(overlap(HELP_RECT, GEAR_RECT)).toBe(false);
    expect(HELP_RECT.y + HELP_RECT.h).toBeLessThanOrEqual(BAR_H);
    expect(contains(HELP_RECT, GEAR_RECT.x + 50, GEAR_RECT.y + 50)).toBe(false);
    expect(contains(GEAR_RECT, HELP_RECT.x + 50, HELP_RECT.y + 50)).toBe(false);
  });
});
