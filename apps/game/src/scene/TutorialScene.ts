import Phaser from 'phaser';
import { bestIndices } from '@pisuar/core';
import type { Board } from '@pisuar/core';
import { IMAGE_SIZES } from '../assets';
import { audio } from '../audioEngine';
import { t } from '../i18n';
import { onBackButton } from '../lifecycle';
import type { Session } from '../session';
import { getSettings, getSettingsStore } from '../settings';
import { BoardFx } from './BoardFx';
import { BUTTON_CONFIRM, drawStyledButton } from './buttonStyle';
import { CharacterRig } from './CharacterRig';
import { GoodBanner } from './GoodBanner';
import { contains, standRect, type Rect } from './layout';
import { motionTween } from './motion';
import { hasTexture, makeText, outlinedRect, PALETTE, stretchImage } from './placeholders';
import { ReactionFx } from './ReactionFx';
import { RigLayer, rigTexturesReady } from './RigLayer';
import { rigKindOf } from './rigData';
import { SkipConfirm } from './SkipConfirm';
import { drawSlot } from './slotView';
import { TopBar } from './TopBar';
import { BAR_DEPTH } from './topBarLayout';
import { classifyGesture, hitTarget } from './tutorialInput';
import { afterBack, isLast, nextIndex, prevIndex } from './tutorialFlow';
import {
  boardRects, DOTS_Y, dotX, NEXT_RECT, PLAY_RECT, PREV_RECT, RETRY_RECT, SKIP_RECT, TEXT_POS, TITLE_POS,
} from './tutorialLayout';
import { judgePick, puzzleOutcome, SLIDES, type Slide } from './tutorialSlides';

export interface TutorialSceneData {
  session: Session;
  /** First launch: finishing or skipping marks the tutorial as seen. */
  firstRun: boolean;
}

const LOCK_MS = 300;
const FADE_MS = 200;
const HILITE = 0xf5c542;
const WRONG_TEXT = '#ff8a8a';

/** Tutorial: data-driven slides rendered with the game's own board pieces. */
export class TutorialScene extends Phaser.Scene {
  private session!: Session;
  private firstRun = false;
  private index = 0;
  private lockedUntil = 0;
  private rects: Rect[] = [];
  private board: Board = [];
  private resolved = false;
  private objects: Phaser.GameObjects.GameObject[] = [];
  private heroRig: CharacterRig | null = null;
  private down: { x: number; y: number } | null = null;

  private rigLayer!: RigLayer;
  private boardFx!: BoardFx;
  private reactionFx!: ReactionFx;
  private banner!: GoodBanner;
  private confirm!: SkipConfirm;
  private title!: Phaser.GameObjects.Text;
  private body!: Phaser.GameObjects.Text;
  private dots!: Phaser.GameObjects.Graphics;
  private prevBtn!: Phaser.GameObjects.Graphics;
  private nextBtn!: Phaser.GameObjects.Graphics;
  private playBtn!: Phaser.GameObjects.Container;
  private retryBtn!: Phaser.GameObjects.Container;

  constructor() {
    super('TutorialScene');
  }

  init(data: TutorialSceneData): void {
    this.session = data.session;
    this.firstRun = data.firstRun;
    this.index = 0;
    this.objects = [];
    this.heroRig = null;
    this.down = null;
  }

  create(): void {
    const { width, height } = this.scale;
    this.lockedUntil = this.time.now + LOCK_MS;
    audio.setTheme('menu');
    this.add.rectangle(width / 2, height / 2, width, height, PALETTE.background);
    if (hasTexture(this, 'bg_wall')) stretchImage(this, 'bg_wall', { x: 0, y: 0, w: width, h: height });
    if (hasTexture(this, 'bg_floor')) {
      const floorH = IMAGE_SIZES.bg_floor!.h;
      stretchImage(this, 'bg_floor', { x: 0, y: height - floorH, w: width, h: floorH });
    }
    this.rigLayer = new RigLayer(this);
    this.boardFx = new BoardFx(this);
    // Slot images are rebuilt per slide (later in display order): keep people and effects above them.
    this.rigLayer.container.setDepth(20);
    this.boardFx.container.setDepth(30);
    this.reactionFx = new ReactionFx(this, undefined, (rig) => this.rigLayer.isLive(rig));
    this.banner = new GoodBanner(this);

    new TopBar(this).setBalance(this.session.getBalance());
    this.button(SKIP_RECT, PALETTE.button).setDepth(BAR_DEPTH);
    makeText(this, SKIP_RECT.x + SKIP_RECT.w / 2, SKIP_RECT.y + SKIP_RECT.h / 2, 48, t('tutorial.skip')).setDepth(BAR_DEPTH);

    this.title = makeText(this, TITLE_POS.x, TITLE_POS.y, 96);
    this.body = makeText(this, TEXT_POS.x, TEXT_POS.y, 48)
      .setAlign('center')
      .setWordWrapWidth(1500)
      .setLineSpacing(10);
    this.dots = this.add.graphics();
    this.prevBtn = this.arrow(PREV_RECT, -1);
    this.nextBtn = this.arrow(NEXT_RECT, 1);
    this.playBtn = this.labelButton(PLAY_RECT, BUTTON_CONFIRM, t('tutorial.play'));
    this.retryBtn = this.labelButton(RETRY_RECT, PALETTE.button, t('tutorial.retry'), 40);
    this.confirm = new SkipConfirm(this);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => (this.down = { x: p.x, y: p.y }));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onUp(p.x, p.y));
    const offBack = onBackButton(() => {
      audio.playCue('pop');
      if (afterBack(this.confirm.visible) === 'openConfirm') this.confirm.show();
      else this.confirm.hide();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      offBack();
      this.clearSlide();
      this.reactionFx.dispose();
      this.banner.hide();
      this.boardFx.clear();
      this.rigLayer.clear();
      this.tweens.killAll();
    });
    this.showSlide(0, false);
  }

  private button(r: Rect, fill: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    drawStyledButton(g, r, fill);
    return g;
  }

  private arrow(r: Rect, dir: 1 | -1): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    outlinedRect(g, r, PALETTE.button, 12);
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const a = r.w * 0.22;
    g.fillStyle(0xdfe6ee, 1);
    g.fillTriangle(cx + dir * a, cy, cx - dir * a, cy - a * 1.1, cx - dir * a, cy + a * 1.1);
    return g;
  }

  private labelButton(r: Rect, fill: number, label: string, size = 64): Phaser.GameObjects.Container {
    const g = this.button(r, fill);
    const txt = makeText(this, r.x + r.w / 2, r.y + r.h / 2, size, label);
    return this.add.container(0, 0, [g, txt]).setVisible(false);
  }

  private get slide(): Slide {
    return SLIDES[this.index]!;
  }

  private clearSlide(): void {
    this.reactionFx.clear();
    this.banner.hide();
    this.tweens.killTweensOf(this.objects);
    for (const o of this.objects) o.destroy();
    this.objects = [];
    if (this.heroRig) {
      this.heroRig.stop();
      this.heroRig.destroy();
      this.heroRig = null;
    }
    this.boardFx.clear();
    this.rigLayer.clear();
  }

  private showSlide(i: number, animate = true): void {
    this.index = i;
    this.clearSlide();
    this.resolved = false;
    const slide = this.slide;
    this.board = slide.board;
    this.rects = boardRects(slide.board.length);
    slide.board.forEach((s, k) => {
      drawSlot(this, s, this.rects[k]!, (o) => {
        this.objects.push(o);
        return o;
      });
    });
    this.rigLayer.sync(slide.board, this.rects, (k) => {
      const kind = slide.board[k]?.occupant ? rigKindOf(slide.board[k]!.occupant!.kind) : null;
      return kind !== null && rigTexturesReady(this, kind);
    });
    this.boardFx.setBoard(slide.board, this.rects);
    if (slide.kind === 'info') {
      for (const k of slide.highlight ?? []) this.highlight(k);
      if (slide.hero !== undefined && rigTexturesReady(this, 'hero')) {
        const rig = new CharacterRig(this, 'hero');
        rig.place(standRect(this.rects[slide.hero]!));
        rig.startIdle(0);
        this.heroRig = rig;
      }
    }
    this.title.setText(t(slide.titleKey));
    this.setBody(slide.kind === 'puzzle' ? t('tutorial.tapHint') : t(slide.textKey));
    this.updateChrome();
    if (animate && !getSettings().animationsDisabled) {
      const fading = [...this.objects, this.rigLayer.container, this.boardFx.container, ...(this.heroRig ? [this.heroRig.container] : [])];
      for (const o of fading) (o as unknown as { setAlpha(a: number): void }).setAlpha(0);
      motionTween(this, { targets: fading, alpha: 1, duration: FADE_MS });
    }
  }

  private setBody(text: string, color: string = PALETTE.text): void {
    this.body.setText(text).setColor(color);
  }

  private highlight(k: number): void {
    const r = this.rects[k]!;
    const box = this.add
      .rectangle(r.x + r.w / 2, r.y + r.h / 2, r.w + 12, r.h * 1.15)
      .setStrokeStyle(10, HILITE)
      .setDepth(40);
    this.objects.push(box);
    motionTween(this, { targets: box, alpha: 0.35, duration: 500, yoyo: true, repeat: -1 });
  }

  private updateChrome(): void {
    const n = SLIDES.length;
    const last = isLast(this.index, n);
    this.prevBtn.setVisible(this.index > 0);
    this.nextBtn.setVisible(!last);
    this.playBtn.setVisible(last);
    this.retryBtn.setVisible(false);
    this.dots.clear();
    for (let k = 0; k < n; k++) {
      this.dots.fillStyle(k === this.index ? 0xffffff : 0x667788, 1);
      this.dots.fillCircle(dotX(k, n), DOTS_Y, k === this.index ? 14 : 10);
    }
  }

  private go(i: number): void {
    if (i !== this.index) this.showSlide(i);
  }

  private onUp(x: number, y: number): void {
    const down = this.down;
    this.down = null;
    if (!down || this.time.now < this.lockedUntil) return;
    if (this.confirm.visible) {
      const r = this.confirm.tap(x, y);
      if (r === 'yes') {
        audio.playCue('btnGreen');
        this.finish();
      } else if (r === 'no') {
        audio.playCue('btnRed');
        this.confirm.hide();
      }
      return;
    }
    const n = SLIDES.length;
    switch (classifyGesture(down, { x, y })) {
      case 'swipeLeft':
        audio.playCue('pop');
        this.go(nextIndex(this.index, n));
        return;
      case 'swipeRight':
        audio.playCue('pop');
        this.go(prevIndex(this.index, n));
        return;
      case 'none':
        return;
      case 'tap':
        break;
    }
    const last = isLast(this.index, n);
    if (last && contains(PLAY_RECT, x, y)) {
      audio.playCue('btnGreen');
      this.finish();
      return;
    }
    if (this.resolved && contains(RETRY_RECT, x, y)) {
      audio.playCue('pop');
      this.retry();
      return;
    }
    const target = hitTarget(x, y, this.rects, this.slide.kind === 'puzzle');
    switch (target.kind) {
      case 'skip':
        audio.playCue('pop');
        this.confirm.show();
        break;
      case 'prev':
        audio.playCue('pop');
        this.go(prevIndex(this.index, n));
        break;
      case 'next':
        if (!last) {
          audio.playCue('pop');
          this.go(nextIndex(this.index, n));
        }
        break;
      case 'urinal':
        this.pick(target.index);
        break;
      case 'none':
        break;
    }
  }

  private pick(index: number): void {
    const o = puzzleOutcome(judgePick(this.board, index));
    const rect = this.rects[index]!;
    this.reactionFx.clear();
    this.banner.hide();
    this.clearHighlights();
    if (o.kind === 'hero') this.reactionFx.playHero(o.reaction as Parameters<ReactionFx['playHero']>[0], rect);
    else {
      this.reactionFx.playOccupied(o.reaction as Parameters<ReactionFx['playOccupied']>[0], rect, this.rigLayer.rigAt(index));
    }
    if (o.banner) this.banner.show({ x: rect.x + rect.w / 2, y: standRect(rect).y });
    const wrong = o.kind === 'hero' && !o.banner;
    this.setBody(wrong ? `${t(o.textKey)}\n${t('tutorial.bestHere')}` : t(o.textKey), wrong ? WRONG_TEXT : PALETTE.text);
    for (const k of o.revealBest) this.highlight(k);
    if (o.kind === 'hero') {
      this.resolved = true;
      this.retryBtn.setVisible(true);
    }
  }

  private clearHighlights(): void {
    const keep: Phaser.GameObjects.GameObject[] = [];
    for (const o of this.objects) {
      if (o.type === 'Rectangle' && (o as Phaser.GameObjects.Rectangle).strokeColor === HILITE) {
        this.tweens.killTweensOf(o);
        o.destroy();
      } else keep.push(o);
    }
    this.objects = keep;
  }

  private retry(): void {
    this.reactionFx.clear();
    this.banner.hide();
    this.clearHighlights();
    this.resolved = false;
    this.retryBtn.setVisible(false);
    this.setBody(t('tutorial.tapHint'));
  }

  private finish(): void {
    if (this.firstRun) void getSettingsStore()?.update({ tutorialSeen: true });
    this.scene.start('StartScene', { session: this.session });
  }
}

