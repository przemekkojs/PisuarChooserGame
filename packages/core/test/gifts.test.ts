import { describe, it, expect } from 'vitest';
import { GIFT_EVERY, rollGift, applyPrize } from '../src/gifts';
import type { GiftPrize } from '../src/gifts';
import { createRng } from '../src/rng';
import { emptyInventory } from '../src/inventory';

describe('rollGift', () => {
  it('is deterministic for a seed', () => {
    const a = createRng(7), b = createRng(7);
    for (let i = 0; i < 50; i++) expect(rollGift(a)).toEqual(rollGift(b));
  });
  it('matches the odds within 1% over 100k rolls', () => {
    const rng = createRng(12345);
    const N = 100000;
    const c = new Map<string, number>();
    const ups = new Map<string, number>();
    for (let i = 0; i < N; i++) {
      const p = rollGift(rng);
      const k = p.kind === 'coins' ? String(p.amount) : 'powerUp';
      c.set(k, (c.get(k) ?? 0) + 1);
      if (p.kind === 'powerUp') ups.set(p.id, (ups.get(p.id) ?? 0) + 1);
    }
    const expected: Record<string, number> = { '100': 0.35, '200': 0.25, '300': 0.15, '400': 0.08, '500': 0.04, powerUp: 0.13 };
    for (const [k, p] of Object.entries(expected)) expect(Math.abs((c.get(k) ?? 0) / N - p)).toBeLessThan(0.01);
    expect([...ups.keys()].sort()).toEqual(['cleaner', 'freeze1', 'freeze2', 'freeze3', 'hint', 'mop', 'plugs']);
  });
  it('GIFT_EVERY is 10', () => expect(GIFT_EVERY).toBe(10));
});

describe('applyPrize', () => {
  it('adds coins', () => {
    const inv = emptyInventory();
    const r = applyPrize(inv, 50, { kind: 'coins', amount: 300 });
    expect(r.balance).toBe(350);
    expect(r.inventory).toEqual(inv);
  });
  it('adds one power-up', () => {
    const p: GiftPrize = { kind: 'powerUp', id: 'mop' };
    const inv = emptyInventory();
    const r = applyPrize(inv, 50, p);
    expect(r.balance).toBe(50);
    expect(r.inventory.mop).toBe(1);
    expect(inv.mop).toBe(0);
  });
});
