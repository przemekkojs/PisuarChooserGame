import type Phaser from 'phaser';
import type { Board } from '@pisuar/core';
import { CharacterRig } from './CharacterRig';
import type { Rect } from './layout';
import { PART_NAMES, idlePhase, partTextureKey, rigKindOf } from './rigData';
import type { RigKind } from './rigData';

/** True when every part texture of `kind` is loaded (else the placeholder path is used). */
export function rigTexturesReady(scene: Phaser.Scene, kind: RigKind): boolean {
  return PART_NAMES.every((p) => scene.textures.exists(partTextureKey(kind, p)));
}

/** The subset of CharacterRig the layer uses (lets tests inject a fake). */
export type LayerRig = Pick<CharacterRig, 'kind' | 'container' | 'place' | 'setPose' | 'startIdle' | 'stop' | 'setVisible'>;
export type MakeRig = (kind: RigKind) => LayerRig;

/** Live occupant figures above the baked board; rigs are pooled per kind and reused. */
export class RigLayer {
  readonly container: Phaser.GameObjects.Container;
  private readonly free = new Map<RigKind, LayerRig[]>();
  private live = new Map<number, LayerRig>();
  private readonly makeRig: MakeRig;

  constructor(scene: Phaser.Scene, makeRig?: MakeRig) {
    this.container = scene.add.container(0, 0);
    this.makeRig = makeRig ?? ((kind) => new CharacterRig(scene, kind));
  }

  sync(board: Board, rects: Rect[], canShow: (slot: number) => boolean = () => true): void {
    this.clear();
    board.forEach((slot, i) => {
      const kind = slot.occupant ? rigKindOf(slot.occupant.kind) : null;
      const r = rects[i];
      if (!kind || !r || !canShow(i)) return;
      const rig = this.acquire(kind);
      rig.place({ x: r.x + r.w * 0.1, y: r.y, w: r.w * 0.8, h: r.h * 0.75 });
      rig.setVisible(true);
      rig.startIdle(idlePhase(i, Math.random()));
      this.live.set(i, rig);
    });
  }

  rigAt(index: number): LayerRig | null {
    return this.live.get(index) ?? null;
  }

  /** True while `rig` is acquired for a slot (not returned to the pool). */
  isLive(rig: unknown): boolean {
    for (const r of this.live.values()) if (r === rig) return true;
    return false;
  }

  clear(): void {
    for (const rig of this.live.values()) {
      rig.stop();
      rig.setVisible(false);
      const list = this.free.get(rig.kind);
      if (list) list.push(rig);
      else this.free.set(rig.kind, [rig]);
    }
    this.live = new Map();
  }

  private acquire(kind: RigKind): LayerRig {
    const pooled = this.free.get(kind)?.pop();
    if (pooled) return pooled;
    const rig = this.makeRig(kind);
    this.container.add(rig.container);
    return rig;
  }
}
