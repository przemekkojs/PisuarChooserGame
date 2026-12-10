import { describe, expect, it } from 'vitest';
import { createRng, levelParams, MODES, startDifficultyLevel } from '../src';
import type { Difficulty } from '../src';

const ALL: Difficulty[] = ['easy', 'medium', 'hard'];

describe('createRng', () => {
  it('is deterministic per seed and differs across seeds', () => {
    const seq = (s: number) => {
      const r = createRng(s);
      return [r.next(), r.next(), r.next()];
    };
    expect(seq(1)).toEqual(seq(1));
    expect(seq(1)).not.toEqual(seq(2));
    const r = createRng(5);
    for (let i = 0; i < 200; i++) {
      const v = r.int(2, 4);
      expect(v).toBeGreaterThanOrEqual(2);
      expect(v).toBeLessThanOrEqual(4);
    }
  });
});

describe('MODES', () => {
  it('has the urinal ranges from the spec', () => {
    expect([MODES.easy.minUrinals, MODES.easy.maxUrinals]).toEqual([3, 6]);
    expect([MODES.medium.minUrinals, MODES.medium.maxUrinals]).toEqual([6, 12]);
    expect([MODES.hard.minUrinals, MODES.hard.maxUrinals]).toEqual([12, 18]);
  });
});

describe('levelParams per mode', () => {
  it('starts each mode at its minimum urinals and 15 s', () => {
    expect(levelParams(1, 'easy').urinals).toBe(3);
    expect(levelParams(1, 'medium').urinals).toBe(6);
    expect(levelParams(1, 'hard').urinals).toBe(12);
    for (const m of ALL) expect(levelParams(1, m).timeMs).toBe(15000);
  });
  it('clamps time to 3000 ms in every mode', () => {
    for (const m of ALL) expect(levelParams(1000, m).timeMs).toBe(3000);
  });
  it('starts every mode at level 1', () => {
    for (const m of ALL) expect(startDifficultyLevel(m)).toBe(1);
  });
  it('sanitises NaN and negative levels to level 1', () => {
    for (const m of ALL) {
      expect(levelParams(NaN, m)).toEqual(levelParams(1, m));
      expect(levelParams(-5, m)).toEqual(levelParams(1, m));
    }
  });
  it('keeps urinals in range and only allowed kinds over 1..300', () => {
    for (const m of ALL) {
      const spec = MODES[m];
      let prev = levelParams(1, m);
      for (let l = 1; l <= 300; l++) {
        const p = levelParams(l, m);
        const at = `${m} L${l}`;
        expect(p.urinals, at).toBeGreaterThanOrEqual(spec.minUrinals);
        expect(p.urinals, at).toBeLessThanOrEqual(spec.maxUrinals);
        expect(p.urinals, at).toBeGreaterThanOrEqual(prev.urinals);
        expect(p.timeMs, at).toBeLessThanOrEqual(prev.timeMs);
        expect(p.people + p.outOfOrder, at).toBeLessThanOrEqual(p.urinals - 2);
        const plain = p.people - 2 * p.pairs - p.smelly - p.shy - p.splasher;
        if (p.people >= 2) expect(plain, at).toBeGreaterThanOrEqual(1);
        expect(p.wet, at).toBeGreaterThanOrEqual(2 * p.splasher);
        expect(p.wet + p.pee, at).toBeLessThanOrEqual(Math.floor(p.people / 2));
        if (m === 'easy') {
          expect([p.shy, p.splasher, p.pairs, p.outOfOrder], at).toEqual([0, 0, 0, 0]);
          expect(p.dynamic, at).toEqual([]);
        }
        if (m === 'medium') {
          expect([p.splasher, p.pairs], at).toEqual([0, 0]);
          for (const k of p.dynamic) expect(['mop', 'leave'], at).toContain(k);
        }
        prev = p;
      }
    }
  });
  it('medium level 1 leaves two free urinals', () => {
    const p = levelParams(1, 'medium');
    expect(p.people + p.outOfOrder).toBeLessThanOrEqual(p.urinals - 2);
  });
  it('hard has every dynamic event from L1; easy none; medium mop+leave only', () => {
    expect(levelParams(1, 'hard').dynamic).toEqual(['mop', 'leave', 'arrive']);
    expect(levelParams(1, 'easy').dynamic).toEqual([]);
    for (let l = 1; l <= 300; l++) {
      expect(levelParams(l, 'easy').dynamic).toEqual([]);
      expect(levelParams(l, 'medium').dynamic).not.toContain('arrive');
    }
  });

  it('hard unlocks every kind somewhere in 1..300', () => {
    const seen = { shy: 0, splasher: 0, pairs: 0, outOfOrder: 0, smelly: 0, wet: 0, pee: 0 };
    const dyn = new Set<string>();
    for (let l = 1; l <= 300; l++) {
      const p = levelParams(l, 'hard');
      for (const k of Object.keys(seen) as (keyof typeof seen)[]) seen[k] += p[k];
      p.dynamic.forEach((d) => dyn.add(d));
    }
    for (const v of Object.values(seen)) expect(v).toBeGreaterThan(0);
    expect([...dyn].sort()).toEqual(['arrive', 'leave', 'mop']);
  });
});
