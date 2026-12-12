import { POWER_UP_IDS, SHOP, shopPrice } from './economy';
import type { PowerUpId, ShopItemId } from './economy';

export type Inventory = Record<PowerUpId, number>;

export function emptyInventory(): Inventory {
  return Object.fromEntries(POWER_UP_IDS.map((id) => [id, 0])) as Inventory;
}

/** Pure purchase: returns a new inventory and balance, or a denial with the price. */
export function buyItem(
  inv: Inventory,
  balance: number,
  id: ShopItemId,
  inRun: boolean,
): { ok: true; inventory: Inventory; balance: number; price: number } | { ok: false; price: number } {
  const price = shopPrice(id, inRun);
  const item = SHOP.find((i) => i.id === id);
  if (!item || balance < price) return { ok: false, price };
  const inventory = { ...inv };
  for (const [p, n] of Object.entries(item.contents)) inventory[p as PowerUpId] += n ?? 0;
  return { ok: true, inventory, balance: balance - price, price };
}
