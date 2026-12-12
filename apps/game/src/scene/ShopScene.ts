import Phaser from 'phaser';
import { SHOP, bundleSaving, shopPrice, type Inventory, type PowerUpId, type ShopItemId } from '@pisuar/core';
import type { Session } from '../session';
import { audio } from '../audioEngine';
import { backAction } from '../backAction';
import { t } from '../i18n';
import { onBackButton } from '../lifecycle';
import type { StringKey } from '../strings';
import { BUTTON_CONFIRM, drawStyledButton, overlayBackground } from './buttonStyle';
import { coinRain } from './CoinRain';
import { GiftUnpackOverlay } from './GiftUnpackOverlay';
import { drawItemIcon } from './itemIcons';
import { contains, type Rect } from './layout';
import { motionTween } from './motion';
import { containImage, hasTexture, makeText, outlinedRect, PALETTE } from './placeholders';
import { POPUP_OK_RECT, POPUP_RECT, SHOP_BACK_RECT, shopLayout } from './shopLayout';
import type { StartSceneData } from './StartScene';
import { TopBar } from './TopBar';
import { BAR_DEPTH } from './topBarLayout';

/** Result of one purchase attempt, from the menu (session) or the running game. */
export type ShopBuyResult = { ok: true; price: number } | { ok: false; price: number };

/** What the shop needs from whoever opened it. */
export interface ShopPort {
  balance(): number;
  inventory(): Inventory;
  buy(id: ShopItemId): Promise<ShopBuyResult> | ShopBuyResult;
}

/**
 * Menu: prices at menu level, purchases through `session.buy`, closing returns
 * to the start screen. In a run: the caller (GameScene) is paused under the shop;
 * purchases go through the running game (`buy` command) so the run's own saves
 * keep them; closing stops the shop and calls `onClose` (the caller resumes).
 */
export type ShopSceneData =
  | { inRun: false; session: Session }
  | { inRun: true; port: ShopPort; onClose(): void };

/** Ignore taps briefly so the tap that opened the shop cannot buy. */
const OPEN_LOCK_MS = 300;
const BASKET_TINT = 0xeef2f5;
const BUNDLE_TINT = 0xf5d28a;
const GIFT_TINT = 0xdcc6ec;
const PRICE_FONT = 52;
const BADGE_R = 30;
const POPUP_DEPTH = 200;

interface BasketView {
  id: ShopItemId;
  rect: Rect;
  help: Rect;
  price: Phaser.GameObjects.Text;
  priceX: number;
  badge: Phaser.GameObjects.Container | null;
  badgeText: Phaser.GameObjects.Text | null;
}

function nameKey(id: ShopItemId): StringKey {
  return `item.${id}.name` as StringKey;
}
function descKey(id: ShopItemId): StringKey {
  return `item.${id}.desc` as StringKey;
}

/** Power-up count shown on a basket; bundles have none. */
function countOf(id: ShopItemId, inv: Inventory): number | null {
  return id in inv ? inv[id as PowerUpId] : null;
}

export class ShopScene extends Phaser.Scene {
  private data_!: ShopSceneData;
  private port!: ShopPort;
  private topBar!: TopBar;
  private views: BasketView[] = [];
  private popup!: Phaser.GameObjects.Container;
  private popupTitle!: Phaser.GameObjects.Text;
  private popupBody!: Phaser.GameObjects.Text;
  private gifts!: GiftUnpackOverlay;
  private lockedUntil = 0;
  private closing = false;
  /** A menu mystery-box purchase is being saved; further taps on baskets wait. */
  private buyingBox = false;

  constructor() {
    super('ShopScene');
  }

  init(data: ShopSceneData): void {
    this.data_ = data;
    this.port = data.inRun ? data.port : sessionPort(data.session);
    this.views = [];
    this.closing = false;
    this.buyingBox = false;
  }

  create(): void {
    const { width } = this.scale;
    const inRun = this.data_.inRun;
    this.lockedUntil = this.time.now + OPEN_LOCK_MS;
    overlayBackground(this);
    this.topBar = new TopBar(this);
    this.topBar.setCentre(t('shop.title'));
    this.topBar.setBalance(this.port.balance());
    this.drawBack();

    const { baskets, help } = shopLayout(SHOP.length);
    const inv = this.port.inventory();
    SHOP.forEach((item, i) => this.views.push(this.drawBasket(item.id, baskets[i]!, help[i]!, inRun, inv)));
    this.buildPopup(width);
    this.gifts = new GiftUnpackOverlay(this, () => {
      this.lockedUntil = this.time.now + OPEN_LOCK_MS;
    });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => void this.onTap(p.x, p.y));
    const offBack = onBackButton(() => {
      if (backAction('shop', false) !== 'closeShop') return;
      if (this.gifts.visible) this.gifts.back();
      else if (this.popup.visible) this.hidePopup();
      else this.close();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => offBack());
  }

  // ---- drawing ------------------------------------------------------------

  private drawBack(): void {
    const r = SHOP_BACK_RECT;
    const g = this.add.graphics().setDepth(BAR_DEPTH);
    outlinedRect(g, r, PALETTE.button);
    // Left-pointing arrow.
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    g.fillStyle(0xdfe6ee, 1);
    g.fillTriangle(cx - 30, cy, cx, cy - 28, cx, cy + 28);
    g.fillRect(cx - 2, cy - 10, 30, 20);
  }

  private drawBasket(id: ShopItemId, r: Rect, help: Rect, inRun: boolean, inv: Inventory): BasketView {
    const tint = id === 'starter' ? BUNDLE_TINT : id === 'mysteryBox' ? GIFT_TINT : BASKET_TINT;
    const urinal: Rect = { x: r.x, y: r.y, w: r.w, h: r.h * 0.78 };
    if (hasTexture(this, 'urinal')) containImage(this, 'urinal', urinal).setTint(tint);
    else outlinedRect(this.add.graphics(), { x: r.x + r.w * 0.2, y: r.y + 20, w: r.w * 0.6, h: urinal.h - 20 }, tint, 40);
    // The power-up lies in the bowl (the urinal art's bowl is around 55 % of its height).
    const icon = this.add.graphics();
    drawItemIcon(icon, id, r.x + r.w / 2, urinal.y + urinal.h * 0.56, Math.min(r.w * 0.42, urinal.h * 0.3));

    // Price with a coin, under the urinal.
    const py = r.y + r.h * 0.9;
    const price = makeText(this, r.x + r.w / 2 - 18, py, PRICE_FONT, String(shopPrice(id, inRun)));
    const coin = this.add.graphics();
    const coinX = price.x + price.width / 2 + 26;
    coin.fillStyle(0xb8860b, 1);
    coin.fillCircle(coinX, py, 20);
    coin.fillStyle(0xf5c542, 1);
    coin.fillCircle(coinX, py, 16);

    // "?" in the top-right corner.
    const hg = this.add.graphics();
    hg.fillStyle(PALETTE.button, 1);
    hg.fillCircle(help.x + help.w / 2, help.y + help.h / 2, help.w * 0.38);
    hg.lineStyle(5, PALETTE.outline, 1);
    hg.strokeCircle(help.x + help.w / 2, help.y + help.h / 2, help.w * 0.38);
    makeText(this, help.x + help.w / 2, help.y + help.h / 2, 52, '?');

    // Owned count (power-ups only), top-left of the basket.
    let badge: Phaser.GameObjects.Container | null = null;
    let badgeText: Phaser.GameObjects.Text | null = null;
    const n = countOf(id, inv);
    if (n !== null) {
      const bx = r.x + BADGE_R + 10;
      const by = r.y + BADGE_R + 16;
      const bg = this.add.graphics();
      bg.fillStyle(0xc23b3b, 1);
      bg.fillCircle(0, 0, BADGE_R);
      bg.lineStyle(4, PALETTE.outline, 1);
      bg.strokeCircle(0, 0, BADGE_R);
      badgeText = makeText(this, 0, 0, 36, String(n));
      badge = this.add.container(bx, by, [bg, badgeText]);
    }
    return { id, rect: r, help, price, priceX: price.x, badge, badgeText };
  }

  private buildPopup(width: number): void {
    const p = POPUP_RECT;
    const dim = this.add.rectangle(width / 2, this.scale.height / 2, width, this.scale.height, 0x000000, 0.6);
    const g = this.add.graphics();
    outlinedRect(g, p, PALETTE.panel, 24);
    drawStyledButton(g, POPUP_OK_RECT, BUTTON_CONFIRM);
    this.popupTitle = makeText(this, p.x + p.w / 2, p.y + 80, 72);
    this.popupBody = makeText(this, p.x + p.w / 2, p.y + 250, 44)
      .setWordWrapWidth(p.w - 120)
      .setAlign('center')
      .setLineSpacing(10);
    const ok = makeText(this, POPUP_OK_RECT.x + POPUP_OK_RECT.w / 2, POPUP_OK_RECT.y + POPUP_OK_RECT.h / 2, 56, t('shop.ok'));
    this.popup = this.add.container(0, 0, [dim, g, this.popupTitle, this.popupBody, ok]).setDepth(POPUP_DEPTH).setVisible(false);
  }

  // ---- input ----------------------------------------------------------------

  private async onTap(x: number, y: number): Promise<void> {
    if (this.closing) return;
    if (this.gifts.pointerDown(x, y)) return;
    if (this.popup.visible) {
      // Modal: only OK closes it.
      if (contains(POPUP_OK_RECT, x, y)) {
        audio.playCue('btnGreen');
        this.hidePopup();
      }
      return;
    }
    if (this.time.now < this.lockedUntil) return;
    if (contains(SHOP_BACK_RECT, x, y)) {
      this.close();
      return;
    }
    const helpHit = this.views.find((v) => contains(v.help, x, y));
    if (helpHit) {
      audio.playCue('pop');
      this.showPopup(helpHit.id);
      return;
    }
    const v = this.views.find((b) => contains(b.rect, x, y));
    if (v) await this.buy(v);
  }

  private async buy(v: BasketView): Promise<void> {
    const d = this.data_;
    // Menu mystery box: paid and opened here, never left pending. In a run it goes
    // through the game's own purchase (the box waits for the next menu entry).
    if (v.id === 'mysteryBox' && !d.inRun) {
      await this.buyMysteryBox(v, d.session);
      return;
    }
    if (this.buyingBox) return;
    const r = await this.port.buy(v.id);
    if (this.closing || !this.sys.isActive()) return;
    if (r.ok) {
      audio.playCue('shopBought');
      coinRain(this, v.rect.x + v.rect.w / 2, v.rect.y - 40, v.rect.y + v.rect.h * 0.7, v.rect.w * 0.8);
      this.refresh();
    } else {
      audio.playCue('shopDenied');
      this.shakePrice(v);
    }
  }

  private async buyMysteryBox(v: BasketView, session: Session): Promise<void> {
    if (this.buyingBox) return;
    this.buyingBox = true;
    let prize: Awaited<ReturnType<Session['buyMysteryBox']>> = null;
    try {
      prize = await session.buyMysteryBox();
    } catch {
      // never expected (the session's saves never reject); treated as no purchase
    } finally {
      this.buyingBox = false;
    }
    if (this.closing || !this.sys.isActive()) return;
    if (!prize) {
      audio.playCue('shopDenied');
      this.shakePrice(v);
      return;
    }
    audio.playCue('shopBought');
    this.refresh();
    this.gifts.show(t('item.mysteryBox.name'), 1);
    this.gifts.play([prize]);
  }

  private refresh(): void {
    this.topBar.setBalance(this.port.balance());
    const inv = this.port.inventory();
    for (const v of this.views) {
      const n = countOf(v.id, inv);
      if (n !== null) v.badgeText?.setText(String(n));
    }
  }

  private shakePrice(v: BasketView): void {
    this.tweens.killTweensOf(v.price);
    v.price.setX(v.priceX).setColor(PALETTE.textBad);
    motionTween(this, {
      targets: v.price,
      x: v.priceX + 14,
      duration: 50,
      yoyo: true,
      repeat: 2,
      onComplete: () => v.price.setX(v.priceX),
    });
    this.time.delayedCall(450, () => v.price.setColor(PALETTE.text));
  }

  private showPopup(id: ShopItemId): void {
    this.popupTitle.setText(t(nameKey(id)));
    this.popupBody.setText(t(descKey(id), { n: bundleSaving(id) }));
    this.popup.setVisible(true);
  }

  private hidePopup(): void {
    this.popup.setVisible(false);
  }

  /** Back arrow or system "Wstecz": one pop here (the run resumes silently after an in-run shop). */
  private close(): void {
    if (this.closing) return;
    this.closing = true;
    audio.playCue('pop');
    const d = this.data_;
    if (d.inRun) {
      this.scene.stop();
      d.onClose();
    } else {
      const data: StartSceneData = { session: d.session };
      this.scene.start('StartScene', data);
    }
  }
}

/** Menu purchases: no run in progress, menu prices, saved by the session. */
function sessionPort(session: Session): ShopPort {
  return {
    balance: () => session.getBalance(),
    inventory: () => session.getInventory(),
    buy: async (id) => {
      const r = await session.buy(id);
      return r.ok ? { ok: true, price: r.price } : { ok: false, price: r.price };
    },
  };
}
