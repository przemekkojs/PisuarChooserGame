import type Phaser from 'phaser';
import { CharacterRig } from './CharacterRig';
import { SlotPool } from './markerPool';
import { motionTween, type MotionConfig } from './motion';
import { makeText, PALETTE } from './placeholders';
import type { HeroReaction, OccupiedReaction } from './reactionView';
import { rigTexturesReady } from './RigLayer';
import { standRect, type Rect } from './layout';

/** Above the baked board and occupant rigs, below the perf overlay (depth 1000). */
const DEPTH = 500;
const GLYPH_PX = 90;
/** How long an occupied-urinal reaction (brawl / stare) lasts. */
const OCCUPIED_MS = 600;
const SICK_TINT = 0x86c05a;

/** The subset of CharacterRig the hero uses (lets tests inject a fake). */
export type HeroRig = Pick<CharacterRig, 'container' | 'place' | 'setPose' | 'setTint' | 'stop' | 'destroy'>;
/** The subset of CharacterRig an occupant uses when it takes part in a brawl. */
export type FoeRig = Pick<CharacterRig, 'setPose' | 'stop' | 'startIdle'>;

/**
 * Reactions of the hero at the picked urinal, played by a cut-out CharacterRig
 * (a coloured rectangle when its textures are missing). Objects are created at
 * pick time and destroyed on `clear()`; the glyph Texts come from a preallocated
 * pool (no canvas textures are created mid-game).
 */
export class ReactionFx {
  private live: Phaser.GameObjects.GameObject[] = [];
  private heroRig: HeroRig | null = null;
  private foes: FoeRig[] = [];
  private glyphs = new Map<string, SlotPool<Phaser.GameObjects.Text>>();
  private usedGlyphs: { glyph: string; text: Phaser.GameObjects.Text }[] = [];
  private timer: Phaser.Time.TimerEvent | null = null;
  private disposed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly makeRig: () => HeroRig = () => new CharacterRig(scene, 'hero'),
    /** Whether a foe rig is still the live one at its slot (false once a rebuild pooled it). */
    private readonly isLive: (rig: FoeRig) => boolean = () => true,
  ) {
    for (const glyph of ['!', '?', '~']) {
      const texts = [0, 1].map(() => makeText(scene, 0, 0, GLYPH_PX, glyph).setDepth(DEPTH).setVisible(false));
      this.glyphs.set(glyph, new SlotPool(texts));
    }
  }

  playHero(reaction: HeroReaction, rect: Rect): void {
    this.clear();
    const x0 = rect.x + rect.w / 2;
    const stand = standRect(rect);
    const rig = this.hero(stand);
    const glyphY = stand.y - rect.h * 0.02;
    switch (reaction) {
      case 'happy':
        rig?.setPose('happy');
        break;
      case 'slip':
        rig?.setPose('slip');
        break;
      case 'sick':
        rig?.setPose('sick');
        rig?.setTint(SICK_TINT);
        this.glyph('~', x0, glyphY);
        break;
      case 'stare':
        rig?.setPose('stare');
        this.glyph('?', x0, glyphY);
        break;
    }
  }

  /** Brawl (dust cloud, hero and occupant fighting) or a stare; ends by itself. */
  playOccupied(reaction: OccupiedReaction, rect: Rect, foe: FoeRig | null): void {
    this.clear();
    const x0 = rect.x + rect.w / 2;
    const stand = standRect(rect);
    const glyphY = stand.y - rect.h * 0.02;
    const rig = this.hero(stand);
    if (reaction === 'brawl') {
      rig?.setPose('brawl');
      if (foe) {
        foe.setPose('brawl');
        this.foes.push(foe);
      }
      for (let i = 0; i < 5; i++) {
        const puff = this.scene.add
          .circle(x0 + (i - 2) * rect.w * 0.18, stand.y + stand.h * (0.65 + (i % 2) * 0.15), rect.w * 0.16, 0xdfe6ee, 0.85)
          .setDepth(DEPTH + 1);
        this.live.push(puff);
        this.tween({ targets: puff, scale: 1.8, alpha: 0, duration: OCCUPIED_MS, ease: 'Quad.easeOut' });
      }
      this.glyph('!', x0, glyphY);
    } else {
      rig?.setPose('stare');
      this.glyph('?', x0, glyphY);
    }
    this.timer = this.scene.time.delayedCall(OCCUPIED_MS, () => this.clear());
  }

  /** Scene shutdown: clear without restoring foe idles (their rigs are gone). */
  dispose(): void {
    this.disposed = true;
    this.clear();
  }

  /** Stop and destroy everything; return glyphs to their pools. Safe to call anytime, repeatedly. */
  clear(): void {
    this.timer?.remove(false);
    this.timer = null;
    for (const o of this.live) {
      this.scene.tweens.killTweensOf(o);
      o.destroy();
    }
    this.live = [];
    if (this.heroRig) {
      this.heroRig.stop();
      this.heroRig.destroy();
      this.heroRig = null;
    }
    for (const foe of this.foes) {
      if (this.disposed || !this.isLive(foe)) continue;
      foe.stop();
      foe.startIdle(Math.random() * 1000);
    }
    this.foes = [];
    for (const { glyph, text } of this.usedGlyphs) {
      this.scene.tweens.killTweensOf(text);
      text.setVisible(false);
      this.glyphs.get(glyph)?.release(text);
    }
    this.usedGlyphs = [];
  }

  /** Creates the hero rig (returned) or, without rig textures, a static rectangle (returns null). */
  private hero(rect: Rect): HeroRig | null {
    if (rigTexturesReady(this.scene, 'hero')) {
      const rig = this.makeRig();
      rig.container.setDepth(DEPTH);
      rig.place(rect);
      this.heroRig = rig;
      return rig;
    }
    const obj = this.scene.add
      .rectangle(rect.x + rect.w / 2, rect.y + rect.h, rect.w * 0.7, rect.h * 0.8, PALETTE.hero)
      .setOrigin(0.5, 1)
      .setDepth(DEPTH);
    this.live.push(obj);
    return null;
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
