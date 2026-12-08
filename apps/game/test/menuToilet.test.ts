import { describe, expect, it } from 'vitest';
import type { Board, DynamicKind } from '@pisuar/core';
import { MENU_STEP_MAX_MS, MENU_STEP_MIN_MS, createMenuToilet, nextMenuDelayMs } from '../src/scene/menuToilet';
import type { MenuChange } from '../src/scene/menuToilet';

interface Run {
  initialLength: number;
  changes: { change: MenuChange; before: Board }[];
  occupancy: number[];
}

function simulate(seed: number, steps = 500): Run {
  const toilet = createMenuToilet(seed);
  const initialLength = toilet.board.length;
  const changes: Run['changes'] = [];
  const occupancy: number[] = [];
  for (let i = 0; i < steps; i++) {
    const before = toilet.board;
    const change = toilet.step();
    if (change) changes.push({ change, before });
    const b = toilet.board;
    occupancy.push(b.filter((s) => s.occupant && s.occupant.kind !== 'gap' && s.occupant.kind !== 'outOfOrder').length / b.length);
  }
  return { initialLength, changes, occupancy };
}

const SEEDS = [1, 2, 3, 4, 5];

describe('menuToilet', () => {
  it('has a usable board that keeps its length', () => {
    for (const seed of SEEDS) {
      const run = simulate(seed);
      expect(run.initialLength).toBeGreaterThanOrEqual(6);
      expect(run.changes.length).toBeGreaterThan(50);
      for (const { change } of run.changes) expect(change.board).toHaveLength(run.initialLength);
    }
  });

  it('keeps average occupancy between 15% and 85%', () => {
    for (const seed of SEEDS) {
      const { occupancy } = simulate(seed);
      const avg = occupancy.reduce((a, b) => a + b, 0) / occupancy.length;
      expect(avg).toBeGreaterThanOrEqual(0.15);
      expect(avg).toBeLessThanOrEqual(0.85);
    }
  });

  it('only lets plain or smelly people leave', () => {
    for (const seed of SEEDS) {
      for (const { change, before } of simulate(seed).changes) {
        if (change.kind !== 'leave') continue;
        expect(['plain', 'smelly']).toContain(before[change.index]!.occupant?.kind);
      }
    }
  });

  it('only lets people arrive at free slots', () => {
    for (const seed of SEEDS) {
      for (const { change, before } of simulate(seed).changes) {
        if (change.kind !== 'arrive') continue;
        expect(before[change.index]!.occupant).toBeNull();
      }
    }
  });

  it('produces every kind of change', () => {
    const kinds = new Set<DynamicKind>();
    for (const seed of SEEDS) for (const { change } of simulate(seed).changes) kinds.add(change.kind);
    expect(kinds).toEqual(new Set(['arrive', 'leave', 'mop']));
  });

  it('is deterministic per seed', () => {
    const seq = (seed: number) => simulate(seed).changes.map(({ change }) => [change.kind, change.index]);
    expect(seq(7)).toEqual(seq(7));
    expect(seq(7)).not.toEqual(seq(8));
  });

  it('maps a random number onto the step delay range', () => {
    expect(MENU_STEP_MIN_MS).toBe(2000);
    expect(MENU_STEP_MAX_MS).toBe(4000);
    expect(nextMenuDelayMs(0)).toBe(2000);
    expect(nextMenuDelayMs(1)).toBe(4000);
    expect(nextMenuDelayMs(0.5)).toBe(3000);
  });

  it('never stalls and mops only free clean slots', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const toilet = createMenuToilet(seed);
      const length = toilet.board.length;
      let nulls = 0;
      for (let i = 0; i < 300; i++) {
        const before = toilet.board;
        const change = toilet.step();
        if (!change) {
          nulls++;
          expect(nulls).toBeLessThanOrEqual(3);
          continue;
        }
        nulls = 0;
        expect(change.board).toHaveLength(length);
        if (change.kind === 'mop') {
          expect(before[change.index]).toEqual({ floor: 'clean', occupant: null });
        }
      }
    }
  });
});
