import {
  buyItem,
  createGame,
  emptyInventory,
  type Difficulty,
  type Game,
  type GameEvent,
  type GameState,
  type Inventory,
  type ShopItemId,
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
  };
  /** Tail of the write queue: saves run one at a time, in call order. */
  let queue: Promise<void> = Promise.resolve();

  const snapshot = (): Saved => ({
    balance: saved.balance,
    records: { ...saved.records },
    inventory: { ...saved.inventory },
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
  };
}
