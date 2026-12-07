import { BUTTON_CONFIRM, BUTTON_MEDIUM, drawStyledButton, overlayBackground } from './buttonStyle';
import { CharacterRig } from './CharacterRig';
import { rigTexturesReady } from './RigLayer';
import Phaser from 'phaser';
import { motionTween } from './motion';
import { t } from '../i18n';
import type { GameState } from '@pisuar/core';
import { contains, type Rect } from './layout';
import { continueInfo } from './perkInfo';
import { SUMMARY_HERO_RECT, SUMMARY_STATS_X, summaryButtons, summaryInfo } from './summaryInfo';
import { makeText, PALETTE } from './placeholders';

/**
 * Ignore taps on the summary for this long after it opens, so the tap that
 * caused the timeout (an occupied urinal) cannot dismiss it. The "wetting"
 * animation runs in the same window.
 */
export const SUMMARY_LOCK_MS = 600;

/** Top of the wet patch, as a fraction of the hero box height (the pants' crotch). */
const STAIN_Y = 0.6;
const SHAKE_PX = 6;
const SHAKE_MS = 70;

export interface SummaryHandlers {
  onContinue(): void;
  onOk(): void;
}

/**
 * Game-over overlay: a big, very unhappy hero on the left (wet after a timeout),
 * the run's stats to his right, then Kontynuuj (yellow, timeout only) and Menu (green).
 */
export class SummaryOverlay {
  private readonly root: Phaser.GameObjects.Container;
  private readonly panel: Phaser.GameObjects.Container;
  private readonly hero: CharacterRig | null = null;
  /** Wet patch that spreads over the pants after a timeout. */
  private readonly stain: Phaser.GameObjects.Ellipse;
  private shake: Phaser.Tweens.Tween | null = null;
  private readonly titleText: Phaser.GameObjects.Text;
  private readonly solvedText: Phaser.GameObjects.Text;
  private readonly recordText: Phaser.GameObjects.Text;
  private readonly continueBg: Phaser.GameObjects.Graphics;
  private readonly continueText: Phaser.GameObjects.Text;
  private readonly menuG: Phaser.GameObjects.Graphics;
  private readonly menuText: Phaser.GameObjects.Text;
  private buttons = summaryButtons(false);
  private lockedAt = 0;
  /** Scene time until which taps are ignored. */
  get lockedUntil(): number {
    return this.lockedAt;
  }
  private continueEnabled = false;
  private lastLayout: string | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly handlers: SummaryHandlers,
  ) {
    const { width } = scene.scale;
    const add = scene.add;
    const r = SUMMARY_HERO_RECT;
    this.root = add.container(0, 0).setDepth(100).setVisible(false);
    this.root.add(overlayBackground(scene));
    this.titleText = makeText(scene, width / 2, 175, 84, t('summary.peed')).setColor(PALETTE.textBad);
    this.root.add(this.titleText);

    if (rigTexturesReady(scene, 'hero')) {
      this.hero = new CharacterRig(scene, 'hero');
      this.hero.place(r);
      this.root.add(this.hero.container);
    } else {
      this.root.add(
        add.rectangle(r.x + r.w / 2, r.y + r.h, r.w * 0.5, r.h * 0.9, PALETTE.hero).setOrigin(0.5, 1).setStrokeStyle(6, PALETTE.outline),
      );
    }
    this.stain = add.ellipse(r.x + r.w / 2, r.y + r.h * STAIN_Y, r.w * 0.2, r.h * 0.16, PALETTE.wet, 0.85).setOrigin(0.5, 0);
    this.root.add(this.stain);

    this.panel = add.container(0, 0);
    const label = (y: number, key: 'summary.solvedLabel' | 'summary.recordLabel') =>
      makeText(scene, SUMMARY_STATS_X, y, 48, t(key)).setOrigin(0, 0.5).setColor(PALETTE.textDim);
    const solvedLabel = label(320, 'summary.solvedLabel');
    this.solvedText = makeText(scene, SUMMARY_STATS_X, 420, 140).setOrigin(0, 0.5);
    const recordLabel = label(560, 'summary.recordLabel');
    this.recordText = makeText(scene, SUMMARY_STATS_X, 660, 140).setOrigin(0, 0.5).setColor(PALETTE.textGood);
    this.continueBg = add.graphics();
    this.continueText = makeText(scene, 0, 0, 52);
    this.menuG = add.graphics();
    this.menuText = makeText(scene, 0, 0, 60, t('summary.menu'));
    this.panel.add([solvedLabel, this.solvedText, recordLabel, this.recordText, this.continueBg, this.continueText, this.menuG, this.menuText]);
    this.root.add(this.panel);
  }

  get visible(): boolean {
    return this.root.visible;
  }

  show(s: Readonly<GameState>): void {
    this.scene.tweens.killTweensOf([this.stain, this.panel]);
    this.lockedAt = this.scene.time.now + SUMMARY_LOCK_MS;
    this.refresh(s);
    this.root.setVisible(true);
    this.panel.setAlpha(0);
    this.startHero();
    if (!summaryInfo(s).wet) {
      // Voluntary end of turn: no accident, so no stain.
      this.stain.setVisible(false);
    } else {
      this.stain.setVisible(true).setScale(1, 0);
      motionTween(this.scene, { targets: this.stain, scaleY: 1, duration: SUMMARY_LOCK_MS, ease: 'Sine.easeOut' });
    }
    motionTween(this.scene, {
      targets: this.panel,
      alpha: 1,
      delay: SUMMARY_LOCK_MS * 0.6,
      duration: SUMMARY_LOCK_MS * 0.4,
    });
  }

  hide(): void {
    this.scene.tweens.killTweensOf([this.stain, this.panel]);
    this.stopHero();
    this.root.setVisible(false);
  }

  /** Hung head, stiff arms, and a small angry tremble. */
  private startHero(): void {
    if (!this.hero) return;
    this.stopHero();
    this.hero.place(SUMMARY_HERO_RECT);
    this.hero.setPose('upset');
    const x = this.hero.container.x;
    this.shake = motionTween(this.scene, {
      targets: this.hero.container,
      x: { from: x - SHAKE_PX, to: x + SHAKE_PX },
      duration: SHAKE_MS,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });
  }

  private stopHero(): void {
    this.shake?.stop();
    this.shake = null;
    this.hero?.stop();
  }

  /** Texts and the Kontynuuj state from a state snapshot. */
  refresh(s: Readonly<GameState>): void {
    const info = continueInfo(s);
    const sum = summaryInfo(s);
    this.titleText.setText(sum.title).setColor(sum.wet ? PALETTE.textBad : PALETTE.text);
    this.continueEnabled = info.enabled;
    this.solvedText.setText(String(s.playerLevel));
    this.recordText.setText(String(s.record));
    this.continueText.setText(info.label);
    // After a voluntary "Zakończ turę" there is no Kontynuuj at all.
    const layout = `${s.endedByPlayer}|${info.enabled}`;
    if (layout === this.lastLayout) return;
    this.lastLayout = layout;
    this.buttons = summaryButtons(s.endedByPlayer);
    const { menu, cont } = this.buttons;
    this.menuG.clear();
    drawStyledButton(this.menuG, menu, BUTTON_CONFIRM);
    this.menuText.setPosition(menu.x + menu.w / 2, menu.y + menu.h / 2);
    this.continueBg.clear();
    this.continueBg.setVisible(cont !== null);
    this.continueText.setVisible(cont !== null);
    if (cont) {
      drawStyledButton(this.continueBg, cont, info.enabled ? BUTTON_MEDIUM : PALETTE.buttonDisabled);
      this.continueText.setPosition(cont.x + cont.w / 2, cont.y + cont.h / 2);
      this.continueText.setColor(info.enabled ? PALETTE.text : PALETTE.textDim);
    }
  }

  /** Handles a tap while visible; returns true when the overlay consumed it. */
  tap(x: number, y: number): boolean {
    if (!this.root.visible) return false;
    if (this.scene.time.now < this.lockedAt) return true;
    const { menu, cont } = this.buttons;
    if (cont && contains(cont, x, y)) {
      if (this.continueEnabled) this.handlers.onContinue();
    } else if (contains(menu, x, y)) {
      this.handlers.onOk();
    }
    return true;
  }
}
