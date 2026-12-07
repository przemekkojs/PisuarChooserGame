/** Phaser-free frame statistics for the on-screen perf overlay. */

/** Length of the sliding measurement window. */
export const PERF_WINDOW_MS = 2000;

export interface FrameSummary {
  frames: number;
  avgMs: number;
  worstMs: number;
  fps: number;
}

export interface PerfInfo {
  renderer: 'WebGL' | 'Canvas';
  objects: number;
  width: number;
  height: number;
  dpr: number;
}

export class FrameStats {
  private samples: number[] = [];
  private head = 0;
  private sum = 0;

  /** Record one frame delta; non-positive or non-finite deltas are ignored. */
  push(dtMs: number): void {
    if (!(dtMs > 0) || !Number.isFinite(dtMs)) return;
    this.samples.push(dtMs);
    this.sum += dtMs;
    // Keep at most the window; always keep the newest frame.
    while (this.sum > PERF_WINDOW_MS && this.samples.length - this.head > 1) {
      this.sum -= this.samples[this.head++]!;
    }
    if (this.head > 256) {
      this.samples = this.samples.slice(this.head);
      this.head = 0;
    }
  }

  reset(): void {
    this.samples = [];
    this.head = 0;
    this.sum = 0;
  }

  summarize(): FrameSummary {
    const frames = this.samples.length - this.head;
    if (frames === 0) return { frames: 0, avgMs: 0, worstMs: 0, fps: 0 };
    let worst = 0;
    for (let i = this.head; i < this.samples.length; i++) worst = Math.max(worst, this.samples[i]!);
    const avg = this.sum / frames;
    return { frames, avgMs: avg, worstMs: worst, fps: 1000 / avg };
  }
}

export function perfLines(s: FrameSummary, info: PerfInfo): string[] {
  return [
    `FPS ${s.fps.toFixed(1)}  avg ${s.avgMs.toFixed(1)} ms  worst ${s.worstMs.toFixed(1)} ms`,
    `${info.renderer}  obj ${info.objects}  ${info.width}x${info.height}  dpr ${info.dpr}`,
  ];
}

/** On in the `perf` Vite build mode (APK) or with `?perf` in the URL (browser). */
export function perfEnabled(mode: string, search: string): boolean {
  return mode === 'perf' || new URLSearchParams(search).has('perf');
}
