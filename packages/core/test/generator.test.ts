import { describe, expect, it } from 'vitest';
import { parseBoard } from './helpers';
import { bestIndices, createRng, evaluatePick, generateBoard, levelParams, urinalCost } from '../src';

function freeCosts(board: ReturnType<typeof generateBoard>): number[] {
  return board.flatMap((s, i) => (!s.occupant ? [urinalCost(board, i)] : []));
}

describe('generateBoard', () => {
  it('produces valid boards for levels 1..60 and 200 seeds', () => {
    for (let level = 1; level <= 60; level++) {
      const params = levelParams(level, 'hard');
      for (let seed = 1; seed <= 200; seed++) {
        const board = generateBoard(params, createRng(seed));
        expect(board).toHaveLength(params.urinals);
        expect(board.filter((s) => s.occupant && s.occupant.kind !== 'outOfOrder' && s.occupant.kind !== 'gap')).toHaveLength(params.people);
        expect(board.filter((s) => s.floor !== 'clean').length).toBeLessThanOrEqual(params.wet + params.pee);
        const costs = freeCosts(board);
        expect(costs.length).toBeGreaterThanOrEqual(2);
        expect(Math.max(...costs) - Math.min(...costs)).toBeGreaterThan(1e-9);
      }
    }
  });
  it('is deterministic per seed', () => {
    const p = levelParams(20, 'hard');
    expect(generateBoard(p, createRng(7))).toEqual(generateBoard(p, createRng(7)));
  });
  it('still yields a valid board for a tight 3-slot board', () => {
    const p = { ...levelParams(1, 'easy'), wet: 2, pee: 0, timeMs: 3000 };
    for (let seed = 1; seed <= 50; seed++) {
      const costs = freeCosts(generateBoard(p, createRng(seed)));
      expect(costs).toHaveLength(2);
      expect(Math.abs(costs[0]! - costs[1]!)).toBeGreaterThan(1e-9);
    }
  });
  it('floor effects coexist under occupants about half the time (level 20)', () => {
    const p = levelParams(20, 'hard');
    let under = 0;
    let total = 0;
    for (let seed = 1; seed <= 200; seed++) {
      for (const s of generateBoard(p, createRng(seed))) {
        if (s.floor === 'clean') continue;
        total++;
        if (s.occupant) under++;
      }
    }
    expect(total).toBeGreaterThan(0);
    expect(under / total).toBeGreaterThanOrEqual(0.3);
    expect(under / total).toBeLessThanOrEqual(0.7);
  });
  it('keeps a plain person in every mixed board (levels 1..60, seeds 1..50)', () => {
    for (let level = 1; level <= 60; level++) {
      const p = levelParams(level, 'hard');
      if (p.people < 2) continue;
      for (let seed = 1; seed <= 50; seed++) {
        const board = generateBoard(p, createRng(seed));
        expect(board.some((s) => s.occupant?.kind === 'plain'), `level ${level} seed ${seed}`).toBe(true);
      }
    }
  });
});

describe('generateBoard v2 occupants', () => {
  const count = (b: ReturnType<typeof generateBoard>, kind: string) => b.filter((s) => s.occupant?.kind === kind).length;
  it('places shy, splasher and outOfOrder per params (level 24)', () => {
    const p = levelParams(24, 'hard');
    expect(p.shy).toBeGreaterThan(0);
    expect(p.splasher).toBeGreaterThan(0);
    expect(p.outOfOrder).toBeGreaterThan(0);
    for (let seed = 1; seed <= 200; seed++) {
      const b = generateBoard(p, createRng(seed));
      expect(count(b, 'shy')).toBe(p.shy);
      expect(count(b, 'splasher')).toBe(p.splasher);
      expect(count(b, 'outOfOrder')).toBe(p.outOfOrder);
      expect(count(b, 'smelly')).toBe(p.smelly);
      expect(b.filter((s) => s.occupant).length).toBeLessThanOrEqual(p.urinals - 2);
    }
  });
  it('splasher neighbours are always wet and effects stay within budget (levels 16..60 with splashers)', () => {
    let checked = 0;
    for (let l = 16; l <= 60; l++) {
      const p = levelParams(l, 'hard');
      if (p.splasher === 0) continue;
      for (let seed = 1; seed <= 100; seed++) {
        const b = generateBoard(p, createRng(seed));
        b.forEach((s, i) => {
          if (s.occupant?.kind !== 'splasher') return;
          for (const j of [i - 1, i + 1]) {
            if (!b[j]) continue;
            expect(b[j]!.floor, `level ${l} seed ${seed}`).toBe('wet');
            checked++;
          }
        });
        expect(b.filter((s) => s.floor !== 'clean').length).toBeLessThanOrEqual(p.wet + p.pee);
      }
    }
    expect(checked).toBeGreaterThan(1000);
  });
  it('is valid for levels 1..60 x seeds 1..300 and never recommends an occupied slot', () => {
    for (let level = 1; level <= 60; level++) {
      const p = levelParams(level, 'hard');
      for (let seed = 1; seed <= 300; seed++) {
        const b = generateBoard(p, createRng(seed));
        expect(b).toHaveLength(p.urinals);
        const costs = freeCosts(b);
        expect(costs.length).toBeGreaterThanOrEqual(2);
        expect(Math.max(...costs) - Math.min(...costs)).toBeGreaterThan(1e-9);
        for (const i of bestIndices(b)) expect(b[i]!.occupant).toBeNull();
      }
    }
  });
  it('tapping an outOfOrder slot is occupied with delta 0', () => {
    const b = generateBoard(levelParams(20, 'hard'), createRng(3));
    const i = b.findIndex((s) => s.occupant?.kind === 'outOfOrder');
    expect(i).toBeGreaterThanOrEqual(0);
    const r = evaluatePick(b, i);
    expect(r.kind).toBe('occupied');
    expect(r.delta).toBe(0);
  });
});

describe('generateBoard pairs', () => {
  it('places exactly one adjacent child-gap-parent triple, random side (level 20)', () => {
    const p = levelParams(20, 'hard');
    expect(p.pairs).toBe(1);
    const sides = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const kinds = generateBoard(p, createRng(seed)).map((s) => s.occupant?.kind ?? '-');
      expect(kinds.filter((k) => k === 'gap')).toHaveLength(1);
      expect(kinds.filter((k) => k === 'child')).toHaveLength(1);
      expect(kinds.filter((k) => k === 'parent')).toHaveLength(1);
      const g = kinds.indexOf('gap');
      const triple = `${kinds[g - 1]},${kinds[g + 1]}`;
      expect(['child,parent', 'parent,child']).toContain(triple);
      sides.add(triple);
    }
    expect(sides.size).toBe(2);
  });
  it('has no pair outside hard mode, and a pair in hard mode', () => {
    expect(levelParams(13, 'easy').pairs).toBe(0);
    expect(levelParams(13, 'medium').pairs).toBe(0);
    expect(levelParams(1, 'hard').pairs).toBe(1);
    for (let seed = 1; seed <= 50; seed++) {
      const kinds = generateBoard(levelParams(13, 'medium'), createRng(seed)).map((s) => s.occupant?.kind);
      for (const k of ['gap', 'child', 'parent']) expect(kinds).not.toContain(k);
    }
  });
  it('counts child and parent as exactly 2 of people, gap not counted (L13..40)', () => {
    for (let l = 13; l <= 40; l++) {
      const p = levelParams(l, 'hard');
      if (p.pairs !== 1) continue;
      const b = generateBoard(p, createRng(l));
      const n = (k: string) => b.filter((s) => s.occupant?.kind === k).length;
      expect(n('child') + n('parent')).toBe(2);
      expect(n('gap')).toBe(1);
      expect(b.filter((s) => s.occupant && !['outOfOrder', 'gap'].includes(s.occupant.kind))).toHaveLength(p.people);
    }
  });
  it('costs a free slot next to a child 1 more than next to a parent', () => {
    expect(urinalCost(parseBoard('C _'), 1) - urinalCost(parseBoard('P _'), 1)).toBeCloseTo(1);
  });
});
