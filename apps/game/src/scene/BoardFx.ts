import type Phaser from 'phaser';
import type { Board } from '@pisuar/core';
import { standRect, type Rect } from './layout';
import { MAX_PARTICLES, planEmitters, stinkDrift } from './fxPlan';
import { SlotPool } from './markerPool';
import { motionTween } from './motion';
import { getSettings } from '../settings';

const DRIP_COLOR = 0x9fd4ff;
const STINK_COLOR = 0xb9c85a;
const FLY_COLOR = 0x151515;
const MAX_FLIES = 8;
const FLIES_PER_SLOT = 2;

/** Cosmetic drip / stink / fly particles over the baked board. Pooled; Math.random only. */
export class BoardFx {
  private readonly pool: SlotPool<Phaser.GameObjects.Ellipse>;
  private readonly all: Phaser.GameObjects.Ellipse[] = [];
  private readonly flies: Phaser.GameObjects.Ellipse[] = [];
  private readonly flyFree: Phaser.GameObjects.Ellipse[] = [];
  private events: Phaser.Time.TimerEvent[] = [];
  readonly container: Phaser.GameObjects.Container;

  constructor(private readonly scene: Phaser.Scene) {
    this.container = scene.add.container(0, 0);
    for (let i = 0; i < MAX_PARTICLES; i++) this.all.push(this.make(10, 10));
    for (let i = 0; i < MAX_FLIES; i++) {
      const f = this.make(16, 16).setFillStyle(FLY_COLOR);
      this.flies.push(f);
      this.flyFree.push(f);
    }
    this.pool = new SlotPool(this.all);
  }

  private make(w: number, h: number): Phaser.GameObjects.Ellipse {
    const e = this.scene.add.ellipse(0, 0, w, h, 0xffffff).setSmoothness(10).setVisible(false);
    this.container.add(e);
    return e;
  }

  /** `plugs`: nose plugs are active, the smell FX (stink, flies) are left out for this board. */
  setBoard(board: Board, rects: Rect[], opts: { plugs?: boolean } = {}): void {
    this.clear();
    if (getSettings().animationsDisabled) return;
    const pitch = rects.length > 1 ? rects[1]!.x - rects[0]!.x : (rects[0]?.w ?? 0);
    const fliesPerSlot = new Map<number, number>();
    for (const em of planEmitters(board, opts)) {
      const r = rects[em.slot];
      if (!r) continue;
      if (em.kind === 'flies') {
        this.startFlies(r, fliesPerSlot);
        continue;
      }
      const delay = em.kind === 'drip' ? 700 + Math.random() * 600 : 900 + Math.random() * 700;
      this.events.push(
        this.scene.time.addEvent({
          delay,
          loop: true,
          startAt: Math.random() * delay,
          callback: () => (em.kind === 'drip' ? this.drip(r) : this.stink(r, em.slot, rects.length, pitch)),
        }),
      );
    }
  }

  private drip(r: Rect): void {
    const p = this.pool.acquire();
    if (!p) return;
    const x = r.x + r.w * (0.4 + Math.random() * 0.2);
    const floorY = r.y + r.h + r.h * 0.06;
    p.setFillStyle(DRIP_COLOR).setPosition(x, r.y + r.h * 0.8).setAlpha(0.9).setScale(1, 1.5).setVisible(true);
    motionTween(this.scene, {
      targets: p, y: floorY, duration: 450, ease: 'Quad.easeIn',
      onComplete: () => {
        p.setScale(1.2, 0.4);
        motionTween(this.scene, {
          targets: p, scaleX: 3.5, alpha: 0, duration: 300,
          onComplete: () => this.release(p),
        });
      },
    });
  }

  private stink(r: Rect, slot: number, count: number, pitch: number): void {
    const p = this.pool.acquire();
    if (!p) return;
    const { dx } = stinkDrift(slot, count, Math.random());
    const x = r.x + r.w * (0.3 + Math.random() * 0.4);
    const y = r.y + r.h * 0.9;
    p.setFillStyle(STINK_COLOR).setPosition(x, y).setAlpha(0.6).setScale(2).setVisible(true);
    motionTween(this.scene, {
      targets: p, x: x + dx * pitch, y: y - r.h * 0.6, alpha: 0, scaleX: 5, scaleY: 5,
      duration: 1600 + Math.random() * 600, ease: 'Sine.easeOut',
      onComplete: () => this.release(p),
    });
  }

  private startFlies(r: Rect, perSlot: Map<number, number>): void {
    const key = r.x;
    for (let i = 0; i < FLIES_PER_SLOT; i++) {
      if ((perSlot.get(key) ?? 0) >= FLIES_PER_SLOT) return;
      const f = this.flyFree.pop();
      if (!f) return;
      perSlot.set(key, (perSlot.get(key) ?? 0) + 1);
      const cx = r.x + r.w / 2;
      const stand = standRect(r);
      const cy = stand.y + stand.h * 0.2;
      const rx = r.w * 0.35;
      const ry = r.h * 0.1;
      f.setPosition(cx - rx, cy).setAlpha(0.85).setVisible(true);
      const d = 600 + Math.random() * 400;
      motionTween(this.scene, { targets: f, x: cx + rx, duration: d, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });
      motionTween(this.scene, { targets: f, y: cy + ry * (i === 0 ? 1 : -1), duration: d * 0.7, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });
    }
  }

  private release(p: Phaser.GameObjects.Ellipse): void {
    p.setVisible(false);
    this.pool.release(p);
  }

  clear(): void {
    for (const e of this.events) e.remove();
    this.events = [];
    this.scene.tweens.killTweensOf([...this.all, ...this.flies]);
    for (const p of this.all) this.release(p);
    this.flyFree.length = 0;
    for (const f of this.flies) {
      f.setVisible(false);
      this.flyFree.push(f);
    }
  }

  setVisible(v: boolean): void {
    this.container.setVisible(v);
  }
}
