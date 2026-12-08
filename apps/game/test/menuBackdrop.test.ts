import { beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { MenuBackdrop } from '../src/scene/menuBackdrop';
import { createSettingsStore, installSettings } from '../src/settings';
import type { StorageBackend } from '../src/storage';

const backend: StorageBackend = { get: async () => null, set: async () => undefined };

async function setAnimationsDisabled(disabled: boolean): Promise<void> {
  const store = createSettingsStore(backend, false);
  await store.load();
  await store.update({ animationsDisabled: disabled });
  installSettings(store);
}

/** A chainable stand-in for any display object: every method returns itself. */
function stub(): Record<string, unknown> {
  const target: Record<string, unknown> = { width: 100, height: 100, x: 0, y: 0, alpha: 1 };
  const proxy: unknown = new Proxy(target, {
    get: (t, k) => (k in t ? t[k as string] : () => proxy),
  });
  return proxy as Record<string, unknown>;
}

function fakeScene() {
  const timers: { ms: number; fn: () => void; removed: boolean }[] = [];
  const scene = {
    scale: { width: 1920, height: 1080 },
    textures: { exists: () => false },
    add: new Proxy({}, { get: () => () => stub() }),
    tweens: { add: vi.fn(), killTweensOf: vi.fn() },
    time: {
      delayedCall: vi.fn((ms: number, fn: () => void) => {
        const t = { ms, fn, removed: false, remove() { t.removed = true; } };
        timers.push(t);
        return t;
      }),
      addEvent: vi.fn(() => ({ remove: vi.fn() })),
    },
  };
  const pending = () => timers.filter((t) => !t.removed);
  return { scene: scene as unknown as Phaser.Scene, timers, pending };
}

describe('MenuBackdrop with animations enabled', () => {
  beforeEach(() => setAnimationsDisabled(false));

  it('start schedules exactly one timer; firing applies a change and schedules the next', () => {
    const { scene, pending, timers } = fakeScene();
    const b = new MenuBackdrop(scene);
    b.start();
    expect(pending()).toHaveLength(1);
    const first = pending()[0]!;
    expect(first.ms).toBeGreaterThanOrEqual(2000);
    expect(first.ms).toBeLessThanOrEqual(4000);
    first.removed = true; // a fired delayedCall is gone
    first.fn();
    expect(pending()).toHaveLength(1);
    expect(timers).toHaveLength(2);
  });

  it('stops scheduling once animations get disabled, and resumes when re-enabled', async () => {
    const { scene, pending } = fakeScene();
    const b = new MenuBackdrop(scene);
    b.start();
    const store = createSettingsStore(backend, false);
    await store.load();
    installSettings(store);
    b.stop();
    b.start();
    await store.update({ animationsDisabled: true });
    expect(pending()).toHaveLength(0);
    await store.update({ animationsDisabled: false });
    expect(pending()).toHaveLength(1);
    const t = pending()[0]!;
    t.removed = true;
    await store.update({ animationsDisabled: true });
    t.fn();
    expect(pending()).toHaveLength(0);
    b.stop();
  });

  it('stop removes the pending timer and is safe to repeat', () => {
    const { scene, pending } = fakeScene();
    const b = new MenuBackdrop(scene);
    b.start();
    b.stop();
    expect(pending()).toHaveLength(0);
    expect(() => b.stop()).not.toThrow();
  });

  it('start, stop, start leaves exactly one pending timer', () => {
    const { scene, pending } = fakeScene();
    const b = new MenuBackdrop(scene);
    b.start();
    b.stop();
    b.start();
    expect(pending()).toHaveLength(1);
  });
});

describe('MenuBackdrop with animations disabled', () => {
  beforeEach(() => setAnimationsDisabled(true));

  it('draws a static board and schedules nothing', () => {
    const { scene, timers } = fakeScene();
    new MenuBackdrop(scene).start();
    expect(timers).toHaveLength(0);
  });
});
