import Phaser from 'phaser';
import { SlotPool } from './markerPool';
import { motionTween, type MotionConfig } from './motion';
import type { HeroReaction, OccupiedReaction } from './reactionView';
import { containImage, hasTexture, makeText, PALETTE } from './placeholders';
import type { Rect } from './layout';

/** Above the baked board and markers, below the perf overlay (depth 1000). */
const DEPTH = 500;
const GLYPH_PX = 90;
/** How long an occupied-urinal reaction (brawl / stare) lasts. */
const OCCUPIED_MS = 600;
const SICK_TINT = 0x86c05a;

/**
 * Placeholder reactions of the hero at the picked urinal (the final animations
 * belong to the art pass). Objects are created at pick time and destroyed on
 * `clear()`; the glyph Texts come from a preallocated pool (no canvas textures
 * are created mid-game).
 */
export class ReactionFx {
  private live: Phaser.GameObjects.GameObject[] = [];
  private glyphs = new Map<string, SlotPool<Phaser.GameObjects.Text>>();
  private usedGlyphs: { glyph: string; text: Phaser.GameObjects.Text }[] = [];
  private timer: Phaser.Time.TimerEvent | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    for (const glyph of ['!', '?', '~']) {
      const texts = [0, 1].map(() => makeText(scene, 0, 0, GLYPH_PX, glyph).setDepth(DEPTH).setVisible(false));
      this.glyphs.set(glyph, new SlotPool(texts));
    }
  }

  playHero(reaction: HeroReaction, rect: Rect): void {
    this.clear();
    const hero = this.hero(rect);
    const y0 = hero.y;
    const x0 = hero.x;
    switch (reaction) {
      case 'happy':
        this.tween({ targets: hero, y: y0 - rect.h * 0.12, duration: 160, yoyo: true, repeat: 2, ease: 'Quad.easeOut' });
        break;
      case 'slip':
        this.tween({ targets: hero, angle: -38, y: y0 + rect.h * 0.05, duration: 220, yoyo: true, repeat: 1 });
        break;
      case 'sick':
        if (hero instanceof Phaser.GameObjects.Image) hero.setTint(SICK_TINT);
        this.tween({ targets: hero, x: x0 + 7, duration: 60, yoyo: true, repeat: 7 });
        this.glyph('~', x0, rect.y - rect.h * 0.02);
        break;
      case 'stare':
        this.tween({ targets: hero, scaleX: -hero.scaleX, duration: 240, yoyo: true, repeat: 3 });
        this.glyph('?', x0, rect.y - rect.h * 0.02);
        break;
    }
  }

  /** Brawl (dust cloud, shaking hero and occupant) or a stare; ends by itself. */
  playOccupied(reaction: OccupiedReaction, rect: Rect, occupantKey: string): void {
    this.clear();
    const hero = this.hero(rect);
    const x0 = hero.x;
    if (reaction === 'brawl') {
      if (occupantKey && hasTexture(this.scene, occupantKey)) {
        const foe = containImage(this.scene, occupantKey, {
          x: rect.x + rect.w * 0.15,
          y: rect.y + rect.h * 0.1,
          w: rect.w,
          h: rect.h * 0.85,
        }).setDepth(DEPTH - 1);
        this.live.push(foe);
        this.tween({ targets: foe, x: foe.x - 8, duration: 50, yoyo: true, repeat: 5 });
      }
      this.tween({ targets: hero, x: x0 + 8, duration: 50, yoyo: true, repeat: 5 });
      for (let i = 0; i < 5; i++) {
        const puff = this.scene.add
          .circle(x0 + (i - 2) * rect.w * 0.18, rect.y + rect.h * (0.55 + (i % 2) * 0.15), rect.w * 0.16, 0xdfe6ee, 0.85)
          .setDepth(DEPTH + 1);
        this.live.push(puff);
        this.tween({ targets: puff, scale: 1.8, alpha: 0, duration: OCCUPIED_MS, ease: 'Quad.easeOut' });
      }
      this.glyph('!', x0, rect.y - rect.h * 0.02);
    } else {
      this.tween({ targets: hero, scaleX: -hero.scaleX, duration: 200, yoyo: true, repeat: 2 });
      this.glyph('?', x0, rect.y - rect.h * 0.02);
    }
    this.timer = this.scene.time.delayedCall(OCCUPIED_MS, () => this.clear());
  }

  /** Stop and destroy everything; return glyphs to their pools. Safe to call anytime. */
  clear(): void {
    this.timer?.remove(false);
    this.timer = null;
    for (const o of this.live) {
      this.scene.tweens.killTweensOf(o);
      o.destroy();
    }
    this.live = [];
    for (const { glyph, text } of this.usedGlyphs) {
      this.scene.tweens.killTweensOf(text);
      text.setVisible(false);
      this.glyphs.get(glyph)?.release(text);
    }
    this.usedGlyphs = [];
  }

  private hero(rect: Rect): Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle {
    const area = { x: rect.x, y: rect.y + rect.h * 0.1, w: rect.w, h: rect.h * 0.85 };
    const obj = hasTexture(this.scene, 'hero')
      ? containImage(this.scene, 'hero', area)
      : this.scene.add
          .rectangle(area.x + area.w / 2, area.y + area.h, area.w * 0.7, area.h * 0.8, PALETTE.hero)
          .setOrigin(0.5, 1);
    obj.setDepth(DEPTH);
    this.live.push(obj);
    return obj;
  }

  private glyph(glyph: string, x: number, y: number): void {
    const text = this.glyphs.get(glyph)?.acquire();
    if (!text) return;
    text.setPosition(x, y).setVisible(true).setAlpha(1);
    this.usedGlyphs.push({ glyph, text });
    this.tween({ targets: text, y: y - 24, duration: 300, yoyo: true, repeat: 2 });
  }

  private tween(config: MotionConfig): void {
    motionTween(this.scene, config);
  }
}
