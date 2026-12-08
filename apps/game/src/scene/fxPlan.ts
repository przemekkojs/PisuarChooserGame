import type { Board } from '@pisuar/core';

export type EmitterKind = 'drip' | 'stink' | 'flies';
export interface Emitter { kind: EmitterKind; slot: number }

export const MAX_PARTICLES = 40;

export function planEmitters(board: Board): Emitter[] {
  const out: Emitter[] = [];
  board.forEach((s, slot) => {
    if (s.floor === 'wet') out.push({ kind: 'drip', slot });
    if (s.floor === 'pee') out.push({ kind: 'stink', slot });
    if (s.occupant?.kind === 'smelly') {
      out.push({ kind: 'flies', slot });
      out.push({ kind: 'stink', slot });
    }
  });
  return out;
}

/** Pick a neighbour for stink to drift toward; dx in slot units (+-0.5). */
export function stinkDrift(slot: number, count: number, rand: number): { toSlot: number | null; dx: number } {
  let dir = rand < 0.5 ? -1 : 1;
  if (slot + dir < 0 || slot + dir >= count) dir = -dir;
  const to = slot + dir;
  if (to < 0 || to >= count) return { toSlot: null, dx: 0 };
  return { toSlot: to, dx: dir * 0.5 };
}
