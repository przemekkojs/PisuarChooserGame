import { describe, expect, it } from 'vitest';
import { FrameStats, PERF_WINDOW_MS, perfEnabled, perfLines, type PerfInfo } from '../src/perfStats';

describe('FrameStats', () => {
  it('summarizes an empty window without NaN', () => {
    expect(new FrameStats().summarize()).toEqual({ frames: 0, avgMs: 0, worstMs: 0, fps: 0 });
  });

  it('computes avg, worst and fps', () => {
    const s = new FrameStats();
    [16, 16, 16, 50].forEach((d) => s.push(d));
    const r = s.summarize();
    expect(r.frames).toBe(4);
    expect(r.avgMs).toBeCloseTo(24.5);
    expect(r.worstMs).toBe(50);
    expect(r.fps).toBeCloseTo(1000 / 24.5);
  });

  it('keeps fps finite after a huge stall', () => {
    const s = new FrameStats();
    s.push(3000);
    const r = s.summarize();
    expect(r.worstMs).toBe(3000);
    expect(Number.isFinite(r.fps)).toBe(true);
  });

  it('ignores zero and negative deltas', () => {
    const s = new FrameStats();
    s.push(0);
    s.push(-5);
    expect(s.summarize().frames).toBe(0);
  });

  it('drops the oldest frames beyond the window', () => {
    const s = new FrameStats();
    for (let i = 0; i < 200; i++) s.push(16);
    const r = s.summarize();
    expect(r.frames).toBeLessThanOrEqual(Math.ceil(PERF_WINDOW_MS / 16) + 1);
    expect(r.frames * 16).toBeLessThanOrEqual(PERF_WINDOW_MS + 16);
  });

  it('reset clears samples', () => {
    const s = new FrameStats();
    s.push(16);
    s.reset();
    expect(s.summarize().frames).toBe(0);
  });
});

describe('perfLines', () => {
  it('formats fps, timings, renderer, objects, size and dpr', () => {
    const info: PerfInfo = { renderer: 'WebGL', objects: 55, width: 1920, height: 1080, dpr: 2.5 };
    const text = perfLines({ frames: 4, avgMs: 24.5, worstMs: 50, fps: 1000 / 24.5 }, info).join('\n');
    expect(text).toContain('FPS 40.8');
    expect(text).toContain('avg 24.5');
    expect(text).toContain('worst 50.0');
    expect(text).toContain('WebGL');
    expect(text).toContain('55');
    expect(text).toContain('1920x1080');
    expect(text).toContain('2.5');
  });
});

describe('perfEnabled', () => {
  it('is on for perf build mode', () => expect(perfEnabled('perf', '')).toBe(true));
  it('is on for ?perf', () => expect(perfEnabled('production', '?perf')).toBe(true));
  it('does not match similar params', () => expect(perfEnabled('production', '?perfect=1')).toBe(false));
  it('is off by default', () => expect(perfEnabled('production', '')).toBe(false));
});
