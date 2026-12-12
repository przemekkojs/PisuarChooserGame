import { POWER_UP_IDS } from './economy';
import type { PowerUpId } from './economy';
import type { Inventory } from './inventory';
import type { Rng } from './rng';

/** One mystery box per this many solved boards. */
export const GIFT_EVERY = 10;

export type GiftPrize =
  | { kind: 'coins'; amount: 100 | 200 | 300 | 400 | 500 }
  | { kind: 'powerUp'; id: PowerUpId };

const COIN_ODDS: readonly (readonly [100 | 200 | 300 | 400 | 500, number])[] = [
  [100, 0.35], [200, 0.25], [300, 0.15], [400, 0.08], [500, 0.04],
];
const PRIZE_POWER_UPS: readonly PowerUpId[] = POWER_UP_IDS.filter((id) => id !== 'pants' && id !== 'skip');

/** Pure seeded prize roll: coins 100-500 (35/25/15/8/4 %), else a power-up (13 %). */
export function rollGift(rng: Rng): GiftPrize {
  let r = rng.next();
  for (const [amount, p] of COIN_ODDS) {
    if (r < p) return { kind: 'coins', amount };
    r -= p;
  }
  return { kind: 'powerUp', id: PRIZE_POWER_UPS[rng.int(0, PRIZE_POWER_UPS.length - 1)]! };
}

export function applyPrize(
  inv: Inventory,
  balance: number,
  p: GiftPrize,
): { inventory: Inventory; balance: number } {
  if (p.kind === 'coins') return { inventory: { ...inv }, balance: balance + p.amount };
  return { inventory: { ...inv, [p.id]: inv[p.id] + 1 }, balance };
}
