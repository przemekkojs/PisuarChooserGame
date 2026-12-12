import { describe, expect, it } from 'vitest';
import { SHOP } from '@pisuar/core';
import { GAME_HEIGHT, GAME_WIDTH } from '../src/constants';
import type { Rect } from '../src/scene/layout';
import { BAR_H } from '../src/scene/topBarLayout';
import { MIN_TOUCH, POPUP_OK_RECT, POPUP_RECT, SHOP_BACK_RECT, shopLayout } from '../src/scene/shopLayout';

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const inside = (r: Rect, outer: Rect): boolean =>
  r.x >= outer.x && r.y >= outer.y && r.x + r.w <= outer.x + outer.w && r.y + r.h <= outer.y + outer.h;

const CANVAS: Rect = { x: 0, y: 0, w: GAME_WIDTH, h: GAME_HEIGHT };

describe('shopLayout', () => {
  for (const count of [1, 3, 5, 6, SHOP.length, 12]) {
    describe(`${count} items`, () => {
      const { baskets, help } = shopLayout(count);
      it('has one basket and one "?" per item', () => {
        expect(baskets).toHaveLength(count);
        expect(help).toHaveLength(count);
      });
      it('keeps every rect on the canvas, below the top bar', () => {
        for (const r of [...baskets, ...help]) {
          expect(inside(r, CANVAS)).toBe(true);
          expect(r.y).toBeGreaterThanOrEqual(BAR_H);
        }
      });
      it('baskets do not overlap each other', () => {
        for (let i = 0; i < count; i++) {
          for (let j = i + 1; j < count; j++) expect(overlaps(baskets[i]!, baskets[j]!)).toBe(false);
        }
      });
      it('puts each "?" inside its basket\'s top-right quarter and off every other basket', () => {
        help.forEach((h, i) => {
          const b = baskets[i]!;
          expect(inside(h, { x: b.x + b.w / 2, y: b.y, w: b.w / 2, h: b.h / 2 })).toBe(true);
          baskets.forEach((other, j) => {
            if (j !== i) expect(overlaps(h, other)).toBe(false);
          });
        });
      });
      it('gives touch targets of at least 96 px', () => {
        for (const r of [...baskets, ...help]) {
          expect(r.w).toBeGreaterThanOrEqual(MIN_TOUCH);
          expect(r.h).toBeGreaterThanOrEqual(MIN_TOUCH);
        }
      });
    });
  }

  it('fits the whole shop in two rows', () => {
    const rows = new Set(shopLayout(SHOP.length).baskets.map((b) => b.y));
    expect(rows.size).toBeLessThanOrEqual(2);
  });

  it('centres each row horizontally', () => {
    const { baskets } = shopLayout(SHOP.length);
    for (const y of new Set(baskets.map((b) => b.y))) {
      const row = baskets.filter((b) => b.y === y);
      const left = row[0]!.x;
      const right = GAME_WIDTH - (row[row.length - 1]!.x + row[row.length - 1]!.w);
      expect(Math.abs(left - right)).toBeLessThan(1);
    }
  });

  it('is empty for no items', () => {
    expect(shopLayout(0)).toEqual({ baskets: [], help: [] });
  });

  it('MIN_TOUCH is 96', () => {
    expect(MIN_TOUCH).toBe(96);
  });
});

describe('shop popup and back button', () => {
  it('OK sits inside the popup, which fits on the canvas', () => {
    expect(inside(POPUP_RECT, CANVAS)).toBe(true);
    expect(inside(POPUP_OK_RECT, POPUP_RECT)).toBe(true);
    expect(POPUP_OK_RECT.w).toBeGreaterThanOrEqual(MIN_TOUCH);
    expect(POPUP_OK_RECT.h).toBeGreaterThanOrEqual(MIN_TOUCH);
  });
  it('back button lives in the top bar and is clear of the baskets', () => {
    expect(SHOP_BACK_RECT.y + SHOP_BACK_RECT.h).toBeLessThanOrEqual(BAR_H);
    for (const b of shopLayout(SHOP.length).baskets) expect(overlaps(SHOP_BACK_RECT, b)).toBe(false);
  });
});
