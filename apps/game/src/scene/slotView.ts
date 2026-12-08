import type Phaser from 'phaser';
import type { Slot } from '@pisuar/core';
import { floorStripH, type Rect } from './layout';
import { containImage, hasTexture, PALETTE, stretchImage } from './placeholders';

export type FloorKind = 'clean' | 'wet' | 'pee';
const FLOOR_KINDS: FloorKind[] = ['clean', 'wet', 'pee'];
type Toggle = Phaser.GameObjects.GameObject & { setVisible(v: boolean): unknown };
export type FloorToggles = Record<FloorKind, Toggle>;

/** Floor strips (all three variants, one visible), then the urinal, for one slot. */
export function drawSlot(
  scene: Phaser.Scene,
  slot: Slot,
  r: Rect,
  track: <T extends Phaser.GameObjects.GameObject>(o: T) => T,
): FloorToggles {
  const strip = { x: r.x - 4, y: r.y + r.h, w: r.w + 8, h: floorStripH(r) };
  const variants = {} as FloorToggles;
  for (const f of FLOOR_KINDS) {
    const key = `floor_${f}`;
    variants[f] =
      f !== 'clean' && hasTexture(scene, key)
        ? track(stretchImage(scene, key, strip))
        : track(scene.add.rectangle(strip.x + strip.w / 2, strip.y + strip.h / 2, strip.w, strip.h, PALETTE.floor[f]));
  }
  showFloor(variants, slot.floor);
  const baseKey = slot.occupant?.kind === 'outOfOrder' ? 'urinal_oos' : 'urinal';
  if (hasTexture(scene, baseKey)) {
    track(containImage(scene, baseKey, { x: r.x, y: r.y + r.h * 0.35, w: r.w, h: r.h * 0.65 }));
  } else {
    track(scene.add.rectangle(r.x + r.w / 2, r.y + r.h * 0.65, r.w, r.h * 0.65, PALETTE.urinal));
  }
  return variants;
}

export function showFloor(variants: FloorToggles, floor: FloorKind): void {
  for (const f of FLOOR_KINDS) variants[f].setVisible(f === floor);
}
