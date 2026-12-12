import type Phaser from 'phaser';
import type { GameState, PowerUpId } from '@pisuar/core';
import { drawItemIcon } from './itemIcons';
import { motionTween } from './motion';
import { makeText, PALETTE } from './placeholders';
import { barHit, powerUpBarLayout, type BarIconLayout } from './powerUpBarLayout';
import { barIconState, type BarIconState } from './powerUpBarState';

/** Above the board FX and hint arrows, below the pause (90) and summary (100) overlays. */
const DEPTH = 80;
const POP_SCALE = 1.25;
/** Half of the ~300 ms pop (it yoyos back). */
const POP_HALF_MS = 150;

const BG: Record<BarIconState, number> = { ready: 0x3a4a5c, none: 0x555b61, used: 0x22272d };
const ICON_ALPHA: Record<BarIconState, number> = { ready: 1, none: 0.35, used: 0.6 };
const ROOT_ALPHA: Record<BarIconState, number> = { ready: 1, none: 1, used: 0.5 };
const BADGE: Record<BarIconState, number> = { ready: 0xc23b3b, none: 0x6b7178, used: 0x4a3030 };

interface IconView {
  layout: BarIconLayout;
  root: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  icon: Phaser.GameObjects.Graphics;
  badge: Phaser.GameObjects.Graphics;
  count: Phaser.GameObjects.Text;
  /** Last drawn `state|count`, so a frame without changes touches nothing. */
  key: string;
}

/**
 * The row of 9 power-up buttons along the bottom edge, each with an owned-count
 * badge: grey with none owned, dark and faded once used on this board.
 * Everything is created once; `refresh` redraws an icon only when it changes.
 */
export class PowerUpBar {
  private readonly views: IconView[] = [];
  private readonly layout = powerUpBarLayout();
  private shown = true;

  constructor(private readonly scene: Phaser.Scene) {
    for (const l of this.layout) {
      const { rect, badge } = l;
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      // Children are positioned relative to the icon centre so the pop scales around it.
      const bg = scene.add.graphics();
      const icon = scene.add.graphics();
      drawItemIcon(icon, l.id, 0, 0, rect.w * 0.72);
      const badgeG = scene.add.graphics();
      const count = makeText(scene, badge.x - cx, badge.y - cy, 30, '0');
      const root = scene.add.container(cx, cy, [bg, icon, badgeG, count]).setDepth(DEPTH);
      this.views.push({ layout: l, root, bg, icon, badge: badgeG, count, key: '' });
    }
  }

  /** The icon under a tap while the bar is shown, else null. */
  hit(x: number, y: number): PowerUpId | null {
    return this.shown ? barHit(this.layout, x, y) : null;
  }

  setVisible(v: boolean): void {
    if (v === this.shown) return;
    this.shown = v;
    for (const view of this.views) view.root.setVisible(v);
  }

  refresh(s: Readonly<GameState>): void {
    if (!this.shown) return;
    for (const v of this.views) {
      const id = v.layout.id;
      const state = barIconState(s.inventory, s.usedThisBoard, id);
      const n = s.inventory[id];
      const key = `${state}|${n}`;
      if (key === v.key) continue;
      v.key = key;
      this.draw(v, state, n);
    }
  }

  /** ~300 ms grow-and-back on a used icon (skipped with animations off). */
  pop(id: PowerUpId): void {
    const v = this.views.find((x) => x.layout.id === id);
    if (!v) return;
    this.scene.tweens.killTweensOf(v.root);
    v.root.setScale(1);
    motionTween(this.scene, {
      targets: v.root,
      scale: POP_SCALE,
      duration: POP_HALF_MS,
      ease: 'Quad.easeOut',
      yoyo: true,
      onComplete: () => v.root.setScale(1),
    });
  }

  private draw(v: IconView, state: BarIconState, n: number): void {
    const { rect, badge } = v.layout;
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    v.bg.clear();
    v.bg.fillStyle(BG[state], 1);
    v.bg.fillRoundedRect(-rect.w / 2, -rect.h / 2, rect.w, rect.h, 20);
    v.bg.lineStyle(5, PALETTE.outline, 1);
    v.bg.strokeRoundedRect(-rect.w / 2, -rect.h / 2, rect.w, rect.h, 20);
    v.icon.setAlpha(ICON_ALPHA[state]);
    v.root.setAlpha(ROOT_ALPHA[state]);
    v.badge.clear();
    v.badge.fillStyle(BADGE[state], 1);
    v.badge.fillCircle(badge.x - cx, badge.y - cy, badge.r);
    v.badge.lineStyle(4, PALETTE.outline, 1);
    v.badge.strokeCircle(badge.x - cx, badge.y - cy, badge.r);
    v.count.setText(n > 99 ? '99+' : String(n)).setColor(state === 'ready' ? PALETTE.text : PALETTE.textDim);
  }
}
