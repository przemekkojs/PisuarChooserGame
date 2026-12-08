import { BUTTON_CANCEL, BUTTON_CONFIRM, drawStyledButton, overlayBackground } from './buttonStyle';
import Phaser from 'phaser';
import type { GameState } from '@pisuar/core';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import { t } from '../i18n';
import { contains, type Rect } from './layout';
import { pauseLines } from './pauseInfo';
import { makeText } from './placeholders';
import { CharacterRig } from './CharacterRig';
import { rigTexturesReady } from './RigLayer';
import { motionTween } from './motion';

/** Ignore taps this long after opening (the tap on the pause button must not hit a button). */
export const PAUSE_LOCK_MS = 300;

const BTN_W = 520;
const BTN_H = 130;
const BTN_Y = GAME_HEIGHT - 130 - BTN_H;
const RESUME_RECT: Rect = { x: GAME_WIDTH / 2 - BTN_W - 30, y: BTN_Y, w: BTN_W, h: BTN_H };
const END_RECT: Rect = { x: GAME_WIDTH / 2 + 30, y: BTN_Y, w: BTN_W, h: BTN_H };
/** Hero on the left, stats to the right of him, between the title and the buttons. */
const HERO_RECT: Rect = { x: 420, y: 300, w: 360, h: 460 };
const INFO_X = 880;
const INFO_Y = 530;
/** Side-to-side fidget of the hero who badly needs to go. */
const WIGGLE_PX = 10;
const WIGGLE_MS = 200;

export interface PauseHandlers {
  onResume(): void;
  onEndRun(): void;
}

/**
 * Pause menu. The background is fully opaque on purpose: the board must not
 * be studied while the clock is stopped.
 */
export class PauseOverlay {
  private readonly root: Phaser.GameObjects.Container;
  private readonly info: Phaser.GameObjects.Text;
  private readonly hero: CharacterRig | null = null;
  private wiggle: Phaser.Tweens.Tween | null = null;
  private lockedUntil = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly handlers: PauseHandlers,
  ) {
    const { width, height } = scene.scale;
    const add = scene.add;
    this.root = add.container(0, 0).setDepth(90).setVisible(false);
    this.root.add(overlayBackground(scene));
    this.root.add(makeText(scene, width / 2, 215, 110, t('pause.title')));
    if (rigTexturesReady(scene, 'hero')) {
      this.hero = new CharacterRig(scene, 'hero');
      this.hero.place(HERO_RECT);
      this.root.add(this.hero.container);
    }
    this.info = makeText(scene, INFO_X, INFO_Y, 56).setOrigin(0, 0.5).setLineSpacing(16);
    this.root.add(this.info);
    const g = add.graphics();
    drawStyledButton(g, RESUME_RECT, BUTTON_CONFIRM);
    drawStyledButton(g, END_RECT, BUTTON_CANCEL);
    this.root.add(g);
    this.root.add(makeText(scene, RESUME_RECT.x + BTN_W / 2, RESUME_RECT.y + BTN_H / 2, 56, t('pause.resume')));
    this.root.add(makeText(scene, END_RECT.x + BTN_W / 2, END_RECT.y + BTN_H / 2, 56, t('pause.endRun')));
  }

  get visible(): boolean {
    return this.root.visible;
  }

  show(s: Readonly<GameState>): void {
    this.lockedUntil = this.scene.time.now + PAUSE_LOCK_MS;
    this.info.setText(pauseLines(s).join('\n'));
    this.root.setVisible(true);
    this.startHero();
  }

  hide(): void {
    this.root.setVisible(false);
    this.stopHero();
  }

  /** The hero fidgets in place, hands in front: he really needs to go. */
  private startHero(): void {
    if (!this.hero || this.wiggle) return;
    this.hero.place(HERO_RECT);
    this.hero.setPose('needy');
    const x = this.hero.container.x;
    this.wiggle = motionTween(this.scene, {
      targets: this.hero.container,
      x: { from: x - WIGGLE_PX, to: x + WIGGLE_PX },
      duration: WIGGLE_MS,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });
  }

  private stopHero(): void {
    this.wiggle?.stop();
    this.wiggle = null;
    this.hero?.stop();
  }

  /** Handles a tap while visible; returns true when the overlay consumed it. */
  tap(x: number, y: number): boolean {
    if (!this.root.visible) return false;
    if (this.scene.time.now < this.lockedUntil) return true;
    if (contains(RESUME_RECT, x, y)) this.handlers.onResume();
    else if (contains(END_RECT, x, y)) this.handlers.onEndRun();
    return true;
  }
}
