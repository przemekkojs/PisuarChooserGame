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

/**
 * Shop button for the top bar: a little basket with a coin, drawn from shapes once
 * into a texture (a live Graphics would be re-tessellated every frame) and shown as an Image.
 */
export function drawShopIcon(scene: Phaser.Scene, r: Rect, button: number, outline: number): Phaser.GameObjects.Image {
  // The 6 px outline is centred on the rect edge: 3 px of margin keep it inside the texture.
  const pad = 3;
  const key = `shop_icon_${r.w}x${r.h}_${button.toString(16)}_${outline.toString(16)}`;
  if (!scene.textures.exists(key)) {
    const g = scene.add.graphics();
    const w = r.w;
    const h = r.h;
    g.fillStyle(button, 1);
    g.fillRoundedRect(pad, pad, w, h, 12);
    g.lineStyle(6, outline, 1);
    g.strokeRoundedRect(pad, pad, w, h, 12);
    const cx = pad + w / 2;
    const cy = pad + h / 2;
    const k = w / 100;
    // Handle, then the basket body over it.
    g.lineStyle(7 * k, 0xdfe6ee, 1);
    g.beginPath();
    g.arc(cx, cy - 2 * k, 24 * k, Math.PI, 0, false);
    g.strokePath();
    g.fillStyle(0xdfe6ee, 1);
    g.fillPoints(
      [
        { x: cx - 36 * k, y: cy - 4 * k }, { x: cx + 36 * k, y: cy - 4 * k },
        { x: cx + 26 * k, y: cy + 32 * k }, { x: cx - 26 * k, y: cy + 32 * k },
      ],
      true,
    );
    g.fillStyle(0xb8860b, 1);
    g.fillCircle(cx, cy + 13 * k, 12 * k);
    g.fillStyle(0xf5c542, 1);
    g.fillCircle(cx, cy + 13 * k, 9 * k);
    g.generateTexture(key, w + 2 * pad, h + 2 * pad);
    g.destroy();
  }
  return scene.add.image(r.x - pad, r.y - pad, key).setOrigin(0, 0).setDepth(BAR_DEPTH);
}
