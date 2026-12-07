import { beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { cameraFlash, cameraShake, motionTween } from '../src/scene/motion';
import { createSettingsStore, installSettings } from '../src/settings';
import type { StorageBackend } from '../src/storage';

const backend: StorageBackend = { get: async () => null, set: async () => undefined };

async function setAnimationsDisabled(disabled: boolean): Promise<void> {
  const store = createSettingsStore(backend, false);
  await store.load();
  await store.update({ animationsDisabled: disabled });
  installSettings(store);
}

function fakeScene() {
  const delayed: { ms: number; fn: () => void }[] = [];
  const scene = {
    tweens: { add: vi.fn(() => ({ fake: true })) },
    time: { delayedCall: vi.fn((ms: number, fn: () => void) => delayed.push({ ms, fn })) },
    cameras: { main: { flash: vi.fn(), shake: vi.fn() } },
  };
  return { scene: scene as unknown as Phaser.Scene, raw: scene, delayed };
}

describe('motionTween with animations enabled', () => {
  beforeEach(() => setAnimationsDisabled(false));

  it('delegates to scene.tweens.add', () => {
    const { scene, raw } = fakeScene();
    const cfg = { targets: {}, alpha: 0, duration: 100 };
    expect(motionTween(scene, cfg)).toEqual({ fake: true });
    expect(raw.tweens.add).toHaveBeenCalledWith(cfg);
  });

  it('forwards camera effects', () => {
    const { scene, raw } = fakeScene();
    cameraFlash(scene, 200, 1, 2, 3);
    cameraShake(scene, 200, 0.01);
    expect(raw.cameras.main.flash).toHaveBeenCalledWith(200, 1, 2, 3);
    expect(raw.cameras.main.shake).toHaveBeenCalledWith(200, 0.01);
  });
});

describe('motionTween with animations disabled', () => {
  beforeEach(() => setAnimationsDisabled(true));

  it('sets end values at once and completes', () => {
    const { scene, raw } = fakeScene();
    const target = { alpha: 1, scaleX: 1 };
    const onComplete = vi.fn();
    expect(motionTween(scene, { targets: target, alpha: 0, scaleX: 0, duration: 250, onComplete })).toBeNull();
    expect(target).toEqual({ alpha: 0, scaleX: 0 });
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(raw.tweens.add).not.toHaveBeenCalled();
  });

  it('leaves yoyo and infinite tweens static', () => {
    const { scene } = fakeScene();
    const a = { scale: 1 };
    const b = { alpha: 1 };
    const onComplete = vi.fn();
    motionTween(scene, { targets: a, scale: 1.25, yoyo: true, duration: 120, onComplete });
    motionTween(scene, { targets: b, alpha: 0.45, yoyo: true, repeat: -1, duration: 350 });
    expect(a.scale).toBe(1);
    expect(b.alpha).toBe(1);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('with keepUntilEnd, keeps the start state until delay + duration, then applies the end', () => {
    const { scene, delayed } = fakeScene();
    const t = { y: 100, alpha: 1 };
    const onComplete = vi.fn();
    motionTween(scene, { targets: t, y: -40, alpha: 0, duration: 900, onComplete, keepUntilEnd: true });
    expect(t).toEqual({ y: 100, alpha: 1 });
    expect(delayed).toHaveLength(1);
    expect(delayed[0]!.ms).toBe(900);
    delayed[0]!.fn();
    expect(t).toEqual({ y: -40, alpha: 0 });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('keepUntilEnd counts the delay', () => {
    const { scene, delayed } = fakeScene();
    motionTween(scene, { targets: { alpha: 1 }, alpha: 0, delay: 700, duration: 400, keepUntilEnd: true });
    expect(delayed[0]!.ms).toBe(1100);
  });

  it('skips camera effects', () => {
    const { scene, raw } = fakeScene();
    cameraFlash(scene, 200, 1, 2, 3);
    cameraShake(scene, 200, 0.01);
    expect(raw.cameras.main.flash).not.toHaveBeenCalled();
    expect(raw.cameras.main.shake).not.toHaveBeenCalled();
  });
});
