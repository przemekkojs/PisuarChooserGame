import type Phaser from 'phaser';
import { GAME_WIDTH } from '../constants';
import { t } from '../i18n';
import { drawItemIcon } from './itemIcons';
import { motionTween } from './motion';
import { makeText, OUTLINE_PX, PALETTE } from './placeholders';

const DEPTH = 520;
const STAR_COUNT = 5;
const BUBBLE_W = 420;
const BUBBLE_H = 150;
const TAIL_H = 36;
const GAP_ABOVE_ANCHOR = 8;
const EDGE_MARGIN = 12;
const STAR_OUTER = 22;
const STAR_INNER = 9;
const STAR_RADIUS = 250;
const STAR_FILL = 0xf7d51d;

/** Local y of the bubble's centre (the tail tip is the container origin). */
const CENTER_Y = -(TAIL_H + BUBBLE_H / 2);

/**
 * The "Dobrze!" speech bubble that pops up above the happy hero. Everything is
 * preallocated once in the constructor; `show` only repositions and re-tweens it.
 */
export class GoodBanner {
  private readonly root: Phaser.GameObjects.Container;
  private readonly label: Phaser.GameObjects.Text;
  private readonly stars: Phaser.GameObjects.Graphics[] = [];
  /** Small nose-plugs icon on the bubble's corner: the pick was scored with plugs. */
  private readonly plugs: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene) {
    const bubble = scene.add.graphics();
    bubble.fillStyle(0xffffff, 1);
    bubble.lineStyle(OUTLINE_PX, PALETTE.outline, 1);
    const body = { x: -BUBBLE_W / 2, y: -TAIL_H - BUBBLE_H, w: BUBBLE_W, h: BUBBLE_H };
    bubble.fillRoundedRect(body.x, body.y, body.w, body.h, 36);
    bubble.strokeRoundedRect(body.x, body.y, body.w, body.h, 36);
    // Tail: overdraw the outline under the bubble edge, then the fill, so it joins seamlessly.
    bubble.fillTriangle(-26, -TAIL_H - 2, 26, -TAIL_H - 2, 0, 0);
    bubble.strokeTriangle(-26, -TAIL_H - 2, 26, -TAIL_H - 2, 0, 0);
    bubble.fillTriangle(-20, -TAIL_H - OUTLINE_PX, 20, -TAIL_H - OUTLINE_PX, 0, -OUTLINE_PX);

    this.label = makeText(scene, 0, CENTER_Y, 96, t('game.good')).setColor(PALETTE.textGood);

    for (let i = 0; i < STAR_COUNT; i++) {
      const star = scene.add.graphics();
      star.fillStyle(STAR_FILL, 1);
      star.lineStyle(4, PALETTE.outline, 1);
      const pts: { x: number; y: number }[] = [];
      for (let k = 0; k < 10; k++) {
        const r = k % 2 === 0 ? STAR_OUTER : STAR_INNER;
        const a = (Math.PI / 5) * k - Math.PI / 2;
        pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
      }
      star.fillPoints(pts, true);
      star.strokePoints(pts, true);
      this.stars.push(star);
    }

    this.plugs = scene.add.graphics();
    drawItemIcon(this.plugs, 'plugs', BUBBLE_W / 2 - 24, -TAIL_H - BUBBLE_H + 20, 70);
    this.plugs.setVisible(false);

    this.root = scene.add.container(0, 0, [bubble, this.label, this.plugs, ...this.stars]).setDepth(DEPTH).setVisible(false);
  }

  show(anchor: { x: number; y: number }, plugs = false): void {
    this.killTweens();
    this.plugs.setVisible(plugs);
    this.label.setText(t('game.good'));
    const halfW = BUBBLE_W / 2 + EDGE_MARGIN;
    const x = Math.min(GAME_WIDTH - halfW, Math.max(halfW, anchor.x));
    const y = Math.max(TAIL_H + BUBBLE_H + EDGE_MARGIN, anchor.y - GAP_ABOVE_ANCHOR);
    this.root.setPosition(x, y).setAlpha(1).setScale(0.3).setVisible(true);

    motionTween(this.scene, {
      targets: this.root,
      scale: 1.15,
      duration: 160,
      ease: 'Back.easeOut',
      onComplete: () => {
        motionTween(this.scene, { targets: this.root, scale: 1, duration: 90, ease: 'Sine.easeOut' });
      },
    });

    this.stars.forEach((star, i) => {
      const a = -Math.PI / 2 + (i - (STAR_COUNT - 1) / 2) * 0.65;
      star.setPosition(0, CENTER_Y).setAlpha(1).setScale(0.4).setAngle(0).setVisible(true);
      motionTween(this.scene, {
        targets: star,
        x: Math.cos(a) * STAR_RADIUS,
        y: CENTER_Y + Math.sin(a) * STAR_RADIUS * 0.6,
        angle: 240,
        scale: 1,
        duration: 600,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          motionTween(this.scene, { targets: star, alpha: 0, duration: 250 });
        },
      });
    });
  }

  hide(): void {
    this.killTweens();
    this.root.setVisible(false);
  }

  private killTweens(): void {
    this.scene.tweens.killTweensOf([this.root, ...this.stars]);
  }
}
