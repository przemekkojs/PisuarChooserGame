import Phaser from 'phaser';
import { FrameStats, perfLines } from '../perfStats';

/** Text refresh period; counted from summed frame deltas, not a wall clock. */
const REFRESH_MS = 500;

/** Debug-only frame-time readout: one Text, updated at most every REFRESH_MS. */
export class PerfOverlay {
  private readonly stats = new FrameStats();
  private readonly text: Phaser.GameObjects.Text;
  private sinceRefresh = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.text = scene.add
      .text(24, scene.scale.height - 24, '', {
        fontFamily: 'monospace',
        fontSize: '26px',
        color: '#ffe14d',
        backgroundColor: '#000000aa',
      })
      .setOrigin(0, 1)
      .setDepth(1000);
  }

  frame(deltaMs: number): void {
    this.stats.push(deltaMs);
    this.sinceRefresh += Math.max(0, deltaMs);
    if (this.sinceRefresh < REFRESH_MS) return;
    this.sinceRefresh = 0;
    const { width, height } = this.scene.scale.displaySize;
    this.text.setText(
      perfLines(this.stats.summarize(), {
        renderer: this.scene.game.renderer.type === Phaser.WEBGL ? 'WebGL' : 'Canvas',
        objects: this.scene.children.length,
        width: Math.round(width),
        height: Math.round(height),
        dpr: window.devicePixelRatio,
      }).join('\n'),
    );
  }

  destroy(): void {
    this.text.destroy();
    this.stats.reset();
  }
}
