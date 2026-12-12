import { describe, expect, it } from 'vitest';
import { POWER_UP_IDS } from '@pisuar/core';
import { GAME_HEIGHT, GAME_WIDTH } from '../src/constants';
import { floorStripH, urinalRects, type Rect } from '../src/scene/layout';
import { BAR_H, LEFT_SLOT, shopIconRect } from '../src/scene/topBarLayout';
import { BAR_ICON_IDS, barBounds, barHit, powerUpBarLayout } from '../src/scene/powerUpBarLayout';

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const icons = powerUpBarLayout();

describe('powerUpBarLayout', () => {
  it('one icon per power-up, in catalogue order', () => {
    expect(BAR_ICON_IDS).toEqual(POWER_UP_IDS);
    expect(icons).toHaveLength(9);
    expect(icons.map((i) => i.id)).toEqual([...POWER_UP_IDS]);
  });

  it('a single row along the bottom edge, inside the canvas, badges included', () => {
    const y = icons[0]!.rect.y;
    for (const { rect, badge } of icons) {
      expect(rect.y).toBe(y);
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.w).toBeLessThanOrEqual(GAME_WIDTH);
      expect(rect.y + rect.h).toBeLessThanOrEqual(GAME_HEIGHT);
      expect(rect.y + rect.h).toBeGreaterThan(GAME_HEIGHT - 60);
      expect(badge.y - badge.r).toBeGreaterThanOrEqual(0);
      expect(badge.x + badge.r).toBeLessThanOrEqual(GAME_WIDTH);
    }
    for (let i = 1; i < icons.length; i++) {
      expect(icons[i]!.rect.x).toBeGreaterThan(icons[i - 1]!.rect.x + icons[i - 1]!.rect.w);
    }
  });

  it('big enough to tap', () => {
    for (const { rect } of icons) {
      expect(rect.w).toBeGreaterThanOrEqual(96);
      expect(rect.h).toBeGreaterThanOrEqual(96);
    }
  });

  it('never overlaps a board slot or its floor strip, for any urinal count', () => {
    const bounds = barBounds(icons);
    for (let n = 1; n <= 18; n++) {
      for (const r of urinalRects(n, GAME_WIDTH, GAME_HEIGHT)) {
        const slot = { x: r.x, y: r.y, w: r.w, h: r.h + floorStripH(r) };
        expect(overlaps(bounds, slot)).toBe(false);
      }
    }
  });

  it('stays clear of the top bar, the pause button and the shop icon', () => {
    const bounds = barBounds(icons);
    expect(bounds.y).toBeGreaterThan(BAR_H);
    expect(overlaps(bounds, LEFT_SLOT)).toBe(false);
    expect(overlaps(bounds, shopIconRect('game'))).toBe(false);
  });

  it('barHit finds the tapped icon, null between and outside icons', () => {
    const a = icons[0]!.rect;
    const b = icons[1]!.rect;
    expect(barHit(icons, a.x + a.w / 2, a.y + a.h / 2)).toBe('hint');
    expect(barHit(icons, b.x + 1, b.y + 1)).toBe('skip');
    expect(barHit(icons, (a.x + a.w + b.x) / 2, a.y + a.h / 2)).toBeNull();
    expect(barHit(icons, a.x, a.y - 50)).toBeNull();
  });
});
