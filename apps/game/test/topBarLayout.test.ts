import { describe, expect, it } from 'vitest';
import { BAR_H, LEFT_SLOT, insideBar, shopIconRect } from '../src/scene/topBarLayout';
import { HELP_RECT } from '../src/scene/settingsLayout';
import type { Rect } from '../src/scene/layout';

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('topBarLayout', () => {
  it('left slot sits inside the bar', () => {
    expect(LEFT_SLOT.x).toBeGreaterThanOrEqual(0);
    expect(LEFT_SLOT.y).toBeGreaterThanOrEqual(0);
    expect(LEFT_SLOT.y + LEFT_SLOT.h).toBeLessThanOrEqual(BAR_H);
  });
  it('insideBar is true above the bar bottom only', () => {
    expect(insideBar(BAR_H - 1)).toBe(true);
    expect(insideBar(BAR_H)).toBe(false);
  });
});

describe('shopIconRect', () => {
  it('sits in the bar, left-slot sized, right of the scene control', () => {
    for (const screen of ['menu', 'game'] as const) {
      const r = shopIconRect(screen);
      expect(r.y).toBe(LEFT_SLOT.y);
      expect(r.w).toBe(LEFT_SLOT.w);
      expect(r.h).toBe(LEFT_SLOT.h);
      expect(r.y + r.h).toBeLessThanOrEqual(BAR_H);
      expect(r.x).toBeGreaterThan(LEFT_SLOT.x + LEFT_SLOT.w);
      expect(overlaps(r, LEFT_SLOT)).toBe(false);
    }
  });
  it('is next to the pause button in game and after the "?" in the menu', () => {
    expect(shopIconRect('game').x).toBe(LEFT_SLOT.x + LEFT_SLOT.w + 16);
    expect(overlaps(shopIconRect('menu'), HELP_RECT)).toBe(false);
    expect(shopIconRect('menu').x).toBe(HELP_RECT.x + HELP_RECT.w + 16);
  });
});
