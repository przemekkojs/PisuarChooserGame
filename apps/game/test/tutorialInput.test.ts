import { describe, expect, it } from 'vitest';
import { classifyGesture, hitTarget } from '../src/scene/tutorialInput';
import { NEXT_RECT, SKIP_RECT, boardRects } from '../src/scene/tutorialLayout';
import { BAR_H } from '../src/scene/topBarLayout';

const d = (dx: number, dy = 0) => classifyGesture({ x: 500, y: 500 }, { x: 500 + dx, y: 500 + dy });

describe('classifyGesture', () => {
  it('tap under 20 px, none just over', () => {
    expect(d(0)).toBe('tap');
    expect(d(19)).toBe('tap');
    expect(d(21)).toBe('none');
  });
  it('swipes need 120 px and mostly horizontal', () => {
    expect(d(-130, 10)).toBe('swipeLeft');
    expect(d(130, -10)).toBe('swipeRight');
    expect(d(119)).toBe('none');
    expect(d(0, 200)).toBe('none');
    expect(d(130, 100)).toBe('none');
  });
});

describe('hitTarget', () => {
  const rects = boardRects(5);
  const c = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  it('arrows win over the board, pisuar otherwise', () => {
    const n = c(NEXT_RECT);
    expect(hitTarget(n.x, n.y, rects, true)).toEqual({ kind: 'next' });
    const u = c(rects[2]!);
    expect(hitTarget(u.x, u.y, rects, true)).toEqual({ kind: 'urinal', index: 2 });
    expect(hitTarget(u.x, u.y, rects, false)).toEqual({ kind: 'none' });
  });
  it('the bar only offers skip', () => {
    const s = c(SKIP_RECT);
    expect(hitTarget(s.x, s.y, rects, true)).toEqual({ kind: 'skip' });
    expect(hitTarget(rects[2]!.x + 5, BAR_H - 5, rects, true)).toEqual({ kind: 'none' });
  });
});
