import { describe, expect, it } from 'vitest';
import { clampVolume, pickVariant, stepFade } from '../src/audioMath';

describe('clampVolume', () => {
  it.each([[70, 0.7], [150, 1], [-3, 0], [0, 0], [Number.NaN, 0]])('%s -> %s', (v, g) =>
    expect(clampVolume(v)).toBeCloseTo(g),
  );
});

describe('stepFade', () => {
  it('moves linearly and never overshoots', () => {
    expect(stepFade(0, 1, 50, 100)).toBeCloseTo(0.5);
    expect(stepFade(0.9, 1, 50, 100)).toBe(1);
    expect(stepFade(0.1, 0, 50, 100)).toBe(0);
    expect(stepFade(1, 0, 10, 0)).toBe(0);
  });
});

describe('pickVariant', () => {
  it('never repeats the last one when there is a choice', () => {
    for (let i = 0; i < 1000; i++) expect(pickVariant(['a', 'b', 'c'], 'b', Math.random)).not.toBe('b');
  });
  it('single and fresh cases', () => {
    expect(pickVariant(['a'], 'a', Math.random)).toBe('a');
    expect(['a', 'b'].includes(pickVariant(['a', 'b'], null, Math.random))).toBe(true);
  });
});
