import { describe, expect, it } from 'vitest';
import type { GiftPrize } from '@pisuar/core';
import { GAME_HEIGHT, GAME_WIDTH } from '../src/constants';
import type { Rect } from '../src/scene/layout';
import { MIN_TOUCH } from '../src/scene/shopLayout';
import {
  GIFT_GRID_AREA, GIFT_OK_RECT, GIFT_PER_PAGE, GIFT_TITLE_Y, GIFT_TOTAL_Y, giftTotals, giftUnpackLayout,
} from '../src/scene/giftUnpackLayout';

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inside = (r: Rect, outer: Rect): boolean =>
  r.x >= outer.x && r.y >= outer.y && r.x + r.w <= outer.x + outer.w && r.y + r.h <= outer.y + outer.h;
const CANVAS: Rect = { x: 0, y: 0, w: GAME_WIDTH, h: GAME_HEIGHT };

describe('giftUnpackLayout', () => {
  for (let count = 1; count <= 20; count++) {
    it(`${count} boxes: every box once, on the canvas, in the grid area, no overlaps`, () => {
      const pages = giftUnpackLayout(count);
      expect(pages.flat()).toHaveLength(count);
      expect(pages).toHaveLength(Math.ceil(count / GIFT_PER_PAGE));
      for (const page of pages) {
        expect(page.length).toBeGreaterThan(0);
        expect(page.length).toBeLessThanOrEqual(GIFT_PER_PAGE);
        expect(new Set(page.map((r) => r.y)).size).toBeLessThanOrEqual(2);
        page.forEach((r, i) => {
          expect(inside(r, CANVAS)).toBe(true);
          expect(inside(r, GIFT_GRID_AREA)).toBe(true);
          expect(r.w).toBeGreaterThanOrEqual(MIN_TOUCH);
          for (let j = i + 1; j < page.length; j++) expect(overlaps(r, page[j]!)).toBe(false);
        });
      }
    });
  }

  it('fits 12 boxes on one page in two rows of six', () => {
    const pages = giftUnpackLayout(12);
    expect(pages).toHaveLength(1);
    const rows = new Set(pages[0]!.map((r) => r.y));
    expect(rows.size).toBe(2);
  });

  it('paginates 20 boxes as 12 + 8', () => {
    expect(giftUnpackLayout(20).map((p) => p.length)).toEqual([12, 8]);
  });

  it('centres each row', () => {
    for (const page of giftUnpackLayout(17)) {
      for (const y of new Set(page.map((r) => r.y))) {
        const row = page.filter((r) => r.y === y);
        const left = row[0]!.x;
        const right = GAME_WIDTH - (row[row.length - 1]!.x + row[row.length - 1]!.w);
        expect(Math.abs(left - right)).toBeLessThan(1);
      }
    }
  });

  it('is empty for no boxes or nonsense', () => {
    expect(giftUnpackLayout(0)).toEqual([]);
    expect(giftUnpackLayout(-3)).toEqual([]);
    expect(giftUnpackLayout(Number.NaN)).toEqual([]);
  });

  it('title, grid, total and OK stack top to bottom on the canvas', () => {
    expect(GIFT_TITLE_Y).toBeLessThan(GIFT_GRID_AREA.y);
    expect(GIFT_GRID_AREA.y + GIFT_GRID_AREA.h).toBeLessThan(GIFT_TOTAL_Y);
    expect(GIFT_TOTAL_Y).toBeLessThan(GIFT_OK_RECT.y);
    expect(inside(GIFT_OK_RECT, CANVAS)).toBe(true);
    expect(GIFT_OK_RECT.w).toBeGreaterThanOrEqual(MIN_TOUCH);
    expect(GIFT_OK_RECT.h).toBeGreaterThanOrEqual(MIN_TOUCH);
  });
});

describe('giftTotals', () => {
  it('sums coins and counts power-ups in catalogue order', () => {
    const prizes: GiftPrize[] = [
      { kind: 'coins', amount: 300 },
      { kind: 'powerUp', id: 'mop' },
      { kind: 'coins', amount: 100 },
      { kind: 'powerUp', id: 'hint' },
      { kind: 'powerUp', id: 'mop' },
    ];
    expect(giftTotals(prizes)).toEqual({ coins: 400, powerUps: [['hint', 1], ['mop', 2]] });
  });
  it('is zero for nothing', () => {
    expect(giftTotals([])).toEqual({ coins: 0, powerUps: [] });
  });
});
