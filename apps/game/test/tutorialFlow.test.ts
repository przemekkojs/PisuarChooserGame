import { describe, expect, it } from 'vitest';
import { afterBack, isLast, nextIndex, prevIndex, shouldAutoStart } from '../src/scene/tutorialFlow';

describe('tutorialFlow', () => {
  it('clamps navigation', () => {
    expect(nextIndex(13, 14)).toBe(13);
    expect(nextIndex(0, 14)).toBe(1);
    expect(prevIndex(0, 14)).toBe(0);
    expect(prevIndex(5, 14)).toBe(4);
    expect(isLast(13, 14)).toBe(true);
    expect(isLast(12, 14)).toBe(false);
  });
  it('back toggles the confirmation', () => {
    expect(afterBack(false)).toBe('openConfirm');
    expect(afterBack(true)).toBe('closeConfirm');
  });
  it('auto-starts only when unseen', () => {
    expect(shouldAutoStart(false)).toBe(true);
    expect(shouldAutoStart(true)).toBe(false);
  });
});
