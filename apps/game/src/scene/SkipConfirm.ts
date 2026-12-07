import type Phaser from 'phaser';
import { t } from '../i18n';
import { BUTTON_CANCEL, BUTTON_CONFIRM, drawStyledButton, overlayBackground } from './buttonStyle';
import { contains } from './layout';
import { makeText } from './placeholders';
import { CONFIRM_NO_RECT, CONFIRM_YES_RECT } from './tutorialLayout';

/** Above the top bar (110) and the reaction layer (500), below the perf overlay (1000). */
const DEPTH = 700;
export const CONFIRM_LOCK_MS = 300;

/** "Skip the tutorial?" window, styled like pause/settings. */
export class SkipConfirm {
  private readonly root: Phaser.GameObjects.Container;
  private lockedUntil = 0;

  constructor(private readonly scene: Phaser.Scene) {
    const { width } = scene.scale;
    this.root = scene.add.container(0, 0).setDepth(DEPTH).setVisible(false);
    this.root.add(overlayBackground(scene));
    this.root.add(makeText(scene, width / 2, 400, 100, t('tutorial.skipTitle')));
    const g = scene.add.graphics();
    drawStyledButton(g, CONFIRM_YES_RECT, BUTTON_CONFIRM);
    drawStyledButton(g, CONFIRM_NO_RECT, BUTTON_CANCEL);
    this.root.add(g);
    for (const [r, key] of [[CONFIRM_YES_RECT, 'tutorial.skipYes'], [CONFIRM_NO_RECT, 'tutorial.skipNo']] as const) {
      this.root.add(makeText(scene, r.x + r.w / 2, r.y + r.h / 2, 56, t(key)));
    }
  }

  get visible(): boolean {
    return this.root.visible;
  }

  show(): void {
    this.lockedUntil = this.scene.time.now + CONFIRM_LOCK_MS;
    this.root.setVisible(true);
  }

  hide(): void {
    this.root.setVisible(false);
  }

  /** Eats every tap while visible; says which button was hit. */
  tap(x: number, y: number): 'yes' | 'no' | 'consumed' {
    if (!this.root.visible || this.scene.time.now < this.lockedUntil) return 'consumed';
    if (contains(CONFIRM_YES_RECT, x, y)) return 'yes';
    if (contains(CONFIRM_NO_RECT, x, y)) return 'no';
    return 'consumed';
  }
}
