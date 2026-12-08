import { describe, expect, it } from 'vitest';
import { MENU_BUTTONS, MENU_TITLE_Y, menuButtonLabel } from '../src/scene/menuButtons';
import { BAR_H, LEFT_SLOT } from '../src/scene/topBarLayout';
import { GEAR_RECT } from '../src/scene/settingsLayout';
import { GAME_HEIGHT, GAME_WIDTH } from '../src/constants';
import { setLanguage } from '../src/i18n';

describe('menuButtons', () => {
  it('buttons fit the screen, under the bar and title', () => {
    for (const b of MENU_BUTTONS) {
      expect(b.rect.x).toBeGreaterThanOrEqual(0);
      expect(b.rect.x + b.rect.w).toBeLessThanOrEqual(GAME_WIDTH);
      expect(b.rect.y + b.rect.h).toBeLessThanOrEqual(GAME_HEIGHT);
      expect(b.rect.y).toBeGreaterThan(MENU_TITLE_Y + 60);
      expect(b.rect.y).toBeGreaterThan(BAR_H);
    }
  });
  it('buttons do not overlap', () => {
    const [a, b, c] = MENU_BUTTONS.map((m) => m.rect);
    expect(a!.x + a!.w).toBeLessThanOrEqual(b!.x);
    expect(b!.x + b!.w).toBeLessThanOrEqual(c!.x);
  });
  it('green, yellow-orange, red', () => {
    expect(MENU_BUTTONS.map((b) => [b.d, b.fill])).toEqual([
      ['easy', 0x3f9b4a],
      ['medium', 0xe0a030],
      ['hard', 0xc23b3b],
    ]);
  });
  it('label is "difficulty | record" in both languages', () => {
    setLanguage('pl');
    expect(menuButtonLabel('easy', 10)).toBe('Łatwy | 10');
    setLanguage('en');
    expect(menuButtonLabel('hard', 3)).toBe('Hard | 3');
    setLanguage('pl');
  });
  it('gear sits in the bar left slot', () => {
    expect(GEAR_RECT).toEqual(LEFT_SLOT);
  });
});
