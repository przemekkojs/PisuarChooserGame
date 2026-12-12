import type Phaser from 'phaser';
import type { GiftPrize } from '@pisuar/core';
import { audio } from '../audioEngine';
import { t } from '../i18n';
import type { StringKey } from '../strings';
import { BUTTON_CONFIRM, drawStyledButton, overlayBackground } from './buttonStyle';
import {
  GIFT_OK_RECT, GIFT_PAGE_Y, GIFT_PER_PAGE, GIFT_TITLE_Y, GIFT_TOTAL_Y, giftTotals, giftUnpackLayout,
} from './giftUnpackLayout';
import { drawItemIcon } from './itemIcons';
import { contains, type Rect } from './layout';
import { motionTween } from './motion';
import { hasTexture, makeText, PALETTE } from './placeholders';

/** Above the top bar (110): the unpack screen covers the whole menu / shop. */
const DEPTH = 120;
/** The tap that opened the screen (or bought the box) must not skip it. */
const LOCK_MS = 300;
const OPEN_MS = 350;
const REVEAL_MS = 500;
const GAP_MS = 250;
/** A full page stays on screen this long before the next one replaces it. */
const PAGE_HOLD_MS = 700;
/** Top part of the gift_box art (bow + lid) that pops off. */
const LID_FRACTION = 0.46;
const TOTAL_FONT = 48;
const LABEL_FONT = 42;

/** Shrinks a label (scaled at its final, widest text) to leave a gap between neighbouring cells. */
function fitWidth(text: Phaser.GameObjects.Text, w: number): void {
  const max = w * 0.9;
  if (text.width > max) text.setScale(max / text.width);
}
const TOTAL_MAX_H = 100;

interface Cell {
  rect: Rect;
  cx: number;
  boxY: number;
  boxSize: number;
  labelY: number;
  objs: Phaser.GameObjects.GameObject[];
  lid: Phaser.GameObjects.Image | null;
  body: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics;
}

/**
 * Mystery-box unpack screen (menu entry with pending boxes, or a box bought in
 * the menu shop). The prizes are rolled and credited by the session before
 * `play`; this only shows them: boxes open one by one (lid pop, then a coin
 * count-up or a power-up icon), a total line, OK closes. A tap while it runs
 * jumps straight to the total. Without animations the steps still come one by
 * one (end states at once).
 */
export class GiftUnpackOverlay {
  private readonly root: Phaser.GameObjects.Container;
  private readonly layer: Phaser.GameObjects.Container;
  private readonly title: Phaser.GameObjects.Text;
  private readonly pageText: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly total: Phaser.GameObjects.Text;
  private readonly ok: Phaser.GameObjects.Container;
  private pages: Rect[][] = [];
  private cells: Cell[] = [];
  private page = -1;
  private prizes: GiftPrize[] | null = null;
  private timers: Phaser.Time.TimerEvent[] = [];
  private tweened: object[] = [];
  private done = false;
  private skipAsked = false;
  private lockedUntil = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onClose: () => void,
  ) {
    const { width } = scene.scale;
    this.root = scene.add.container(0, 0).setDepth(DEPTH).setVisible(false);
    this.root.add(overlayBackground(scene));
    this.title = makeText(scene, width / 2, GIFT_TITLE_Y, 84);
    this.pageText = makeText(scene, width / 2, GIFT_PAGE_Y, 40).setColor(PALETTE.textDim);
    this.layer = scene.add.container(0, 0);
    this.hint = makeText(scene, width / 2, GIFT_TOTAL_Y, 40, t('gift.tapToSkip')).setColor(PALETTE.textDim);
    this.total = makeText(scene, width / 2, GIFT_TOTAL_Y, TOTAL_FONT).setAlign('center').setWordWrapWidth(width - 200);
    const okG = scene.add.graphics();
    drawStyledButton(okG, GIFT_OK_RECT, BUTTON_CONFIRM);
    const okT = makeText(scene, GIFT_OK_RECT.x + GIFT_OK_RECT.w / 2, GIFT_OK_RECT.y + GIFT_OK_RECT.h / 2, 56, t('gift.ok'));
    this.ok = scene.add.container(0, 0, [okG, okT]);
    this.root.add([this.title, this.pageText, this.layer, this.hint, this.total, this.ok]);
  }

  get visible(): boolean {
    return this.root.visible;
  }

  /** Shows `count` closed boxes right away (input blocked) until `play` brings their prizes. */
  show(title: string, count: number): void {
    this.reset();
    this.title.setText(title);
    this.pages = giftUnpackLayout(count);
    this.lockedUntil = this.scene.time.now + LOCK_MS;
    this.hint.setVisible(true);
    this.total.setVisible(false);
    this.ok.setVisible(false);
    this.root.setVisible(true);
    this.buildPage(0);
  }

  /** Animates the already-credited prizes, one per box shown by `show`. */
  play(prizes: readonly GiftPrize[]): void {
    if (!this.visible) return;
    if (prizes.length === 0) {
      this.close();
      return;
    }
    this.prizes = [...prizes];
    if (this.prizes.length !== this.pages.flat().length) {
      this.pages = giftUnpackLayout(this.prizes.length);
      this.buildPage(0);
    }
    if (this.skipAsked) {
      this.skip();
      return;
    }
    this.after(GAP_MS, () => this.next(0));
  }

  /** Taps while visible are all consumed: skip during the animation, OK at the end. */
  pointerDown(x: number, y: number): boolean {
    if (!this.visible) return false;
    if (this.scene.time.now < this.lockedUntil) return true;
    if (!this.done) {
      if (this.prizes) this.skip();
      else this.skipAsked = true;
    } else if (contains(GIFT_OK_RECT, x, y)) {
      audio.playCue('btnGreen');
      this.close();
    }
    return true;
  }

  /** System back: skip while running, close at the total. */
  back(): void {
    if (!this.visible) return;
    if (!this.done) {
      if (this.prizes) this.skip();
      else this.skipAsked = true;
      return;
    }
    audio.playCue('pop');
    this.close();
  }

  /** Closes without the OK sound (e.g. the prizes never arrived). */
  dismiss(): void {
    if (this.visible) this.close();
  }

  // ---- sequence -------------------------------------------------------------

  private next(i: number): void {
    const prizes = this.prizes!;
    if (i >= prizes.length) {
      this.after(GAP_MS, () => this.finish());
      return;
    }
    const p = Math.floor(i / GIFT_PER_PAGE);
    if (p !== this.page) {
      this.after(PAGE_HOLD_MS, () => {
        this.buildPage(p);
        this.after(GAP_MS, () => this.openBox(i));
      });
      return;
    }
    this.openBox(i);
  }

  private openBox(i: number): void {
    const cell = this.cells[i % GIFT_PER_PAGE]!;
    const prize = this.prizes![i]!;
    audio.playCue('giftOpen');
    if (cell.lid) {
      this.tween({
        targets: cell.lid,
        y: cell.lid.y - cell.boxSize * 0.5,
        angle: -25,
        alpha: 0,
        duration: OPEN_MS,
        ease: 'Back.easeIn',
      });
    }
    const bodyScale = cell.body.scaleX;
    this.tween({
      targets: cell.body,
      scaleX: bodyScale * 1.08,
      scaleY: bodyScale * 0.92,
      duration: OPEN_MS / 2,
      yoyo: true,
    });
    this.after(OPEN_MS, () => {
      this.tween({ targets: cell.body, alpha: 0, duration: 150 });
      this.reveal(cell, prize, true);
      this.after(REVEAL_MS + GAP_MS, () => this.next(i + 1));
    });
  }

  /** Prize in the opened box; `animated`: pop-in and coin count-up, with its sound. */
  private reveal(cell: Cell, prize: GiftPrize, animated: boolean): void {
    const add = this.scene.add;
    if (prize.kind === 'coins') {
      const r = cell.boxSize * 0.3;
      const coin = add.graphics();
      coin.fillStyle(0xb8860b, 1);
      coin.fillCircle(0, 0, r);
      coin.fillStyle(0xf5c542, 1);
      coin.fillCircle(0, 0, r * 0.82);
      coin.lineStyle(5, 0xb8860b, 1);
      coin.strokeCircle(0, 0, r * 0.5);
      coin.setPosition(cell.cx, cell.boxY);
      const label = makeText(this.scene, cell.cx, cell.labelY, LABEL_FONT, t('gift.coins', { n: prize.amount }))
        .setColor('#f5c542');
      fitWidth(label, cell.rect.w);
      if (animated) label.setText(t('gift.coins', { n: 0 }));
      this.addToCell(cell, [coin, label]);
      if (animated) {
        audio.playCue('giftCoins');
        this.popIn(coin);
        const counter = { v: 0 };
        this.tween({
          targets: counter,
          v: prize.amount,
          duration: REVEAL_MS,
          onUpdate: () => label.setText(t('gift.coins', { n: Math.round(counter.v) })),
          onComplete: () => label.setText(t('gift.coins', { n: prize.amount })),
        });
      }
    } else {
      const icon = add.graphics();
      drawItemIcon(icon, prize.id, 0, 0, cell.boxSize * 0.7);
      icon.setPosition(cell.cx, cell.boxY);
      const name = makeText(this.scene, cell.cx, cell.labelY, LABEL_FONT, t(`item.${prize.id}.name` as StringKey))
        .setColor(PALETTE.textGood);
      fitWidth(name, cell.rect.w);
      this.addToCell(cell, [icon, name]);
      if (animated) {
        audio.playCue('giftPowerUp');
        this.popIn(icon);
      }
    }
  }

  private popIn(obj: Phaser.GameObjects.Graphics): void {
    obj.setScale(0.2);
    this.tween({ targets: obj, scale: 1, duration: REVEAL_MS * 0.6, ease: 'Back.easeOut' });
  }

  /** Jump to the end: the last page fully opened, then the total. Nothing is credited here. */
  private skip(): void {
    if (this.done) return;
    this.stopAll();
    const prizes = this.prizes ?? [];
    const last = Math.max(0, this.pages.length - 1);
    this.buildPage(last);
    this.cells.forEach((cell, k) => {
      const prize = prizes[last * GIFT_PER_PAGE + k];
      if (!prize) return;
      cell.lid?.setVisible(false);
      cell.body.setVisible(false);
      this.reveal(cell, prize, false);
    });
    this.finish();
  }

  private finish(): void {
    this.done = true;
    this.hint.setVisible(false);
    const { coins, powerUps } = giftTotals(this.prizes ?? []);
    const parts: string[] = [];
    if (coins > 0) parts.push(t('gift.coins', { n: coins }));
    for (const [id, n] of powerUps) parts.push(`${t(`item.${id}.name` as StringKey)} ×${n}`);
    this.total.setScale(1).setText(t('gift.total', { list: parts.join(', ') })).setVisible(true);
    if (this.total.height > TOTAL_MAX_H) this.total.setScale(TOTAL_MAX_H / this.total.height);
    this.ok.setVisible(true);
  }

  private close(): void {
    this.reset();
    this.root.setVisible(false);
    this.onClose();
  }

  // ---- helpers --------------------------------------------------------------

  private buildPage(p: number): void {
    this.clearCells();
    this.page = p;
    const rects = this.pages[p] ?? [];
    this.pageText.setText(this.pages.length > 1 ? `${p + 1} / ${this.pages.length}` : '').setVisible(this.pages.length > 1);
    this.cells = rects.map((rect) => this.makeCell(rect));
  }

  private makeCell(rect: Rect): Cell {
    const cx = rect.x + rect.w / 2;
    const boxSize = rect.w * 0.66;
    const boxY = rect.y + rect.h * 0.4;
    const labelY = rect.y + rect.h * 0.88;
    const objs: Phaser.GameObjects.GameObject[] = [];
    let lid: Phaser.GameObjects.Image | null = null;
    let body: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics;
    if (hasTexture(this.scene, 'gift_box')) {
      body = this.scene.add.image(cx, boxY, 'gift_box');
      const k = boxSize / body.width;
      const lidH = body.height * LID_FRACTION;
      body.setScale(k).setCrop(0, lidH, body.width, body.height - lidH);
      lid = this.scene.add.image(cx, boxY, 'gift_box').setScale(k).setCrop(0, 0, body.width, lidH);
      objs.push(body, lid);
    } else {
      const g = this.scene.add.graphics();
      drawItemIcon(g, 'mysteryBox', 0, 0, boxSize);
      g.setPosition(cx, boxY);
      body = g;
      objs.push(g);
    }
    this.layer.add(objs);
    return { rect, cx, boxY, boxSize, labelY, objs, lid, body };
  }

  private addToCell(cell: Cell, objs: Phaser.GameObjects.GameObject[]): void {
    cell.objs.push(...objs);
    this.layer.add(objs);
  }

  private clearCells(): void {
    for (const c of this.cells) for (const o of c.objs) o.destroy();
    this.cells = [];
  }

  private tween(config: Parameters<typeof motionTween>[1]): void {
    const targets = (config as { targets?: unknown }).targets;
    if (targets && typeof targets === 'object') this.tweened.push(targets);
    motionTween(this.scene, config);
  }

  private after(ms: number, fn: () => void): void {
    this.timers.push(this.scene.time.delayedCall(ms, fn));
  }

  private stopAll(): void {
    for (const timer of this.timers) timer.remove(false);
    this.timers = [];
    for (const target of this.tweened) this.scene.tweens.killTweensOf(target);
    this.tweened = [];
  }

  private reset(): void {
    this.stopAll();
    this.clearCells();
    this.page = -1;
    this.prizes = null;
    this.done = false;
    this.skipAsked = false;
  }
}
