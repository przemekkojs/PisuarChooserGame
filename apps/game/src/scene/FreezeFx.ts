import type Phaser from 'phaser';
import { audio } from '../audioEngine';
import { motionTween } from './motion';
import type { Rect } from './layout';

/** Pale ice tint over the board while time is frozen. */
const OVERLAY_COLOR = 0xdff3ff;
const OVERLAY_ALPHA = 0.35;
const FADE_MS = 150;
/** Timer colour while frozen (CSS for Text). */
export const FREEZE_TIMER_COLOR = '#6ec8ff';

/**
 * Freeze look: a pale overlay over the board (one rectangle), the music cut at
 * once and faded back in when the freeze ends. The scene owns the timer colour
 * (it also flashes red on penalties) and asks `active` for the base colour.
 */
export class FreezeFx {
  private readonly overlay: Phaser.GameObjects.Rectangle;
  private on = false;
  private boardVisible = true;

  constructor(private readonly scene: Phaser.Scene, area: Rect) {
    this.overlay = scene.add
      .rectangle(area.x + area.w / 2, area.y + area.h / 2, area.w, area.h, OVERLAY_COLOR, 1)
      .setAlpha(0)
      .setVisible(false);
  }

  get active(): boolean {
    return this.on;
  }

  start(): void {
    audio.cutMusic();
    if (this.on) return;
    this.on = true;
    this.scene.tweens.killTweensOf(this.overlay);
    this.overlay.setAlpha(0).setVisible(this.boardVisible);
    motionTween(this.scene, { targets: this.overlay, alpha: OVERLAY_ALPHA, duration: FADE_MS });
  }

  /** Freeze over (ran out, or the board ended): overlay away, music fades back in. */
  stop(): void {
    if (!this.on) return;
    this.on = false;
    audio.restoreMusic();
    this.scene.tweens.killTweensOf(this.overlay);
    motionTween(this.scene, {
      targets: this.overlay,
      alpha: 0,
      duration: FADE_MS,
      onComplete: () => this.overlay.setVisible(false),
    });
  }

  /** Hidden with the board (pause); the freeze itself keeps its state. */
  setVisible(v: boolean): void {
    this.boardVisible = v;
    this.overlay.setVisible(v && (this.on || this.overlay.alpha > 0));
  }

  /** Immediate reset (new board / leaving the scene). */
  reset(): void {
    if (this.on) audio.restoreMusic();
    this.on = false;
    this.scene.tweens.killTweensOf(this.overlay);
    this.overlay.setAlpha(0).setVisible(false);
  }
}
