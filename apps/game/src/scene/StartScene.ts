import Phaser from 'phaser';
import type { Difficulty } from '@pisuar/core';
import type { Session } from '../session';
import { contains, type Rect } from './layout';
import { makeText, outlinedRect, PALETTE } from './placeholders';
import type { GameSceneData } from './GameScene';
import { App } from '@capacitor/app';
import { backAction } from '../backAction';
import { onBackButton } from '../lifecycle';
import { t } from '../i18n';
import { music } from '../music';
import { getSettings, getSettingsStore } from '../settings';
import { SettingsOverlay } from './SettingsOverlay';
import { difficultyLabel } from './pauseInfo';
import { GEAR_RECT } from './settingsLayout';
import { MenuBackdrop } from './menuBackdrop';

export interface StartSceneData {
  session: Session;
}

const BUTTONS: { d: Difficulty; rect: Rect }[] = [
  { d: 'easy', rect: { x: 100, y: 620, w: 520, h: 260 } },
  { d: 'medium', rect: { x: 700, y: 620, w: 520, h: 260 } },
  { d: 'hard', rect: { x: 1300, y: 620, w: 520, h: 260 } },
];

/** Ignore taps briefly so the tap that left the previous screen cannot start a run. */
const START_LOCK_MS = 300;

/**
 * Start screen: difficulty choice with each difficulty's record and the
 * balance. Always shown on launch and after a run (spec 5.4: no mid-run save).
 */
export class StartScene extends Phaser.Scene {
  private session!: Session;
  private lockedUntil = 0;
  private settingsOverlay!: SettingsOverlay;

  constructor() {
    super('StartScene');
  }

  init(data: StartSceneData): void {
    this.session = data.session;
  }

  create(): void {
    const { width, height } = this.scale;
    // Read fresh from the session on every visit (records/balance may have changed).
    const records = this.session.getRecords();
    this.lockedUntil = this.time.now + START_LOCK_MS;

    this.add.rectangle(width / 2, height / 2, width, height, PALETTE.background);
    const backdrop = new MenuBackdrop(this);
    backdrop.start();
    makeText(this, width / 2, 200, 120, 'Pisuar Chooser');
    makeText(this, width / 2, 360, 56, t('common.points', { n: this.session.getBalance() })).setColor(PALETTE.textDim);
    makeText(this, width / 2, 500, 64, t('start.chooseDifficulty'));

    const g = this.add.graphics();
    for (const b of BUTTONS) {
      outlinedRect(g, b.rect, PALETTE.button, 20);
      const cx = b.rect.x + b.rect.w / 2;
      makeText(this, cx, b.rect.y + 95, 80, difficultyLabel(b.d));
      makeText(this, cx, b.rect.y + 195, 48, t('common.record', { n: records[b.d] })).setColor(PALETTE.textDim);
    }

    this.drawGear();
    this.settingsOverlay = new SettingsOverlay(this, () => {
      this.lockedUntil = this.time.now + START_LOCK_MS;
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onTap(p.x, p.y));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.settingsOverlay.pointerMove(p.x));
    this.input.on('pointerup', () => this.settingsOverlay.pointerUp());
    const offBack = onBackButton(() => {
      if (this.settingsOverlay.visible) this.settingsOverlay.hide();
      else if (backAction('start', false) === 'exit') void App.exitApp();
    });
    // Music: one global loop; the volume follows the settings live.
    music.setVolume(getSettings().musicVolume);
    music.attach(this);
    const offSettings = getSettingsStore()?.subscribe((st) => music.setVolume(st.musicVolume));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      backdrop.stop();
      offBack();
      offSettings?.();
    });
  }

  /** Gear button drawn from shapes (a ring with teeth); opens the settings window. */
  private drawGear(): void {
    const cx = GEAR_RECT.x + GEAR_RECT.w / 2;
    const cy = GEAR_RECT.y + GEAR_RECT.h / 2;
    this.add.rectangle(cx, cy, GEAR_RECT.w, GEAR_RECT.h, PALETTE.button).setStrokeStyle(6, PALETTE.outline);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      this.add
        .rectangle(cx + Math.cos(a) * 36, cy + Math.sin(a) * 36, 20, 12, 0xdfe6ee)
        .setRotation(a);
    }
    this.add.circle(cx, cy, 28, 0xdfe6ee);
    this.add.circle(cx, cy, 12, PALETTE.button);
  }

  private onTap(x: number, y: number): void {
    if (this.settingsOverlay.pointerDown(x, y)) return;
    if (this.time.now < this.lockedUntil) return;
    if (contains(GEAR_RECT, x, y)) {
      this.settingsOverlay.show();
      return;
    }
    const b = BUTTONS.find((btn) => contains(btn.rect, x, y));
    if (!b) return;
    const data: GameSceneData = { session: this.session, game: this.session.newGame(b.d) };
    this.scene.start('GameScene', data);
  }
}
