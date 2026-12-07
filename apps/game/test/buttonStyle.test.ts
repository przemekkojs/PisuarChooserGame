import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { BUTTON_CANCEL, BUTTON_CONFIRM, SPECKLES, drawStyledButton } from '../src/scene/buttonStyle';
import { MENU_BUTTONS } from '../src/scene/menuButtons';

function fakeGraphics() {
  const calls = { fill: [] as number[], circles: [] as [number, number, number][] };
  const g = {
    fillStyle: vi.fn((c: number) => { calls.fill.push(c); return g; }),
    fillRoundedRect: vi.fn(() => g),
    lineStyle: vi.fn(() => g),
    strokeRoundedRect: vi.fn(() => g),
    fillCircle: vi.fn((x: number, y: number, r: number) => { calls.circles.push([x, y, r]); return g; }),
  };
  return { g: g as unknown as Phaser.GameObjects.Graphics, calls };
}

describe('buttonStyle', () => {
  it('confirm is the easy green, cancel the hard red', () => {
    expect(BUTTON_CONFIRM).toBe(MENU_BUTTONS.find((b) => b.d === 'easy')!.fill);
    expect(BUTTON_CANCEL).toBe(MENU_BUTTONS.find((b) => b.d === 'hard')!.fill);
  });
  it('draws the fill and speckles inside the rect', () => {
    const { g, calls } = fakeGraphics();
    const r = { x: 100, y: 200, w: 300, h: 120 };
    drawStyledButton(g, r, BUTTON_CONFIRM, () => 0.5);
    expect(calls.fill[0]).toBe(BUTTON_CONFIRM);
    expect(calls.circles).toHaveLength(SPECKLES);
    for (const [x, y] of calls.circles) {
      expect(x).toBeGreaterThan(r.x);
      expect(x).toBeLessThan(r.x + r.w);
      expect(y).toBeGreaterThan(r.y);
      expect(y).toBeLessThan(r.y + r.h);
    }
  });
});
