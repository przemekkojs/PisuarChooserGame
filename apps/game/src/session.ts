import {
  applyPrize,
  buyItem,
  createGame,
  createRng,
  emptyInventory,
  type Difficulty,
  type Game,
  type GameEvent,
  type GameState,
  type GiftPrize,
  type Inventory,
  type ShopItemId,
  rollGift,
} from '@pisuar/core';
import type { Saved, Storage } from './storage';
import type { PlatformServices } from './ports';

/**
 * Glue between a run (core `Game`) and persistence/platform. Phaser-free so it
 * can be unit-tested. The balance, per-difficulty records and power-up
 * inventory are saved; a run itself is never persisted.
 */
export interface Session {
  /** Loads the saved balance and records. */
  init(): Promise<void>;
  /** A fresh run on `d`, already started (DOOR_CLOSED). */
  newGame(d: Difficulty): Game;
  /**
   * Reacts to one batch of events of a run on `d`; `state` is the run's state
   * after those events. The in-memory copy is updated synchronously; the
   * returned promise settles when this batch's save (and submit) is done.
   * Never rejects.
   */
  onEvents(d: Difficulty, state: Readonly<GameState>, events: GameEvent[]): Promise<void>;
  getBalance(): number;
  getRecords(): Record<Difficulty, number>;
  /** A copy of the saved power-up inventory. */
  getInventory(): Inventory;
  /**
   * Menu purchase (no run in progress, menu price). On success the new balance
   * and inventory are saved before the promise settles. Never rejects.
   */
  buy(id: ShopItemId): Promise<BuyResult>;
  /** Saved mystery boxes not yet opened. */
  getPendingGifts(): number;
  /**
   * Opens every pending box (core seeded roll), credits the prizes once and
   * saves once. Returns the prizes in order; [] when none are pending.
   * Never rejects: a failed save is swallowed (the prizes are still credited in memory).
   */
  openGifts(): Promise<GiftPrize[]>;
  /** Menu shop: pays the menu price and opens one box now; null when it cannot be afforded. Never rejects. */
  buyMysteryBox(): Promise<GiftPrize | null>;
}

export type BuyResult = ReturnType<typeof buyItem>;

export interface SessionDeps {
  storage: Storage;
  platform: PlatformServices;
  seed: () => number;
}

/** Events after which the balance or inventory may differ from the saved one. */
const SAVE_EVENTS = new Set<GameEvent['type']>([
  'PickedBest',
  'PickedWorse',
  'Bought',
  'PowerUpUsed',
  'Continued',
]);

export function createSession(deps: SessionDeps): Session {
  let saved: Saved = {
    balance: 0,
    records: { easy: 0, medium: 0, hard: 0 },
    inventory: emptyInventory(),
    pendingGifts: 0,
  };
  /** Tail of the write queue: saves run one at a time, in call order. */
  let queue: Promise<void> = Promise.resolve();

  const snapshot = (): Saved => ({
    balance: saved.balance,
    records: { ...saved.records },
    inventory: { ...saved.inventory },
    pendingGifts: saved.pendingGifts,
  });

  function enqueueSave(): Promise<void> {
    const data = snapshot();
    queue = queue
      .then(() => deps.storage.save(data))
      .catch(() => {
        // storage already swallows errors; this keeps the queue alive regardless
      });
    return queue;
  }

  async function submit(d: Difficulty, level: number): Promise<void> {
    try {
      await deps.platform.submitHighestLevel(d, level);
    } catch {
      // leaderboard is best-effort; the local record is already saved
    }
  }

  return {
    async init() {
      saved = await deps.storage.load();
    },

    newGame(d) {
      const game = createGame({
        seed: deps.seed(),
        balance: saved.balance,
        records: { ...saved.records },
        inventory: { ...saved.inventory },
      });
      game.dispatch({ type: 'startGame', difficulty: d });
      return game;
    },

    onEvents(d, state, events) {
      let dirty = false;
      let recordLevel: number | null = null;
      for (const ev of events) {
        if (SAVE_EVENTS.has(ev.type)) dirty = true;
        if (ev.type === 'GiftWon' || (ev.type === 'Bought' && ev.id === 'mysteryBox')) {
          saved.pendingGifts += 1;
          dirty = true;
        }
        if (ev.type === 'NewRecord' && ev.level > saved.records[d]) {
          saved.records[d] = ev.level;
          recordLevel = ev.level;
          dirty = true;
        }
      }
      if (!dirty) return Promise.resolve();
      saved.balance = Math.max(0, state.balance);
      saved.inventory = { ...state.inventory };
      const work = [enqueueSave()];
      if (recordLevel !== null) work.push(submit(d, recordLevel));
      return Promise.all(work).then(() => undefined);
    },

    getBalance: () => saved.balance,
    getRecords: () => ({ ...saved.records }),
    getInventory: () => ({ ...saved.inventory }),

    async buy(id) {
      const r = buyItem(saved.inventory, saved.balance, id, false);
      if (!r.ok) return r;
      saved.balance = r.balance;
      saved.inventory = { ...r.inventory };
      await enqueueSave();
      return r;
    },

    getPendingGifts: () => saved.pendingGifts,

    async openGifts() {
      if (saved.pendingGifts <= 0) return [];
      const rng = createRng(deps.seed());
      const prizes: GiftPrize[] = [];
      let { inventory, balance } = saved;
      for (let i = 0; i < saved.pendingGifts; i++) {
        const p = rollGift(rng);
        prizes.push(p);
        ({ inventory, balance } = applyPrize(inventory, balance, p));
      }
      saved.inventory = inventory;
      saved.balance = balance;
      saved.pendingGifts = 0;
      await enqueueSave();
      return prizes;
    },

    async buyMysteryBox() {
      const r = buyItem(saved.inventory, saved.balance, 'mysteryBox', false);
      if (!r.ok) return null;
      const prize = rollGift(createRng(deps.seed()));
      const applied = applyPrize(r.inventory, r.balance, prize);
      saved.balance = applied.balance;
      saved.inventory = applied.inventory;
      await enqueueSave();
      return prize;
    },
  };
}
