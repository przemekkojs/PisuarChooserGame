import { describe, expect, it, vi } from 'vitest';
import { applyPrize, buyItem, createGame, createRng, rollGift, emptyInventory, type Difficulty, type PowerUpId, type GameEvent, type GameState } from '@pisuar/core';
import { createSession } from '../src/session';
import type { Saved, Storage } from '../src/storage';
import type { PlatformServices } from '../src/ports';

const ZERO: Saved = { balance: 0, records: { easy: 0, medium: 0, hard: 0 }, inventory: emptyInventory(), pendingGifts: 0 };

function fakeStorage(initial: Saved = ZERO, delays: number[] = []) {
  let stored: Saved = structuredClone(initial);
  const saves: Saved[] = [];
  let inFlight = 0;
  let maxInFlight = 0;
  let call = 0;
  const storage: Storage = {
    load: async () => structuredClone(stored),
    save: async (s) => {
      const delay = delays[call++] ?? 0;
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, delay));
      stored = structuredClone(s);
      saves.push(structuredClone(s));
      inFlight -= 1;
    },
  };
  return {
    storage,
    saves,
    get stored() {
      return stored;
    },
    get maxInFlight() {
      return maxInFlight;
    },
  };
}

function fakePlatform(reject = false) {
  const submitHighestLevel = vi.fn((_d: Difficulty, _l: number) =>
    reject ? Promise.reject(new Error('offline')) : Promise.resolve(),
  );
  const platform: PlatformServices = { submitHighestLevel };
  return { platform, submitHighestLevel };
}

/** A real state snapshot with the given balance (other fields do not matter here). */
function stateWith(balance: number, difficulty: Difficulty = 'easy'): GameState {
  const g = createGame({ seed: 1, balance, records: ZERO.records, inventory: emptyInventory() });
  g.dispatch({ type: 'startGame', difficulty });
  return { ...g.state };
}

const ev = {
  best: { type: 'PickedBest', best: [0] } as GameEvent,
  perk: { type: 'Bought', id: 'pants', price: 10 } as GameEvent,
  record: (difficulty: Difficulty, level: number): GameEvent => ({
    type: 'NewRecord',
    difficulty,
    level,
  }),
};

describe('session', () => {
  it('init loads the saved balance and records into newGame', async () => {
    const st = fakeStorage({ ...ZERO, balance: 50, records: { easy: 3, medium: 7, hard: 1 } });
    const s = createSession({ storage: st.storage, platform: fakePlatform().platform, seed: () => 42 });
    await s.init();
    const game = s.newGame('medium');
    expect(game.state.phase).toBe('DOOR_CLOSED');
    expect(game.state.difficulty).toBe('medium');
    expect(game.state.balance).toBe(50);
    expect(game.state.record).toBe(7);
    expect(s.getBalance()).toBe(50);
    expect(s.getRecords()).toEqual({ easy: 3, medium: 7, hard: 1 });
  });

  it('persists and submits a NewRecord once', async () => {
    const st = fakeStorage({ ...ZERO, balance: 5, records: { easy: 0, medium: 7, hard: 0 } });
    const p = fakePlatform();
    const s = createSession({ storage: st.storage, platform: p.platform, seed: () => 1 });
    await s.init();
    await s.onEvents('medium', stateWith(5, 'medium'), [ev.record('medium', 8)]);
    expect(st.saves).toHaveLength(1);
    expect(st.stored.records).toEqual({ easy: 0, medium: 8, hard: 0 });
    expect(p.submitHighestLevel).toHaveBeenCalledTimes(1);
    expect(p.submitHighestLevel).toHaveBeenCalledWith('medium', 8);
    expect(s.getRecords().medium).toBe(8);
  });

  it('does not persist or submit an equal or lower record', async () => {
    const st = fakeStorage({ ...ZERO, balance: 5, records: { easy: 0, medium: 7, hard: 0 } });
    const p = fakePlatform();
    const s = createSession({ storage: st.storage, platform: p.platform, seed: () => 1 });
    await s.init();
    await s.onEvents('medium', stateWith(5, 'medium'), [ev.record('medium', 7)]);
    await s.onEvents('medium', stateWith(5, 'medium'), [ev.record('medium', 3)]);
    expect(p.submitHighestLevel).not.toHaveBeenCalled();
    expect(st.stored.records.medium).toBe(7);
    expect(s.getRecords().medium).toBe(7);
  });

  it('saves the balance after PickedBest and Bought', async () => {
    const st = fakeStorage();
    const s = createSession({ storage: st.storage, platform: fakePlatform().platform, seed: () => 1 });
    await s.init();
    await s.onEvents('easy', stateWith(70), [ev.best]);
    expect(st.stored.balance).toBe(70);
    await s.onEvents('easy', stateWith(20), [ev.perk]);
    expect(st.stored.balance).toBe(20);
    expect(s.getBalance()).toBe(20);
    expect(s.newGame('easy').state.balance).toBe(20);
  });

  it('does not save for events that cannot change balance or record', async () => {
    const st = fakeStorage();
    const s = createSession({ storage: st.storage, platform: fakePlatform().platform, seed: () => 1 });
    await s.init();
    await s.onEvents('easy', stateWith(0), [{ type: 'TimedOut' }, { type: 'DoorOpening' }]);
    expect(st.saves).toHaveLength(0);
  });

  it('ignores RunEnded, Paused and Resumed: no save, balance unchanged', async () => {
    const st = fakeStorage({ ...ZERO, balance: 40 });
    const s = createSession({ storage: st.storage, platform: fakePlatform().platform, seed: () => 1 });
    await s.init();
    await expect(
      s.onEvents('easy', stateWith(999), [{ type: 'Paused' }, { type: 'Resumed' }, { type: 'RunEnded' }]),
    ).resolves.toBeUndefined();
    expect(st.saves).toHaveLength(0);
    expect(s.getBalance()).toBe(40);
  });

  it('tolerates a rejected submit and keeps the local save', async () => {
    const st = fakeStorage();
    const p = fakePlatform(true);
    const s = createSession({ storage: st.storage, platform: p.platform, seed: () => 1 });
    await s.init();
    await expect(
      s.onEvents('hard', stateWith(15, 'hard'), [ev.best, ev.record('hard', 1)]),
    ).resolves.toBeUndefined();
    expect(p.submitHighestLevel).toHaveBeenCalledWith('hard', 1);
    expect(st.stored).toEqual({ ...ZERO, balance: 15, records: { easy: 0, medium: 0, hard: 1 } });
    expect(s.newGame('hard').state.record).toBe(1);
  });

  it('tolerates a synchronously throwing submit', async () => {
    const st = fakeStorage();
    const platform: PlatformServices = {
      submitHighestLevel: () => {
        throw new Error('boom');
      },
    };
    const s = createSession({ storage: st.storage, platform, seed: () => 1 });
    await s.init();
    await expect(s.onEvents('easy', stateWith(0), [ev.record('easy', 2)])).resolves.toBeUndefined();
    expect(st.stored.records.easy).toBe(2);
  });

  it('serializes concurrent saves; the final saved state is the latest one', async () => {
    // The first save is the slowest: without a queue it would land last.
    const st = fakeStorage(ZERO, [30, 10, 0]);
    const s = createSession({ storage: st.storage, platform: fakePlatform().platform, seed: () => 1 });
    await s.init();
    await Promise.all([
      s.onEvents('easy', stateWith(10), [ev.best]),
      s.onEvents('easy', stateWith(20), [ev.best, ev.record('easy', 1)]),
      s.onEvents('easy', stateWith(30), [ev.best, ev.record('easy', 2)]),
    ]);
    expect(st.maxInFlight).toBe(1);
    expect(st.saves.map((x) => x.balance)).toEqual([10, 20, 30]);
    expect(st.stored).toEqual({ ...ZERO, balance: 30, records: { easy: 2, medium: 0, hard: 0 } });
  });
});

describe('session inventory', () => {
  const withInv = (inv: Partial<Record<PowerUpId, number>>, balance = 0): Saved => ({
    ...ZERO,
    balance,
    inventory: { ...emptyInventory(), ...inv },
  });
  function stateInv(balance: number, inv: Partial<Record<PowerUpId, number>>): GameState {
    return { ...stateWith(balance), inventory: { ...emptyInventory(), ...inv } };
  }

  it('newGame receives the saved inventory', async () => {
    const st = fakeStorage(withInv({ hint: 2, mop: 1 }));
    const s = createSession({ storage: st.storage, platform: fakePlatform().platform, seed: () => 1 });
    await s.init();
    expect(s.newGame('easy').state.inventory).toEqual({ ...emptyInventory(), hint: 2, mop: 1 });
    expect(s.getInventory()).toEqual({ ...emptyInventory(), hint: 2, mop: 1 });
  });

  it('saves balance and inventory right after Bought, PowerUpUsed and Continued', async () => {
    const st = fakeStorage(withInv({ hint: 1 }, 100));
    const s = createSession({ storage: st.storage, platform: fakePlatform().platform, seed: () => 1 });
    await s.init();
    await s.onEvents('easy', stateInv(90, { hint: 2 }), [{ type: 'Bought', id: 'hint', price: 10 } as GameEvent]);
    expect(st.stored).toEqual(withInv({ hint: 2 }, 90));
    await s.onEvents('easy', stateInv(90, { hint: 1 }), [{ type: 'PowerUpUsed', id: 'hint' } as GameEvent]);
    expect(st.stored.inventory.hint).toBe(1);
    await s.onEvents('easy', stateInv(40, { hint: 1 }), [{ type: 'Continued' } as GameEvent]);
    expect(st.stored.balance).toBe(40);
    expect(st.saves).toHaveLength(3);
    expect(s.getInventory().hint).toBe(1);
    expect(s.newGame('easy').state.inventory.hint).toBe(1);
  });

  it('getInventory returns a copy', async () => {
    const st = fakeStorage(withInv({ skip: 3 }));
    const s = createSession({ storage: st.storage, platform: fakePlatform().platform, seed: () => 1 });
    await s.init();
    s.getInventory().skip = 99;
    expect(s.getInventory().skip).toBe(3);
  });

  it('buy from the menu uses the menu price and saves', async () => {
    const st = fakeStorage(withInv({}, 1000));
    const s = createSession({ storage: st.storage, platform: fakePlatform().platform, seed: () => 1 });
    await s.init();
    const expected = buyItem(emptyInventory(), 1000, 'hint', false);
    const r = await s.buy('hint');
    expect(r).toEqual(expected);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(s.getBalance()).toBe(r.balance);
    expect(s.getInventory()).toEqual(r.inventory);
    expect(st.stored).toEqual({ ...ZERO, balance: r.balance, inventory: r.inventory });
  });

  it('buy denial changes nothing and does not save', async () => {
    const st = fakeStorage(withInv({ mop: 1 }, 0));
    const s = createSession({ storage: st.storage, platform: fakePlatform().platform, seed: () => 1 });
    await s.init();
    const r = await s.buy('hint');
    expect(r.ok).toBe(false);
    expect(r.price).toBeGreaterThan(0);
    expect(st.saves).toHaveLength(0);
    expect(s.getInventory().mop).toBe(1);
    expect(s.getBalance()).toBe(0);
  });
});

describe('session gifts', () => {
  const mk = (saved: Saved, seed = 7) => {
    const st = fakeStorage(saved);
    const s = createSession({ storage: st.storage, platform: fakePlatform().platform, seed: () => seed });
    return { st, s };
  };
  const won = { type: 'GiftWon', total: 1 } as GameEvent;

  it('GiftWon increments pending and saves immediately', async () => {
    const { st, s } = mk({ ...ZERO });
    await s.init();
    await s.onEvents('easy', stateWith(0), [won]);
    expect(s.getPendingGifts()).toBe(1);
    expect(st.stored.pendingGifts).toBe(1);
    await s.onEvents('easy', stateWith(0), [won]);
    expect(st.stored.pendingGifts).toBe(2);
  });

  it('in-run mystery box purchase adds a pending box', async () => {
    const { st, s } = mk({ ...ZERO, balance: 500 });
    await s.init();
    await s.onEvents('easy', stateWith(250), [{ type: 'Bought', id: 'mysteryBox', price: 375 } as GameEvent]);
    expect(st.stored.pendingGifts).toBe(1);
    expect(st.stored.balance).toBe(250);
  });

  it('kill before open: reload keeps pending boxes', async () => {
    const a = mk({ ...ZERO });
    await a.s.init();
    await a.s.onEvents('easy', stateWith(0), [won]);
    const b = mk(a.st.stored);
    await b.s.init();
    expect(b.s.getPendingGifts()).toBe(1);
  });

  it('openGifts rolls with the core seeded roll, credits once, saves once', async () => {
    const { st, s } = mk({ ...ZERO, balance: 10, pendingGifts: 2 }, 7);
    await s.init();
    const rng = createRng(7);
    const exp = [rollGift(rng), rollGift(rng)];
    let inv = emptyInventory();
    let bal = 10;
    for (const p of exp) ({ inventory: inv, balance: bal } = applyPrize(inv, bal, p));
    const before = st.saves.length;
    const got = await s.openGifts();
    expect(got).toEqual(exp);
    expect(s.getPendingGifts()).toBe(0);
    expect(s.getBalance()).toBe(bal);
    expect(s.getInventory()).toEqual(inv);
    expect(st.saves.length - before).toBe(1);
    expect(st.stored).toEqual({ ...ZERO, balance: bal, inventory: inv, pendingGifts: 0 });
    expect(await s.openGifts()).toEqual([]);
    expect(st.saves.length - before).toBe(1);
  });

  it('openGifts and buyMysteryBox still resolve with the prizes when the save rejects', async () => {
    const failing: Storage = {
      load: async () => ({ ...ZERO, balance: 1000, pendingGifts: 3 }),
      save: () => Promise.reject(new Error('disk full')),
    };
    const s = createSession({ storage: failing, platform: fakePlatform().platform, seed: () => 7 });
    await s.init();
    const rng = createRng(7);
    const exp = [rollGift(rng), rollGift(rng), rollGift(rng)];
    await expect(s.openGifts()).resolves.toEqual(exp);
    expect(s.getPendingGifts()).toBe(0);
    await expect(s.buyMysteryBox()).resolves.toEqual(rollGift(createRng(7)));
  });

  it('openGifts with 0 pending returns [] and does not save', async () => {
    const { st, s } = mk({ ...ZERO });
    await s.init();
    expect(await s.openGifts()).toEqual([]);
    expect(st.saves).toHaveLength(0);
  });

  it('buyMysteryBox charges the menu price, rolls, applies, saves', async () => {
    const { st, s } = mk({ ...ZERO, balance: 1000 }, 3);
    await s.init();
    const prize = rollGift(createRng(3));
    const exp = applyPrize(emptyInventory(), 750, prize);
    expect(await s.buyMysteryBox()).toEqual(prize);
    expect(s.getBalance()).toBe(exp.balance);
    expect(s.getInventory()).toEqual(exp.inventory);
    expect(st.stored.balance).toBe(exp.balance);
    expect(st.stored.pendingGifts).toBe(0);
  });

  it('buyMysteryBox without coins returns null, no charge, no box, no save', async () => {
    const { st, s } = mk({ ...ZERO, balance: 249 });
    await s.init();
    expect(await s.buyMysteryBox()).toBeNull();
    expect(s.getBalance()).toBe(249);
    expect(s.getPendingGifts()).toBe(0);
    expect(st.saves).toHaveLength(0);
  });
});
