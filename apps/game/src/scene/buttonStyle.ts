import type Phaser from 'phaser';
import type { Rect } from './layout';
import { hasTexture, outlinedRect, PALETTE, stretchImage } from './placeholders';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';

/** Confirm / OK buttons: the same green as "Łatwy". */
export const BUTTON_CONFIRM = 0x3f9b4a;
/** Cancel / end buttons: the same red as "Trudny". */
export const BUTTON_CANCEL = 0xc23b3b;
export const BUTTON_MEDIUM = 0xe0a030;
export const SPECKLES = 30;
/** Darkening over the wall tiles so overlay text stays readable. */
const OVERLAY_DIM = 0.4;

/** Rounded outlined button with a light speckle texture (drawn once, cosmetic randomness). */
export function drawStyledButton(g: Phaser.GameObjects.Graphics, r: Rect, fill: number, rand: () => number = Math.random): void {
  outlinedRect(g, r, fill, 20);
  g.fillStyle(0x000000, 0.15);
  const m = 12;
  for (let i = 0; i < SPECKLES; i++) {
    g.fillCircle(r.x + m + rand() * (r.w - 2 * m), r.y + m + rand() * (r.h - 2 * m), 3 + rand() * 4);
  }
}

/** Full-screen overlay background: the board's wall tiles, dimmed (flat colour without the texture). */
export function overlayBackground(scene: Phaser.Scene): Phaser.GameObjects.GameObject[] {
  const full = { x: 0, y: 0, w: GAME_WIDTH, h: GAME_HEIGHT };
  if (!hasTexture(scene, 'bg_wall')) {
    return [scene.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, PALETTE.background, 1)];
  }
  return [
    stretchImage(scene, 'bg_wall', full),
    scene.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, OVERLAY_DIM),
  ];
}
