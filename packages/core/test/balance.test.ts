import { describe, expect, it } from 'vitest';
import { SCORING, shopPrice, bestIndices, createRng, generateBoard, levelParams } from '../src';
import type { Difficulty, LevelParams } from '../src';
import { generateBoardInfo } from '../src/generator';
import { levelStats } from '../scripts/stats';

const MODES_ALL: Difficulty[] = ['easy', 'medium', 'hard'];
/**
 * Easy caps at 6 urinals and 2 people (one floor effect), so "P(hit) <= 20% at L30"
 * (needs 5 free of 6) and "wet floor on >= 40% of boards at L15..40" (the single
 * effect is pee from L10) are long-curve targets of the dense modes only.
 */
const DENSE: Difficulty[] = ['medium', 'hard'];
/** Max share of boards that fall back to the deterministic layout (per mode and level). */
const MAX_FALLBACK_RATE = 0.01;

function fallbackRate(p: LevelParams, seeds: number): number {
  let n = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    if (generateBoardInfo(p, createRng(seed)).fallback) n++;
  }
  return n / seeds;
}

describe.each(MODES_ALL)('balance invariants (%s)', (mode) => {
  it('random free pick hits best >= 40% at level 1', () => {
    expect(levelStats(1, 100, mode).pHit).toBeGreaterThanOrEqual(0.4);
  });
  it('time never increases with level', () => {
    for (let l = 2; l <= 60; l++) {
      expect(levelParams(l, mode).timeMs, `level ${l}`).toBeLessThanOrEqual(levelParams(l - 1, mode).timeMs);
    }
  });
  it('difficulty index is non-decreasing over levels 1..60 (2% tolerance for deterministic dips)', () => {
    let prev = levelStats(1, undefined, mode).difficulty;
    for (let l = 2; l <= 60; l++) {
      const d = levelStats(l, undefined, mode).difficulty;
      expect(d, `level ${l}`).toBeGreaterThanOrEqual(prev * 0.98);
      prev = d;
    }
  });
  it('levels 1..60 give finite stats (no NaN)', () => {
    for (let l = 1; l <= 60; l++) {
      const s = levelStats(l, 20, mode);
      for (const v of [s.pHit, s.expDelta, s.difficulty, s.timeMs, s.underOccupantPct]) {
        expect(Number.isFinite(v), `level ${l}`).toBe(true);
      }
    }
  });
  it('levels 10..40 have more people than floor effects (people >= wet + pee + 1)', () => {
    for (let l = 10; l <= 40; l++) {
      const p = levelParams(l, mode);
      expect(p.people, `level ${l}`).toBeGreaterThanOrEqual(p.wet + p.pee + 1);
    }
  });
  it('on levels 10..40 at least 30% of boards have a floor effect under an occupant', () => {
    for (let l = 10; l <= 40; l++) {
      expect(levelStats(l, 100, mode).underOccupantPct, `level ${l}`).toBeGreaterThanOrEqual(0.3);
    }
  });
  it(`falls back to the deterministic board on < ${MAX_FALLBACK_RATE * 100}% of boards (levels 1..60, 200 seeds)`, () => {
    for (let l = 1; l <= 60; l++) {
      expect(fallbackRate(levelParams(l, mode), 200), `level ${l}`).toBeLessThan(MAX_FALLBACK_RATE);
    }
  });
  it('every board (levels 1..60, 200 seeds) has a free best urinal with a cost spread', () => {
    for (let l = 1; l <= 60; l++) {
      const p = levelParams(l, mode);
      for (let seed = 1; seed <= 200; seed++) {
        const b = generateBoard(p, createRng(seed));
        const best = bestIndices(b);
        expect(best.length, `level ${l} seed ${seed}`).toBeGreaterThan(0);
        expect(b.filter((s) => !s.occupant).length, `level ${l} seed ${seed}`).toBeGreaterThan(best.length);
        for (const i of best) expect(b[i]!.occupant, `level ${l} seed ${seed}`).toBeNull();
      }
    }
  });
});

describe.each(DENSE)('long-curve invariants (%s)', (mode) => {
  it('random free pick hits best <= 20% at level 30', () => {
    expect(levelStats(30, 100, mode).pHit).toBeLessThanOrEqual(0.2);
  });
  it('on levels 15..40 at least 40% of boards have a wet floor', () => {
    for (let l = 15; l <= 40; l++) {
      const p = levelParams(l, mode);
      let wet = 0;
      for (let seed = 1; seed <= 200; seed++) {
        if (generateBoard(p, createRng(seed)).some((s) => s.floor === 'wet')) wet++;
      }
      expect(wet / 200, `level ${l}`).toBeGreaterThanOrEqual(0.4);
    }
  });
});

describe('mode openers', () => {
  it('hard level 1 (12 urinals, pair + splasher) rarely needs the fallback', () => {
    const p = levelParams(1, 'hard');
    expect([p.urinals, p.pairs, p.splasher > 0]).toEqual([12, 1, true]);
    expect(fallbackRate(p, 1000)).toBeLessThan(MAX_FALLBACK_RATE);
  });
  it('the fallback probe sees a forced fallback', () => {
    // No people and a weight-0 out-of-order urinal: every free slot costs the same,
    // so no random draw is valid and the generator must use the fallback.
    const p = { ...levelParams(1, 'easy'), urinals: 4, people: 0, smelly: 0, outOfOrder: 1, wet: 0, pee: 0 };
    expect(fallbackRate(p, 5)).toBe(1);
  });
});

describe('economy', () => {
  it('a skip costs many well-played levels', () => {
    expect(shopPrice('skip', false) / SCORING.rewardBest).toBe(12.5);
  });
});
