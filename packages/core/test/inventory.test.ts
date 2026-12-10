import { describe, it, expect } from 'vitest';
import { emptyInventory, buyItem } from '../src/inventory';
import { POWER_UP_IDS } from '../src/economy';

describe('inventory', () => {
  it('starts empty for every power-up', () => {
    const inv = emptyInventory();
    for (const id of POWER_UP_IDS) expect(inv[id]).toBe(0);
  });
  it('buys a single item', () => {
    const r = buyItem(emptyInventory(), 100, 'hint', false);
    expect(r).toMatchObject({ ok: true, balance: 50, price: 50 });
    if (r.ok) expect(r.inventory.hint).toBe(1);
  });
  it('applies the in-run markup', () => {
    const r = buyItem(emptyInventory(), 100, 'hint', true);
    expect(r).toMatchObject({ ok: true, balance: 25, price: 75 });
  });
  it('denies when the balance is short and does not mutate', () => {
    const inv = emptyInventory();
    expect(buyItem(inv, 49, 'hint', false)).toEqual({ ok: false, price: 50 });
    expect(inv.hint).toBe(0);
  });
  it('starter adds skip, pants, freeze1, hint for 700', () => {
    const r = buyItem(emptyInventory(), 700, 'starter', false);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.balance).toBe(0);
    expect(r.price).toBe(700);
    const { skip, pants, freeze1, hint, freeze2, mop } = r.inventory;
    expect([skip, pants, freeze1, hint, freeze2, mop]).toEqual([1, 1, 1, 1, 0, 0]);
  });
});
