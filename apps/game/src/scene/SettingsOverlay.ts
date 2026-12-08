import { BUTTON_CONFIRM, drawStyledButton, overlayBackground } from './buttonStyle';
import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import { t } from '../i18n';
import { getSettings, getSettingsStore } from '../settings';
import { contains, type Rect } from './layout';
import { makeText, outlinedRect, PALETTE } from './placeholders';
import { audio } from '../audioEngine';
import { CHECKBOX_RECT, CLOSE_RECT, SFX_SLIDER_TRACK, SLIDER_TRACK, sliderKnobX, sliderValueAt } from './settingsLayout';

/** The tap that opened the window must not hit a control. */
const LOCK_MS = 250;
/** Generous touch area around the thin slider track. */
const hitArea = (t: Rect): Rect => ({ x: t.x - 50, y: t.y - 60, w: t.w + 100, h: t.h + 120 });
const SLIDER_HIT = hitArea(SLIDER_TRACK);
const SFX_HIT = hitArea(SFX_SLIDER_TRACK);
const KNOB_R = 34;

/** Modal settings window: music volume slider, "disable animations" checkbox, close button. */
export class SettingsOverlay {
  private readonly root: Phaser.GameObjects.Container;
  private readonly fill: Phaser.GameObjects.Rectangle;
  private readonly knob: Phaser.GameObjects.Arc;
  private readonly valueText: Phaser.GameObjects.Text;
  private readonly sfxFill: Phaser.GameObjects.Rectangle;
  private readonly sfxKnob: Phaser.GameObjects.Arc;
  private readonly sfxValueText: Phaser.GameObjects.Text;
  private readonly check: Phaser.GameObjects.Rectangle;
  private dragging: 'music' | 'sfx' | null = null;
  private lockedUntil = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onClose: () => void,
  ) {
    const add = scene.add;
    const cx = GAME_WIDTH / 2;
    this.root = add.container(0, 0).setDepth(95).setVisible(false);
    this.root.add(overlayBackground(scene));
    this.root.add(makeText(scene, cx, 210, 100, t('settings.title')));

    this.root.add(makeText(scene, cx, 320, 56, t('settings.music')));
    this.root.add(
      add.rectangle(SLIDER_TRACK.x, SLIDER_TRACK.y, SLIDER_TRACK.w, SLIDER_TRACK.h, PALETTE.buttonDisabled).setOrigin(0, 0),
    );
    this.fill = add.rectangle(SLIDER_TRACK.x, SLIDER_TRACK.y, 0, SLIDER_TRACK.h, PALETTE.best).setOrigin(0, 0);
    this.root.add(this.fill);
    this.knob = add
      .circle(SLIDER_TRACK.x, SLIDER_TRACK.y + SLIDER_TRACK.h / 2, KNOB_R, 0xffffff)
      .setStrokeStyle(6, PALETTE.outline);
    this.root.add(this.knob);
    this.valueText = makeText(scene, SLIDER_TRACK.x + SLIDER_TRACK.w + 110, SLIDER_TRACK.y + SLIDER_TRACK.h / 2, 56, '');
    this.root.add(this.valueText);

    this.root.add(makeText(scene, cx, 470, 56, t('settings.sfx')));
    this.root.add(
      add.rectangle(SFX_SLIDER_TRACK.x, SFX_SLIDER_TRACK.y, SFX_SLIDER_TRACK.w, SFX_SLIDER_TRACK.h, PALETTE.buttonDisabled).setOrigin(0, 0),
    );
    this.sfxFill = add.rectangle(SFX_SLIDER_TRACK.x, SFX_SLIDER_TRACK.y, 0, SFX_SLIDER_TRACK.h, PALETTE.best).setOrigin(0, 0);
    this.root.add(this.sfxFill);
    this.sfxKnob = add
      .circle(SFX_SLIDER_TRACK.x, SFX_SLIDER_TRACK.y + SFX_SLIDER_TRACK.h / 2, KNOB_R, 0xffffff)
      .setStrokeStyle(6, PALETTE.outline);
    this.root.add(this.sfxKnob);
    this.sfxValueText = makeText(scene, SFX_SLIDER_TRACK.x + SFX_SLIDER_TRACK.w + 110, SFX_SLIDER_TRACK.y + SFX_SLIDER_TRACK.h / 2, 56, '');
    this.root.add(this.sfxValueText);

    const box = add
      .rectangle(CHECKBOX_RECT.x, CHECKBOX_RECT.y, CHECKBOX_RECT.w, CHECKBOX_RECT.h, PALETTE.button)
      .setOrigin(0, 0)
      .setStrokeStyle(6, PALETTE.outline);
    this.root.add(box);
    this.check = add
      .rectangle(
        CHECKBOX_RECT.x + CHECKBOX_RECT.w / 2,
        CHECKBOX_RECT.y + CHECKBOX_RECT.h / 2,
        CHECKBOX_RECT.w * 0.55,
        CHECKBOX_RECT.h * 0.55,
        PALETTE.best,
      )
      .setStrokeStyle(4, PALETTE.outline);
    this.root.add(this.check);
    this.root.add(
      makeText(scene, CHECKBOX_RECT.x + CHECKBOX_RECT.w + 40, CHECKBOX_RECT.y + CHECKBOX_RECT.h / 2, 56, t('settings.disableAnimations'))
        .setOrigin(0, 0.5),
    );

    const g = add.graphics();
    drawStyledButton(g, CLOSE_RECT, BUTTON_CONFIRM);
    this.root.add(g);
    this.root.add(makeText(scene, CLOSE_RECT.x + CLOSE_RECT.w / 2, CLOSE_RECT.y + CLOSE_RECT.h / 2, 60, t('common.close')));
  }

  get visible(): boolean {
    return this.root.visible;
  }

  show(): void {
    this.lockedUntil = this.scene.time.now + LOCK_MS;
    this.dragging = null;
    this.render();
    this.root.setVisible(true);
  }

  hide(): void {
    this.dragging = null;
    this.root.setVisible(false);
  }

  /** Modal: while visible every press is consumed (returns true). */
  pointerDown(x: number, y: number): boolean {
    if (!this.root.visible) return false;
    if (this.scene.time.now < this.lockedUntil) return true;
    if (contains(SLIDER_HIT, x, y)) {
      this.dragging = 'music';
      this.setVolume('music', x);
    } else if (contains(SFX_HIT, x, y)) {
      this.dragging = 'sfx';
      this.setVolume('sfx', x);
    } else if (contains(CHECKBOX_RECT, x, y)) {
      void getSettingsStore()?.update({ animationsDisabled: !getSettings().animationsDisabled });
      this.render();
    } else if (contains(CLOSE_RECT, x, y)) {
      audio.playCue('btnGreen');
      audio.playCue('pop');
      this.hide();
      this.onClose();
    }
    return true;
  }

  pointerMove(x: number): void {
    if (this.dragging) this.setVolume(this.dragging, x);
  }

  pointerUp(): void {
    // Let the player hear the new effects level.
    if (this.dragging === 'sfx') audio.playCue('pop');
    this.dragging = null;
  }

  private setVolume(which: 'music' | 'sfx', x: number): void {
    if (which === 'music') void getSettingsStore()?.update({ musicVolume: sliderValueAt(SLIDER_TRACK, x) });
    else void getSettingsStore()?.update({ sfxVolume: sliderValueAt(SFX_SLIDER_TRACK, x) });
    this.render();
  }

  private render(): void {
    const s = getSettings();
    const kx = sliderKnobX(SLIDER_TRACK, s.musicVolume);
    this.fill.setSize(kx - SLIDER_TRACK.x, SLIDER_TRACK.h);
    this.knob.setX(kx);
    this.valueText.setText(String(s.musicVolume));
    const sx = sliderKnobX(SFX_SLIDER_TRACK, s.sfxVolume);
    this.sfxFill.setSize(sx - SFX_SLIDER_TRACK.x, SFX_SLIDER_TRACK.h);
    this.sfxKnob.setX(sx);
    this.sfxValueText.setText(String(s.sfxVolume));
    this.check.setVisible(s.animationsDisabled);
  }
}
