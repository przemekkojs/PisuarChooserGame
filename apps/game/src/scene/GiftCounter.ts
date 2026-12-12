import type Phaser from 'phaser';
import type { GameState } from '@pisuar/core';
import { motionTween } from './motion';
import { makeText } from './placeholders';
import {
  GIFT_COUNT_POS, GIFT_ICON_CENTRE, GIFT_ICON_SIZE, GIFT_POP_CENTRE, displayedGifts, giftCountLabel,
} from './giftCounterLayout';

/** Same layer as the power-up bar: above the board FX, below the pause (90) and summary (100) overlays. */
const DEPTH = 80;
const FLY_DEPTH = 85;
const POP_MS = 300;
const HOLD_MS = 250;
const FLY_MS = 500;
const BIG_SCALE = 1.6;

/**
 * Box icon + "xN" of gifts won this run, next to the power-up bar. The count follows
 * `state.giftsWon`; while a won box is still flying in, the count lags by that many.
 */
export class GiftCounter {
  private readonly icon: Phaser.GameObjects.Image;
  private readonly count: Phaser.GameObjects.Text;
  private shown = true;
  private total = 0;
  private flying = 0;
  private label = '';
  private readonly baseScale: number;

  constructor(private readonly scene: Phaser.Scene) {
    this.baseScale = GIFT_ICON_SIZE / 160;
    this.icon = scene.add.image(GIFT_ICON_CENTRE.x, GIFT_ICON_CENTRE.y, 'gift_box')
      .setDisplaySize(GIFT_ICON_SIZE, GIFT_ICON_SIZE).setDepth(DEPTH);
    this.count = makeText(scene, GIFT_COUNT_POS.x, GIFT_COUNT_POS.y, 56).setDepth(DEPTH);
    this.draw();
  }

  setVisible(v: boolean): void {
    if (v === this.shown) return;
    this.shown = v;
    this.icon.setVisible(v);
    this.count.setVisible(v);
  }

  refresh(s: Readonly<GameState>): void {
    this.total = s.giftsWon;
    if (s.giftsWon === 0) this.flying = 0;
    this.draw();
  }

  private draw(): void {
    const label = giftCountLabel(displayedGifts(this.total, this.flying));
    if (label === this.label) return;
    this.label = label;
    this.count.setText(label);
  }

  /** A box pops from the board centre and flies into the counter, which then counts it. With animations off it just counts. */
  won(): void {
    this.flying += 1;
    const box = this.scene.add.image(GIFT_POP_CENTRE.x, GIFT_POP_CENTRE.y, 'gift_box')
      .setDepth(FLY_DEPTH);
    const big = this.baseScale * BIG_SCALE;
    box.setScale(0);
    const land = (): void => {
      box.destroy();
      this.flying = Math.max(0, this.flying - 1);
      this.draw();
      this.scene.tweens.killTweensOf(this.icon);
      this.icon.setScale(this.baseScale);
      motionTween(this.scene, {
        targets: this.icon, scale: this.baseScale * 1.3, duration: 120, yoyo: true,
        onComplete: () => this.icon.setScale(this.baseScale),
      });
    };
    motionTween(this.scene, {
      targets: box, scale: big, duration: POP_MS, ease: 'Back.easeOut',
      onComplete: () => {
        motionTween(this.scene, {
          targets: box, x: GIFT_ICON_CENTRE.x, y: GIFT_ICON_CENTRE.y, scale: this.baseScale,
          delay: HOLD_MS, duration: FLY_MS, ease: 'Cubic.easeIn',
          onComplete: land,
        });
      },
    });
  }
}
