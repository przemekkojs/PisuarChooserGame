import type Phaser from 'phaser';
import { makeText } from './placeholders';
import { BAR_ALPHA, BAR_DEPTH, BAR_FONT, BAR_H, LEFT_SLOT } from './topBarLayout';
import type { Rect } from './layout';

const COIN_R = 26;
const EDGE = 24;

/** Shared top bar: scene control on the left (drawn by the scene), optional centre label, coin + balance on the right. */
export class TopBar {
  readonly leftSlot: Rect = LEFT_SLOT;
  private readonly balance: Phaser.GameObjects.Text;
  private readonly centre: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    const width = scene.scale.width;
    scene.add.rectangle(width / 2, BAR_H / 2, width, BAR_H, 0x000000, BAR_ALPHA).setDepth(BAR_DEPTH);

    const cx = width - EDGE - COIN_R;
    const cy = BAR_H / 2;
    const coin = scene.add.graphics().setDepth(BAR_DEPTH);
    coin.fillStyle(0xb8860b, 1);
    coin.fillCircle(cx, cy, COIN_R);
    coin.fillStyle(0xf5c542, 1);
    coin.fillCircle(cx, cy, COIN_R - 5);
    coin.lineStyle(4, 0xb8860b, 1);
    coin.strokeCircle(cx, cy, COIN_R - 12);

    this.balance = makeText(scene, cx - COIN_R - 14, cy, BAR_FONT).setOrigin(1, 0.5).setDepth(BAR_DEPTH);
    this.centre = makeText(scene, width / 2, cy, BAR_FONT).setDepth(BAR_DEPTH).setVisible(false);
  }

  setBalance(n: number): void {
    this.balance.setText(String(n));
  }

  setCentre(text: string | null): void {
    if (text === null) this.centre.setVisible(false);
    else this.centre.setText(text).setVisible(true);
  }
}
