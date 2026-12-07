import { describe, expect, it } from 'vitest';
import { actualLoss, formatTime, levelLabel } from '../src/scene/format';

describe('formatTime', () => {
  it('shows seconds with one decimal', () => {
    expect(formatTime(12300)).toBe('12.3');
    expect(formatTime(15000)).toBe('15.0');
    expect(formatTime(100)).toBe('0.1');
    expect(formatTime(0)).toBe('0.0');
  });

  it('clamps negatives to 0.0', () => {
    expect(formatTime(-500)).toBe('0.0');
  });

  it('truncates sub-100 ms rather than rounding up', () => {
    expect(formatTime(12399)).toBe('12.3');
  });
});

describe('levelLabel', () => {
  it('shows the level the player is attempting (solved + 1)', () => {
    expect(levelLabel(0)).toBe('1');
    expect(levelLabel(9)).toBe('10');
  });
});

describe('actualLoss', () => {
  it('is the real balance drop, never negative', () => {
    expect(actualLoss(3, 0)).toBe(3);
    expect(actualLoss(20, 5)).toBe(15);
    expect(actualLoss(0, 0)).toBe(0);
    expect(actualLoss(5, 15)).toBe(0);
  });
});

describe('hudModel', () => {
  it('centre is the level label, right side is the balance', async () => {
    const { hudModel } = await import('../src/scene/format');
    const { setLanguage } = await import('../src/i18n');
    setLanguage('pl');
    const s = { playerLevel: 2, balance: 140 } as unknown as Parameters<typeof hudModel>[0];
    expect(hudModel(s, 26)).toEqual({ centre: 'Poziom 3 | 26', balance: 140 });
    setLanguage('en');
    expect(hudModel(s, 26).centre).toBe('Level 3 | 26');
    setLanguage('pl');
  });
});
