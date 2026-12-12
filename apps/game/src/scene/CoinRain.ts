import type Phaser from 'phaser';
import { getSettings } from '../settings';
import { motionTween } from './motion';

const COINS = 12;
const COIN_R = 22;
const FALL_MS = 700;
const SPREAD_MS = 350;
const DEPTH = 120;

/**
 * About a dozen coins falling over a basket after a purchase. Purely
 * decorative: skipped entirely when animations are off.
 */
export function coinRain(scene: Phaser.Scene, cx: number, fromY: number, toY: number, spreadX: number): void {
  if (getSettings().animationsDisabled) return;
  for (let i = 0; i < COINS; i++) {
    const x = cx + (Math.random() - 0.5) * spreadX;
    const coin = scene.add.graphics().setDepth(DEPTH);
    coin.fillStyle(0xb8860b, 1);
    coin.fillCircle(0, 0, COIN_R);
    coin.fillStyle(0xf5c542, 1);
    coin.fillCircle(0, 0, COIN_R - 4);
    coin.lineStyle(3, 0xb8860b, 1);
    coin.strokeCircle(0, 0, COIN_R - 10);
    coin.setPosition(x, fromY - Math.random() * 80);
    motionTween(scene, {
      targets: coin,
      y: toY + Math.random() * 40,
      alpha: 0,
      duration: FALL_MS,
      delay: Math.random() * SPREAD_MS,
      ease: 'Quad.easeIn',
      onComplete: () => coin.destroy(),
    });
  }
}
