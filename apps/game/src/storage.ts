import { emptyInventory, POWER_UP_IDS, type Difficulty, type Inventory } from '@pisuar/core';

export const STORAGE_KEY = 'pisuar-chooser-save-v4';
/** Older save keys, oldest first. On bump, append the previous STORAGE_KEY here. */
const RECORDS_RESET_KEY = 'pisuar-chooser-save-v1';
export const LEGACY_KEYS: readonly string[] = ['pisuar-chooser-save-v1', 'pisuar-chooser-save-v2', 'pisuar-chooser-save-v3'];

export interface Saved {
  balance: number;
  records: Record<Difficulty, number>;
  inventory: Inventory;
  /** Mystery boxes won or bought in a run and not yet opened. */
  pendingGifts: number;
}

export interface Storage {
  load(): Promise<Saved>;
  save(s: Saved): Promise<void>;
}

export interface StorageBackend {
  get(k: string): Promise<string | null>;
  set(k: string, v: string): Promise<void>;
}

const nonNegInt = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

function defaults(): Saved {
  return { balance: 0, records: { easy: 0, medium: 0, hard: 0 }, inventory: emptyInventory(), pendingGifts: 0 };
}

/** Known ids only, each a non-negative integer; v1/v2 saves (no inventory) yield zeros. */
function coerceInventory(raw: unknown): Inventory {
  const inv = emptyInventory();
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return inv;
  const o = raw as Record<string, unknown>;
  for (const id of POWER_UP_IDS) inv[id] = nonNegInt(o[id]);
  return inv;
}

function coerce(raw: unknown): Saved {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return defaults();
  const o = raw as Record<string, unknown>;
  const r =
    typeof o.records === 'object' && o.records !== null
      ? (o.records as Record<string, unknown>)
      : {};
  return {
    balance: nonNegInt(o.balance),
    records: { easy: nonNegInt(r.easy), medium: nonNegInt(r.medium), hard: nonNegInt(r.hard) },
    inventory: coerceInventory(o.inventory),
    pendingGifts: nonNegInt(o.pendingGifts),
  };
}

export function createStorage(backend: StorageBackend): Storage {
  return {
    async load() {
      try {
        const raw = await backend.get(STORAGE_KEY);
        if (raw !== null) return coerce(JSON.parse(raw));
        // Migrate from the newest legacy save present.
        for (let i = LEGACY_KEYS.length - 1; i >= 0; i--) {
          const key = LEGACY_KEYS[i]!;
          const old = await backend.get(key);
          if (old === null) continue;
          const saved = coerce(JSON.parse(old));
          // v1 records predate per-mode difficulty, so they are not comparable.
          return key === RECORDS_RESET_KEY ? { ...saved, records: defaults().records } : saved;
        }
        return defaults();
      } catch {
        return defaults();
      }
    },
    async save(s) {
      try {
        await backend.set(STORAGE_KEY, JSON.stringify(s));
      } catch {
        // persistence is best-effort; never break the game
      }
    },
  };
}

export function localStorageBackend(): StorageBackend {
  return {
    async get(k) {
      try {
        return globalThis.localStorage.getItem(k);
      } catch {
        return null;
      }
    },
    async set(k, v) {
      try {
        globalThis.localStorage.setItem(k, v);
      } catch {
        // ignore (private mode / quota)
      }
    },
  };
}
