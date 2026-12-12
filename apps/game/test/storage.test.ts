import { describe, expect, it } from 'vitest';
import { emptyInventory } from '@pisuar/core';
import { createStorage, STORAGE_KEY } from '../src/storage';

const INV0 = emptyInventory();

const DEFAULT = { balance: 0, records: { easy: 0, medium: 0, hard: 0 }, inventory: INV0, pendingGifts: 0 };

function memBackend(initial?: string | null) {
  const m = new Map<string, string>();
  if (initial != null) m.set(STORAGE_KEY, initial);
  return {
    get: async (k: string) => m.get(k) ?? null,
    set: async (k: string, v: string) => void m.set(k, v),
  };
}

describe('storage', () => {
  it('round-trips', async () => {
    const s = createStorage(memBackend());
    const data = { balance: 120, records: { easy: 3, medium: 2, hard: 1 }, inventory: { ...INV0, hint: 2, mop: 1 }, pendingGifts: 3 };
    await s.save(data);
    expect(await s.load()).toEqual(data);
  });
  it('null -> defaults', async () => {
    expect(await createStorage(memBackend(null)).load()).toEqual(DEFAULT);
  });
  it('broken JSON -> defaults', async () => {
    expect(await createStorage(memBackend('{broken')).load()).toEqual(DEFAULT);
  });
  it('wrong shape -> defaults', async () => {
    for (const raw of ['null', '5', '"x"', '[]']) {
      expect(await createStorage(memBackend(raw)).load()).toEqual(DEFAULT);
    }
  });
  it('negative balance -> 0', async () => {
    const raw = JSON.stringify({ balance: -5, records: { easy: 1, medium: 0, hard: 0 } });
    expect(await createStorage(memBackend(raw)).load()).toEqual({
      balance: 0,
      records: { easy: 1, medium: 0, hard: 0 },
      inventory: INV0,
      pendingGifts: 0,
    });
  });
  it('coerces NaN/negative/float/non-number values', async () => {
    const raw = JSON.stringify({
      balance: 10.9,
      records: { easy: -1, medium: 'x', hard: 4.7 },
    });
    expect(await createStorage(memBackend(raw)).load()).toEqual({
      balance: 10,
      records: { easy: 0, medium: 0, hard: 4 },
      inventory: INV0,
      pendingGifts: 0,
    });
    const nan = '{"balance": null, "records": null}';
    expect(await createStorage(memBackend(nan)).load()).toEqual(DEFAULT);
  });
  it('load swallows backend errors', async () => {
    const s = createStorage({
      get: async () => { throw new Error('boom'); },
      set: async () => {},
    });
    expect(await s.load()).toEqual(DEFAULT);
  });
  it('save never throws', async () => {
    const s = createStorage({
      get: async () => null,
      set: async () => { throw new Error('quota'); },
    });
    await expect(s.save(DEFAULT)).resolves.toBeUndefined();
  });
});

describe('storage v1 migration', () => {
  const V1 = 'pisuar-chooser-save-v1';
  function mem(entries: Record<string, string>) {
    const m = new Map(Object.entries(entries));
    return { m, get: async (k: string) => m.get(k) ?? null, set: async (k: string, v: string) => void m.set(k, v) };
  }
  it('key constants', async () => {
    const mod = await import('../src/storage');
    expect(mod.STORAGE_KEY).toBe('pisuar-chooser-save-v4');
    expect(mod.LEGACY_KEYS).toEqual([V1, 'pisuar-chooser-save-v2', 'pisuar-chooser-save-v3']);
  });
  it('v1 -> keeps balance, zeroes records', async () => {
    const b = mem({ [V1]: JSON.stringify({ balance: 900, records: { easy: 40, medium: 20, hard: 7 } }) });
    expect(await createStorage(b).load()).toEqual({ balance: 900, records: { easy: 0, medium: 0, hard: 0 }, inventory: INV0, pendingGifts: 0 });
  });
  it('current save present -> used as is (ignores v1)', async () => {
    const v2 = { balance: 5, records: { easy: 1, medium: 2, hard: 3 }, inventory: { ...INV0, skip: 4 }, pendingGifts: 0 };
    const b = mem({ [STORAGE_KEY]: JSON.stringify(v2), [V1]: JSON.stringify({ balance: 900, records: {} }) });
    expect(await createStorage(b).load()).toEqual(v2);
  });
  it('garbage v1 -> defaults', async () => {
    expect(await createStorage(mem({ [V1]: '{nope' })).load()).toEqual(DEFAULT);
  });
  it('save writes the current key only', async () => {
    const b = mem({});
    await createStorage(b).save({ balance: 1, records: { easy: 0, medium: 0, hard: 0 }, inventory: INV0, pendingGifts: 0 });
    expect([...b.m.keys()]).toEqual([STORAGE_KEY]);
  });
});

describe('storage v3 (inventory)', () => {
  const V1 = 'pisuar-chooser-save-v1';
  const V2 = 'pisuar-chooser-save-v2';
  function mem(entries: Record<string, string>) {
    const m = new Map(Object.entries(entries));
    return { m, get: async (k: string) => m.get(k) ?? null, set: async (k: string, v: string) => void m.set(k, v) };
  }
  it('v2 -> v3 keeps balance and records, inventory all zeros', async () => {
    const b = mem({ [V2]: JSON.stringify({ balance: 321, records: { easy: 4, medium: 5, hard: 6 } }) });
    expect(await createStorage(b).load()).toEqual({
      balance: 321,
      records: { easy: 4, medium: 5, hard: 6 },
      inventory: INV0,
      pendingGifts: 0,
    });
  });
  it('prefers v2 over v1 when both exist', async () => {
    const b = mem({
      [V1]: JSON.stringify({ balance: 1, records: { easy: 9, medium: 9, hard: 9 } }),
      [V2]: JSON.stringify({ balance: 2, records: { easy: 3, medium: 0, hard: 0 } }),
    });
    expect(await createStorage(b).load()).toEqual({ balance: 2, records: { easy: 3, medium: 0, hard: 0 }, inventory: INV0, pendingGifts: 0 });
  });
  it('sanitizes inventory: negative/garbage/float -> 0 or floored, unknown ids dropped', async () => {
    const raw = JSON.stringify({
      balance: 1,
      records: {},
      inventory: { hint: -3, skip: 'x', pants: 2.9, mop: null, cleaner: 5, bogus: 7 },
    });
    const got = await createStorage(memBackend(raw)).load();
    expect(got.inventory).toEqual({ ...INV0, pants: 2, cleaner: 5 });
    expect(Object.keys(got.inventory).sort()).toEqual(Object.keys(INV0).sort());
  });
  it('non-object inventory -> zeros', async () => {
    for (const inv of [null, 5, 'x', [1, 2]]) {
      const raw = JSON.stringify({ balance: 1, records: {}, inventory: inv });
      expect((await createStorage(memBackend(raw)).load()).inventory).toEqual(INV0);
    }
  });
});

describe('storage v4 (pending gifts)', () => {
  function mem(entries: Record<string, string>) {
    const m = new Map(Object.entries(entries));
    return { m, get: async (k: string) => m.get(k) ?? null, set: async (k: string, v: string) => void m.set(k, v) };
  }
  it('v3 -> v4 keeps balance, records and inventory; pending 0', async () => {
    const v3 = { balance: 77, records: { easy: 1, medium: 2, hard: 3 }, inventory: { ...INV0, hint: 2, mop: 1 } };
    const b = mem({ 'pisuar-chooser-save-v3': JSON.stringify(v3) });
    expect(await createStorage(b).load()).toEqual({ ...v3, pendingGifts: 0 });
  });
  it('prefers v3 over v2', async () => {
    const b = mem({
      'pisuar-chooser-save-v2': JSON.stringify({ balance: 1, records: {} }),
      'pisuar-chooser-save-v3': JSON.stringify({ balance: 9, records: {}, inventory: { skip: 2 } }),
    });
    const got = await createStorage(b).load();
    expect(got.balance).toBe(9);
    expect(got.inventory.skip).toBe(2);
  });
  it('sanitizes pendingGifts', async () => {
    for (const [raw, want] of [[-2, 0], ['x', 0], [2.9, 2], [null, 0], [5, 5]] as const) {
      const got = await createStorage(memBackend(JSON.stringify({ balance: 0, records: {}, pendingGifts: raw }))).load();
      expect(got.pendingGifts).toBe(want);
    }
  });
});
