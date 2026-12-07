import { describe, expect, it } from 'vitest';
import { BAR_H, LEFT_SLOT, insideBar } from '../src/scene/topBarLayout';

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
