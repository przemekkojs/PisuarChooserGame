import type { Inventory, PowerUpId } from '@pisuar/core';

/** How a bar icon looks: grey (none owned), dark + faded (used on this board), or ready. */
export type BarIconState = 'none' | 'used' | 'ready';

/**
 * Pure: "used" wins over "none", matching the order the core answers PowerUpUnavailable in.
 * Pants are only used from the peed summary (the bar is hidden there), so in the bar they always look 'none'.
 */
export function barIconState(inv: Readonly<Inventory>, used: readonly PowerUpId[], id: PowerUpId): BarIconState {
  if (id === 'pants') return 'none';
  if (used.includes(id)) return 'used';
  return inv[id] > 0 ? 'ready' : 'none';
}
