import Phaser from 'phaser';
import type { Board, Phase } from '@pisuar/core';
import type { Rect } from './layout';
import { motionTween } from './motion';
import { PALETTE } from './placeholders';
import { hintMarks, type HintColor } from './hintView';

/** At most 3 urinals are hinted (medium / hard). */
const POOL = 3;
const BOB_PX = 12;
/** One full bob cycle: 300 ms down, 300 ms up. */
const BOB_HALF_MS = 300;
const COLORS: Record<HintColor, number> = { yellow: 0xf5c542, green: 0x2ecc71, red: 0xe74c3c };

/** Down-pointing arrow, 100 px tall at scale 1, tip at (0, 50). */
const ARROW_PTS = [-16, -50, 16, -50, 16, 0, 38, 0, 0, 50, -38, 0, -16, 0];

/**
 * Bobbing arrows over the hinted urinals (Podpowiedź). A pool of three polygons
 * in one container; the whole container bobs, so there is one tween for all.
 */
export class HintArrows {
  private readonly root: Phaser.GameObjects.Container;
  private readonly arrows: Phaser.GameObjects.Polygon[] = [];
  private bob: Phaser.Tweens.Tween | null = null;
  private boardVisible = true;

  constructor(private readonly scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0);
    for (let i = 0; i < POOL; i++) {
      const p = scene.add
        .polygon(0, 0, ARROW_PTS, COLORS.yellow)
        // Display origin 0: the points (centred on 0, 0) are drawn as given around the position.
        .setOrigin(0, 0)
        .setStrokeStyle(6, PALETTE.outline)
        .setVisible(false);
      this.arrows.push(p);
      this.root.add(p);
    }
  }

  /** Redraws from the current hint, board and (after a pick) the best urinals. */
  sync(hint: readonly number[] | null, board: Board, rects: readonly Rect[], best: readonly number[] | null, phase: Phase): void {
    const marks = hintMarks(hint, board, best, phase);
    this.arrows.forEach((a, i) => {
      const m = marks[i];
      const r = m ? rects[m.index] : undefined;
      if (!m || !r) {
        a.setVisible(false);
        return;
      }
      // Over the empty space above the bowl (the urinal art fills the lower 65 %).
      const size = Math.min(r.w * 0.7, 100);
      a.setScale(size / 100)
        .setPosition(r.x + r.w / 2, r.y + r.h * 0.17)
        .setFillStyle(COLORS[m.color])
        .setVisible(true);
    });
    const any = marks.length > 0;
    if (any && !this.bob) {
      this.root.y = -BOB_PX;
      this.bob = motionTween(this.scene, {
        targets: this.root,
        y: BOB_PX,
        duration: BOB_HALF_MS,
        ease: 'Sine.easeInOut',
        yoyo: true,
        repeat: -1,
      });
      // Animations off: stand still at the rest position.
      if (!this.bob) this.root.y = 0;
    } else if (!any) this.stopBob();
    this.root.setVisible(any && this.boardVisible);
  }

  /** Hidden together with the board (pause). */
  setVisible(v: boolean): void {
    this.boardVisible = v;
    this.root.setVisible(v && this.arrows.some((a) => a.visible));
  }

  clear(): void {
    this.stopBob();
    for (const a of this.arrows) a.setVisible(false);
    this.root.setVisible(false);
  }

  private stopBob(): void {
    this.bob?.stop();
    this.bob = null;
    this.root.y = 0;
  }
}
