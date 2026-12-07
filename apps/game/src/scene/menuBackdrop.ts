import type Phaser from 'phaser';
import type { Board, Slot } from '@pisuar/core';
import { floorStripH, urinalRects, type Rect } from './layout';
import { createMenuToilet, nextMenuDelayMs, type MenuChange, type MenuToilet } from './menuToilet';
import { containImage, hasTexture, PALETTE, stretchImage } from './placeholders';
import { RigLayer, rigTexturesReady } from './RigLayer';
import { BoardFx } from './BoardFx';
import { rigKindOf } from './rigData';
import { motionTween } from './motion';
import { getSettings, getSettingsStore } from '../settings';
import { IMAGE_SIZES } from '../assets';

/** The row sits lower than the centre so it shows behind the difficulty buttons. */
const ROW_SHIFT_Y = 160;
const DIM_ALPHA = 0.55;
const FADE_MS = 400;
const SLIDE_PX = 50;

type FloorKind = 'clean' | 'wet' | 'pee';
const FLOOR_KINDS: FloorKind[] = ['clean', 'wet', 'pee'];
type Toggle = Phaser.GameObjects.GameObject & { setVisible(v: boolean): unknown };

/** Dimmed, slowly changing toilet drawn behind the main menu. Cosmetic: Math.random only. */
export class MenuBackdrop {
  private toilet: MenuToilet | null = null;
  private rects: Rect[] = [];
  private objects: Phaser.GameObjects.GameObject[] = [];
  private floors: Record<FloorKind, Toggle>[] = [];
  private rigLayer: RigLayer | null = null;
  private boardFx: BoardFx | null = null;
  private timer: Phaser.Time.TimerEvent | null = null;
  private offSettings: (() => void) | null = null;

  constructor(private readonly scene: Phaser.Scene) {}

  start(): void {
    this.stop();
    const { scene } = this;
    const { width, height } = scene.scale;
    const toilet = createMenuToilet(Math.floor(Math.random() * 0x7fffffff));
    this.toilet = toilet;
    const board = toilet.board;
    this.rects = urinalRects(board.length, width, height).map((r) => ({ ...r, y: r.y + ROW_SHIFT_Y }));

    if (hasTexture(scene, 'bg_wall')) this.track(stretchImage(scene, 'bg_wall', { x: 0, y: 0, w: width, h: height }));
    if (hasTexture(scene, 'bg_floor')) {
      const floorH = IMAGE_SIZES.bg_floor!.h;
      this.track(stretchImage(scene, 'bg_floor', { x: 0, y: height - floorH, w: width, h: floorH }));
    }
    board.forEach((slot, i) => this.buildSlot(slot, this.rects[i]!, i));

    this.rigLayer = new RigLayer(scene);
    this.boardFx = new BoardFx(scene);
    this.rigLayer.sync(board, this.rects, (i) => this.canShowRig(board, i));
    this.boardFx.setBoard(board, this.rects);
    this.track(scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, DIM_ALPHA));

    if (!getSettings().animationsDisabled) this.schedule();
    // The settings window lives on this scene: follow the animations toggle live.
    this.offSettings =
      getSettingsStore()?.subscribe((st) => {
        if (st.animationsDisabled) {
          this.timer?.remove(false);
          this.timer = null;
        } else if (!this.timer && this.toilet) this.schedule();
      }) ?? null;
  }

  stop(): void {
    this.offSettings?.();
    this.offSettings = null;
    this.timer?.remove(false);
    this.timer = null;
    this.scene.tweens.killTweensOf(this.rigContainers());
    this.boardFx?.clear();
    this.rigLayer?.clear();
    this.boardFx?.container.destroy();
    this.rigLayer?.container.destroy();
    this.boardFx = null;
    this.rigLayer = null;
    for (const o of this.objects) o.destroy();
    this.objects = [];
    this.floors = [];
    this.toilet = null;
  }

  private track<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.objects.push(o);
    return o;
  }

  private rigContainers(): Phaser.GameObjects.Container[] {
    const out: Phaser.GameObjects.Container[] = [];
    if (!this.rigLayer) return out;
    for (let i = 0; i < this.rects.length; i++) {
      const rig = this.rigLayer.rigAt(i);
      if (rig) out.push(rig.container);
    }
    return out;
  }

  private canShowRig(board: Board, i: number): boolean {
    const kind = board[i]?.occupant ? rigKindOf(board[i]!.occupant!.kind) : null;
    return kind !== null && rigTexturesReady(this.scene, kind);
  }

  /** Floor strips (all three variants, one visible), then the urinal, for one slot. */
  private buildSlot(slot: Slot, r: Rect, i: number): void {
    const { scene } = this;
    const strip = { x: r.x - 4, y: r.y + r.h, w: r.w + 8, h: floorStripH(r) };
    const variants = {} as Record<FloorKind, Toggle>;
    for (const f of FLOOR_KINDS) {
      const key = `floor_${f}`;
      variants[f] =
        f !== 'clean' && hasTexture(scene, key)
          ? this.track(stretchImage(scene, key, strip))
          : this.track(
              scene.add.rectangle(strip.x + strip.w / 2, strip.y + strip.h / 2, strip.w, strip.h, PALETTE.floor[f]),
            );
    }
    this.floors[i] = variants;
    this.showFloor(i, slot.floor);
    const baseKey = slot.occupant?.kind === 'outOfOrder' ? 'urinal_oos' : 'urinal';
    if (hasTexture(scene, baseKey)) {
      this.track(containImage(scene, baseKey, { x: r.x, y: r.y + r.h * 0.35, w: r.w, h: r.h * 0.65 }));
    } else {
      this.track(scene.add.rectangle(r.x + r.w / 2, r.y + r.h * 0.65, r.w, r.h * 0.65, PALETTE.urinal));
    }
  }

  private showFloor(i: number, floor: FloorKind): void {
    const variants = this.floors[i]!;
    for (const f of FLOOR_KINDS) variants[f].setVisible(f === floor);
  }

  private schedule(): void {
    this.timer = this.scene.time.delayedCall(nextMenuDelayMs(Math.random()), () => this.tick());
  }

  private tick(): void {
    this.timer = null;
    if (getSettings().animationsDisabled) return;
    const change = this.toilet?.step() ?? null;
    if (change) this.apply(change);
    this.schedule();
  }

  private apply(change: MenuChange): void {
    const { rigLayer, boardFx } = this;
    const r = this.rects[change.index];
    if (!rigLayer || !boardFx || !r) return;
    const slot = change.board[change.index]!;
    this.showFloor(change.index, slot.floor);
    if (change.kind === 'arrive') {
      const kind = slot.occupant ? rigKindOf(slot.occupant.kind) : null;
      if (kind && rigTexturesReady(this.scene, kind)) {
        const prev = rigLayer.rigAt(change.index);
        if (prev) this.scene.tweens.killTweensOf(prev.container);
        rigLayer.setSlot(change.index, kind, r);
        const c = rigLayer.rigAt(change.index)!.container;
        const x = c.x;
        c.setAlpha(0).setX(x - SLIDE_PX);
        motionTween(this.scene, { targets: c, alpha: 1, x, duration: FADE_MS, ease: 'Quad.easeOut' });
      }
    } else if (change.kind === 'leave') {
      const rig = rigLayer.rigAt(change.index);
      if (rig) {
        motionTween(this.scene, {
          targets: rig.container,
          alpha: 0,
          duration: FADE_MS,
          onComplete: () => {
            rig.container.setAlpha(1);
            if (rigLayer.rigAt(change.index) === rig) rigLayer.setSlot(change.index, null, r);
          },
        });
      }
    }
    boardFx.setBoard(change.board, this.rects);
  }
}
