import { describe, expect, it } from 'vitest';
import { heartState } from '../src/heart';

describe('heartState', () => {
  it.each([[5000, 'none'], [4999, 'slow'], [3000, 'slow'], [2999, 'fast'], [0, 'fast']])('%s ms -> %s', (t, s) =>
    expect(heartState(t, 'PLAYING', false)).toBe(s),
  );
  it('silent outside PLAYING or while paused', () => {
    expect(heartState(1000, 'LEVEL_RESULT', false)).toBe('none');
    expect(heartState(1000, 'PLAYING', true)).toBe('none');
  });
  it('a time penalty can lower the state again', () => {
    expect(heartState(2900, 'PLAYING', false)).toBe('fast');
    expect(heartState(3500, 'PLAYING', false)).toBe('slow');
  });
});
