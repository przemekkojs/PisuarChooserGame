export type PowerUpId =
  | 'hint' | 'skip' | 'pants' | 'freeze1' | 'freeze2' | 'freeze3' | 'plugs' | 'mop' | 'cleaner';

export const POWER_UP_IDS: readonly PowerUpId[] = [
  'hint', 'skip', 'pants', 'freeze1', 'freeze2', 'freeze3', 'plugs', 'mop', 'cleaner',
];

/** mysteryBox has no inventory slot: buying it only pays; the session rolls the prize. */
export type ShopItemId = PowerUpId | 'starter' | 'mysteryBox';

export interface ShopItem {
  id: ShopItemId;
  price: number;
  contents: Partial<Record<PowerUpId, number>>;
}

const PRICES: Record<ShopItemId, number> = {
  hint: 50, skip: 250, pants: 500, freeze1: 50, freeze2: 100, freeze3: 200,
  plugs: 200, mop: 200, cleaner: 300, starter: 700, mysteryBox: 250,
};

const single = (id: PowerUpId): ShopItem => ({ id, price: PRICES[id], contents: { [id]: 1 } });

/** Shop display order. */
export const SHOP: readonly ShopItem[] = [
  { id: 'starter', price: PRICES.starter, contents: { skip: 1, pants: 1, freeze1: 1, hint: 1 } },
  ...POWER_UP_IDS.map(single),
  { id: 'mysteryBox', price: PRICES.mysteryBox, contents: {} },
];

export const IN_RUN_MARKUP = 1.5;

export function shopPrice(id: ShopItemId, inRun: boolean): number {
  return inRun ? Math.round(PRICES[id] * IN_RUN_MARKUP) : PRICES[id];
}

/** Value of the contents at single prices minus the bundle price; 0 for singles. */
export function bundleSaving(id: ShopItemId): number {
  const item = SHOP.find((i) => i.id === id);
  if (!item) return 0;
  let worth = 0;
  for (const [p, n] of Object.entries(item.contents)) worth += PRICES[p as PowerUpId] * (n ?? 0);
  return Math.max(0, worth - item.price);
}

export const FREEZE_MS: Record<'freeze1' | 'freeze2' | 'freeze3', number> = {
  freeze1: 3000, freeze2: 5000, freeze3: 10000,
};
