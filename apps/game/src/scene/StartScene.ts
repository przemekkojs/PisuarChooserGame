import Phaser from 'phaser';
import type { Session } from '../session';
import { contains } from './layout';
import { makeText, outlinedRect, PALETTE } from './placeholders';
import type { GameSceneData } from './GameScene';
import { App } from '@capacitor/app';
import { backAction } from '../backAction';
import { onBackButton } from '../lifecycle';
import { t } from '../i18n';
import { audio } from '../audioEngine';
import { buttonCue } from '../uiSound';
import { SettingsOverlay } from './SettingsOverlay';
import { GEAR_RECT, HELP_RECT } from './settingsLayout';
import { MenuBackdrop } from './menuBackdrop';
import { MENU_BUTTONS, MENU_BUTTON_ALPHA, MENU_TITLE_Y, menuButtonLabel } from './menuButtons';
import { TopBar, drawShopIcon } from './TopBar';
import { drawStyledButton } from './buttonStyle';
import { BAR_DEPTH, shopIconRect } from './topBarLayout';
import type { ShopSceneData } from './ShopScene';
import { GiftUnpackOverlay } from './GiftUnpackOverlay';

export interface StartSceneData {
  session: Session;
}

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
  private gifts!: GiftUnpackOverlay;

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
    makeText(this, width / 2, MENU_TITLE_Y, 120, 'Pisuar Chooser');
    const topBar = new TopBar(this);
    topBar.setBalance(this.session.getBalance());

    const g = this.add.graphics();
    for (const b of MENU_BUTTONS) {
      drawStyledButton(g, b.rect, b.fill);
      makeText(this, b.rect.x + b.rect.w / 2, b.rect.y + b.rect.h / 2, 64, menuButtonLabel(b.d, records[b.d]));
    }
    g.setAlpha(MENU_BUTTON_ALPHA);

    this.drawGear();
    this.drawHelp();
    drawShopIcon(this, shopIconRect('menu'), PALETTE.button, PALETTE.outline);
    this.settingsOverlay = new SettingsOverlay(this, () => {
      this.lockedUntil = this.time.now + START_LOCK_MS;
    });
    this.gifts = new GiftUnpackOverlay(this, () => {
      topBar.setBalance(this.session.getBalance());
      this.lockedUntil = this.time.now + START_LOCK_MS;
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onTap(p.x, p.y));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.settingsOverlay.pointerMove(p.x));
    this.input.on('pointerup', () => this.settingsOverlay.pointerUp());
    const offBack = onBackButton(() => {
      if (this.gifts.visible) this.gifts.back();
      else if (this.settingsOverlay.visible) {
        this.settingsOverlay.hide();
        audio.playCue('pop');
      }
      else if (backAction('start', false) === 'exit') void App.exitApp();
    });
    // Music: the menu theme is shared with the tutorial, so it keeps playing across them.
    audio.setTheme('menu');
    this.openPendingGifts();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      backdrop.stop();
      offBack();
    });
  }

  /**
   * Boxes won (or bought) in the last runs: one `openGifts` call rolls and credits them all
   * up front; the overlay only shows the results. Nothing pending: no overlay, no delay.
   */
  private openPendingGifts(): void {
    const n = this.session.getPendingGifts();
    if (n <= 0) return;
    this.gifts.show(t('gift.title', { n }), n);
    // openGifts never rejects (the save queue swallows storage errors); should that ever
    // break, close the overlay rather than leave the menu stuck behind closed boxes.
    this.session.openGifts().then(
      (prizes) => {
        if (this.sys.isActive()) this.gifts.play(prizes);
      },
      () => {
        if (this.sys.isActive()) this.gifts.dismiss();
      },
    );
  }

  /** Gear button drawn from shapes (a ring with teeth); opens the settings window. */
  private drawGear(): void {
    const cx = GEAR_RECT.x + GEAR_RECT.w / 2;
    const cy = GEAR_RECT.y + GEAR_RECT.h / 2;
    const k = GEAR_RECT.w / 120; // shapes were tuned for a 120 px button
    this.add.rectangle(cx, cy, GEAR_RECT.w, GEAR_RECT.h, PALETTE.button).setStrokeStyle(6, PALETTE.outline).setDepth(BAR_DEPTH);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      this.add
        .rectangle(cx + Math.cos(a) * 36 * k, cy + Math.sin(a) * 36 * k, 20 * k, 12 * k, 0xdfe6ee)
        .setRotation(a)
        .setDepth(BAR_DEPTH);
    }
    this.add.circle(cx, cy, 28 * k, 0xdfe6ee).setDepth(BAR_DEPTH);
    this.add.circle(cx, cy, 12 * k, PALETTE.button).setDepth(BAR_DEPTH);
  }

  /** "?" button right of the gear; replays the tutorial. */
  private drawHelp(): void {
    const r = HELP_RECT;
    this.add.rectangle(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h, PALETTE.button).setStrokeStyle(6, PALETTE.outline).setDepth(BAR_DEPTH);
    makeText(this, r.x + r.w / 2, r.y + r.h / 2, 72, '?').setDepth(BAR_DEPTH);
  }

  private onTap(x: number, y: number): void {
    if (this.gifts.pointerDown(x, y)) return;
    if (this.settingsOverlay.pointerDown(x, y)) return;
    if (this.time.now < this.lockedUntil) return;
    if (contains(GEAR_RECT, x, y)) {
      audio.playCue('pop');
      this.settingsOverlay.show();
      return;
    }
    if (contains(HELP_RECT, x, y)) {
      audio.playCue('pop');
      this.scene.start('TutorialScene', { session: this.session, firstRun: false });
      return;
    }
    if (contains(shopIconRect('menu'), x, y)) {
      audio.playCue('pop');
      const data: ShopSceneData = { inRun: false, session: this.session };
      this.scene.start('ShopScene', data);
      return;
    }
    const b = MENU_BUTTONS.find((btn) => contains(btn.rect, x, y));
    if (!b) return;
    audio.playCue(buttonCue(b.fill));
    audio.playCue('pop');
    const data: GameSceneData = { session: this.session, game: this.session.newGame(b.d) };
    this.scene.start('GameScene', data);
  }
}
