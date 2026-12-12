import { describe, expect, it } from 'vitest';
import { GAME_HEIGHT, GAME_WIDTH } from '../src/constants';
import { barBounds, powerUpBarLayout } from '../src/scene/powerUpBarLayout';
import { GIFT_COUNT_POS, GIFT_ICON_CENTRE, displayedGifts, giftCountLabel } from '../src/scene/giftCounterLayout';

describe('giftCounterLayout', () => {
  it('labels the count and caps it', () => {
    expect(giftCountLabel(0)).toBe('×0');
    expect(giftCountLabel(7)).toBe('×7');
    expect(giftCountLabel(100)).toBe('×99+');
  });
  it('lags by boxes still flying, never below 0', () => {
    expect(displayedGifts(3, 1)).toBe(2);
    expect(displayedGifts(0, 2)).toBe(0);
  });
  it('sits right of the power-up bar, on screen', () => {
    const b = barBounds(powerUpBarLayout());
    expect(GIFT_ICON_CENTRE.x - 54).toBeGreaterThan(b.x + b.w);
    expect(GIFT_COUNT_POS.x + 60).toBeLessThan(GAME_WIDTH);
    expect(GIFT_ICON_CENTRE.y + 54).toBeLessThanOrEqual(GAME_HEIGHT);
  });
});
