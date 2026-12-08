import { describe, expect, it } from 'vitest';
import { GAME_HEIGHT, GAME_WIDTH } from '../src/constants';
import { contains, type Rect } from '../src/scene/layout';
import {
  CHECKBOX_RECT,
  CLOSE_RECT,
  GEAR_RECT,
  SFX_SLIDER_TRACK,
  SLIDER_TRACK,
  sliderKnobX,
  sliderValueAt,
} from '../src/scene/settingsLayout';

const T: Rect = { x: 100, y: 0, w: 800, h: 20 };

describe('sliderValueAt', () => {
  it('maps the ends and the middle', () => {
    expect(sliderValueAt(T, 100)).toBe(0);
    expect(sliderValueAt(T, 900)).toBe(100);
    expect(sliderValueAt(T, 500)).toBe(50);
  });
  it('clamps outside the track', () => {
    expect(sliderValueAt(T, -50)).toBe(0);
    expect(sliderValueAt(T, 5000)).toBe(100);
  });
  it('rounds to whole numbers', () => {
    expect(Number.isInteger(sliderValueAt(T, 333))).toBe(true);
  });
});

describe('sliderKnobX', () => {
  it('is the inverse of sliderValueAt within a pixel', () => {
    for (const x of [100, 250, 500, 733, 900]) {
      expect(Math.abs(sliderKnobX(T, sliderValueAt(T, x)) - x)).toBeLessThanOrEqual(T.w / 200 + 0.5);
    }
  });
  it('clamps the value', () => {
    expect(sliderKnobX(T, -10)).toBe(T.x);
    expect(sliderKnobX(T, 400)).toBe(T.x + T.w);
  });
});

describe('settings rects', () => {
  const rects = { GEAR_RECT, SLIDER_TRACK, SFX_SLIDER_TRACK, CHECKBOX_RECT, CLOSE_RECT };
  it('fit on the canvas', () => {
    for (const r of Object.values(rects)) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(GAME_WIDTH);
      expect(r.y + r.h).toBeLessThanOrEqual(GAME_HEIGHT);
    }
  });
  it('do not overlap each other (panel rects only)', () => {
    const panel = [SLIDER_TRACK, SFX_SLIDER_TRACK, CHECKBOX_RECT, CLOSE_RECT];
    for (const a of panel) {
      for (const b of panel) {
        if (a === b) continue;
        expect(contains(b, a.x, a.y)).toBe(false);
        expect(contains(b, a.x + a.w, a.y + a.h)).toBe(false);
      }
    }
  });
});

describe('effects slider', () => {
  it('sits below the music slider with the same width and clamps its values', () => {
    expect(SFX_SLIDER_TRACK.y).toBeGreaterThan(SLIDER_TRACK.y + SLIDER_TRACK.h);
    expect(SFX_SLIDER_TRACK.w).toBe(SLIDER_TRACK.w);
    expect(sliderValueAt(SFX_SLIDER_TRACK, -1)).toBe(0);
    expect(sliderValueAt(SFX_SLIDER_TRACK, 99999)).toBe(100);
  });
});
