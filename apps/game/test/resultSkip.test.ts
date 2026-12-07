import { describe, expect, it } from 'vitest';
import { canSkipResult, MIN_REACTION_MS, SKIP_GUARD_MS } from '../src/scene/resultSkip';

describe('canSkipResult', () => {
  it('has the agreed constants', () => {
    expect(MIN_REACTION_MS).toBe(500);
    expect(SKIP_GUARD_MS).toBe(150);
  });

  it('a best pick can be skipped after the double-tap guard', () => {
    expect(canSkipResult('best', 100)).toBe(false);
    expect(canSkipResult('best', 149)).toBe(false);
    expect(canSkipResult('best', 150)).toBe(true);
  });

  it('a worse pick can be skipped only after the minimum reaction window', () => {
    expect(canSkipResult('worse', 149)).toBe(false);
    expect(canSkipResult('worse', 499)).toBe(false);
    expect(canSkipResult('worse', 500)).toBe(true);
  });

  it('rejects negative and NaN times', () => {
    expect(canSkipResult('best', -1)).toBe(false);
    expect(canSkipResult('worse', Number.NaN)).toBe(false);
  });
});
