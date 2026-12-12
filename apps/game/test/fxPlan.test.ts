import { describe, expect, it } from 'vitest';
import type { Board } from '@pisuar/core';
import { MAX_PARTICLES, planEmitters, stinkDrift } from '../src/scene/fxPlan';

describe('fxPlan', () => {
  it('plans emitters', () => {
    const board: Board = [
      { floor: 'wet', occupant: null },
      { floor: 'pee', occupant: null },
      { floor: 'clean', occupant: { kind: 'smelly' } },
    ];
    expect(planEmitters(board)).toEqual([
      { kind: 'drip', slot: 0 },
      { kind: 'stink', slot: 1 },
      { kind: 'flies', slot: 2 },
      { kind: 'stink', slot: 2 },
    ]);
    expect(planEmitters([{ floor: 'clean', occupant: null }])).toEqual([]);
  });
  it('nose plugs drop the smell (stink and flies), drips stay', () => {
    const board: Board = [
      { floor: 'wet', occupant: null },
      { floor: 'pee', occupant: null },
      { floor: 'clean', occupant: { kind: 'smelly' } },
    ];
    expect(planEmitters(board, { plugs: true })).toEqual([{ kind: 'drip', slot: 0 }]);
  });
  it('drifts stink to neighbours', () => {
    expect(stinkDrift(0, 1, 0.9)).toEqual({ toSlot: null, dx: 0 });
    const a = stinkDrift(0, 3, 0.1);
    expect(a.toSlot).not.toBe(-1);
    expect(a.toSlot === null || a.toSlot === 1).toBe(true);
    expect([0, 2]).toContain(stinkDrift(1, 3, 0.1).toSlot);
    expect(stinkDrift(2, 3, 0.9).toSlot).toBe(1);
  });
  it('caps particles', () => {
    expect(MAX_PARTICLES).toBe(40);
  });
});
