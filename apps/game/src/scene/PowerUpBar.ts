import type Phaser from 'phaser';
import type { GameState, PowerUpId } from '@pisuar/core';
import { drawItemIcon } from './itemIcons';
import { motionTween } from './motion';
import { makeText, PALETTE } from './placeholders';
import { BAR_BADGE_R, BAR_ICON_IDS, BAR_ICON_SIZE, barHit, powerUpBarLayout, type BarIconLayout } from './powerUpBarLayout';
import { barIconState, type BarIconState } from './powerUpBarState';

/** Above the board FX and hint arrows, below the pause (90) and summary (100) overlays. */
const DEPTH = 80;
const POP_SCALE = 1.25;
/** Half of the ~300 ms pop (it yoyos back). */
const POP_HALF_MS = 150;

const STATES: readonly BarIconState[] = ['ready', 'none', 'used'];
const BG: Record<BarIconState, number> = { ready: 0x3a4a5c, none: 0x555b61, used: 0x22272d };
const ICON_ALPHA: Record<BarIconState, number> = { ready: 1, none: 0.35, used: 0.6 };
const ROOT_ALPHA: Record<BarIconState, number> = { ready: 1, none: 1, used: 0.5 };
const BADGE: Record<BarIconState, number> = { ready: 0xc23b3b, none: 0x6b7178, used: 0x4a3030 };
const BADGE_TEX = BAR_BADGE_R * 2 + 8;

const iconKey = (id: PowerUpId): string => `pubar_icon_${id}`;
const bgKey = (s: BarIconState): string => `pubar_bg_${s}`;
const badgeKey = (s: BarIconState): string => `pubar_badge_${s}`;

interface IconView {
  layout: BarIconLayout;
  root: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Image;
  icon: Phaser.GameObjects.Image;
  badge: Phaser.GameObjects.Image;
  count: Phaser.GameObjects.Text;
  /** Last drawn state and count (null / -1: never drawn), so an unchanged frame touches nothing. */
  state: BarIconState | null;
  n: number;
}

/**
 * Draws a shape once into a texture (Graphics are re-tessellated every frame,
 * an Image is one batched quad). Textures outlive the scene, so a restart reuses them.
 */
function bake(scene: Phaser.Scene, key: string, size: number, draw: (g: Phaser.GameObjects.Graphics) => void): void {
  if (scene.textures.exists(key)) return;
  const g = scene.add.graphics();
  draw(g);
  g.generateTexture(key, size, size);
  g.destroy();
}

function bakeTextures(scene: Phaser.Scene): void {
  const S = BAR_ICON_SIZE;
  for (const id of BAR_ICON_IDS) bake(scene, iconKey(id), S, (g) => drawItemIcon(g, id, S / 2, S / 2, S * 0.72));
  for (const st of STATES) {
    bake(scene, bgKey(st), S, (g) => {
      g.fillStyle(BG[st], 1);
      g.fillRoundedRect(3, 3, S - 6, S - 6, 20);
      g.lineStyle(5, PALETTE.outline, 1);
      g.strokeRoundedRect(3, 3, S - 6, S - 6, 20);
    });
    bake(scene, badgeKey(st), BADGE_TEX, (g) => {
      g.fillStyle(BADGE[st], 1);
      g.fillCircle(BADGE_TEX / 2, BADGE_TEX / 2, BAR_BADGE_R);
      g.lineStyle(4, PALETTE.outline, 1);
      g.strokeCircle(BADGE_TEX / 2, BADGE_TEX / 2, BAR_BADGE_R);
    });
  }
}

/**
 * The row of 9 power-up buttons along the bottom edge, each with an owned-count
 * badge: grey with none owned (or not usable from the bar), dark and faded once
 * used on this board. Icons, backgrounds and badges are baked textures shown as
 * Images; only the count Text is live, and `refresh` touches an icon only when it changes.
 */
export class PowerUpBar {
  private readonly views: IconView[] = [];
  private readonly layout = powerUpBarLayout();
  private shown = true;

  constructor(private readonly scene: Phaser.Scene) {
    bakeTextures(scene);
    for (const l of this.layout) {
      const { rect, badge } = l;
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      // Children are positioned relative to the icon centre so the pop scales around it.
      const bg = scene.add.image(0, 0, bgKey('ready'));
      const icon = scene.add.image(0, 0, iconKey(l.id));
      const badgeImg = scene.add.image(badge.x - cx, badge.y - cy, badgeKey('ready'));
      const count = makeText(scene, badge.x - cx, badge.y - cy, 30, '0');
      const root = scene.add.container(cx, cy, [bg, icon, badgeImg, count]).setDepth(DEPTH);
      this.views.push({ layout: l, root, bg, icon, badge: badgeImg, count, state: null, n: -1 });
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
      if (state !== v.state) {
        v.state = state;
        v.bg.setTexture(bgKey(state));
        v.badge.setTexture(badgeKey(state));
        v.icon.setAlpha(ICON_ALPHA[state]);
        v.root.setAlpha(ROOT_ALPHA[state]);
        v.count.setColor(state === 'ready' ? PALETTE.text : PALETTE.textDim);
      }
      if (n !== v.n) {
        v.n = n;
        v.count.setText(n > 99 ? '99+' : String(n));
      }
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
}
