import { beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { CharacterRig } from '../src/scene/CharacterRig';
import { RIGS } from '../src/scene/rigData';
import { createSettingsStore, installSettings } from '../src/settings';
import type { StorageBackend } from '../src/storage';

const backend: StorageBackend = { get: async () => null, set: async () => undefined };

async function setAnimationsDisabled(disabled: boolean): Promise<void> {
  const store = createSettingsStore(backend, false);
  await store.load();
  await store.update({ animationsDisabled: disabled });
  installSettings(store);
}

interface FakeImage {
  key: string; x: number; y: number; angle: number; flipX: boolean; tint: number | null; visible: boolean;
  setOrigin: (x: number, y: number) => FakeImage;
  setFlipX: (f: boolean) => FakeImage;
  setTint: (c: number) => FakeImage;
  clearTint: () => FakeImage;
}

function fakeScene() {
  const images: FakeImage[] = [];
  const tweens: { config: Record<string, unknown>; stop: ReturnType<typeof vi.fn> }[] = [];
  const container = {
    x: 0, y: 0, scale: 1, visible: true, destroyed: false,
    add: vi.fn(),
    setPosition(x: number, y: number) { this.x = x; this.y = y; return this; },
    setScale(s: number) { this.scale = s; return this; },
    setVisible(v: boolean) { this.visible = v; return this; },
    destroy() { this.destroyed = true; },
  };
  const scene = {
    add: {
      container: vi.fn(() => container),
      image: vi.fn((x: number, y: number, key: string) => {
        const img: FakeImage = {
          key, x, y, angle: 0, flipX: false, tint: null, visible: true,
          setOrigin() { return img; },
          setFlipX(f) { img.flipX = f; return img; },
          setTint(c) { img.tint = c; return img; },
          clearTint() { img.tint = null; return img; },
        };
        images.push(img);
        return img;
      }),
    },
    tweens: { add: vi.fn((config: Record<string, unknown>) => { const t = { config, stop: vi.fn() }; tweens.push(t); return t; }) },
    time: { delayedCall: vi.fn() },
  };
  return { scene: scene as unknown as Phaser.Scene, images, tweens, container };
}

describe('CharacterRig', () => {
  beforeEach(() => setAnimationsDisabled(false));

  it('creates body, head and two arms, the right arm mirrored', () => {
    const { scene, images } = fakeScene();
    new CharacterRig(scene, 'plain');
    expect(images.map((i) => i.key)).toEqual(['plain_body', 'plain_head', 'plain_arm', 'plain_arm']);
    expect(images[2]!.flipX).toBe(false);
    expect(images[3]!.flipX).toBe(true);
  });

  it('place bottom-aligns the scaled figure inside the rect', () => {
    const { scene, container } = fakeScene();
    const rig = new CharacterRig(scene, 'plain');
    rig.place({ x: 100, y: 50, w: 500, h: 210 });
    const spec = RIGS.plain;
    expect(container.scale).toBeCloseTo(210 / spec.h);
    expect(container.y + spec.h * container.scale).toBeCloseTo(260);
    expect(container.x + (spec.w * container.scale) / 2).toBeCloseTo(350);
  });

  it('with animations disabled startIdle makes no tweens and keeps angle 0', async () => {
    await setAnimationsDisabled(true);
    const { scene, images, tweens } = fakeScene();
    const rig = new CharacterRig(scene, 'plain');
    rig.startIdle(500);
    expect(tweens).toHaveLength(0);
    expect(images.every((i) => i.angle === 0)).toBe(true);
  });

  it('with animations enabled startIdle tweens the parts, delayed by phase modulo the period', () => {
    const { scene, tweens } = fakeScene();
    const rig = new CharacterRig(scene, 'plain');
    rig.startIdle(2300);
    expect(tweens.length).toBeGreaterThanOrEqual(3);
    for (const t of tweens) {
      expect(t.config.yoyo).toBe(true);
      expect(t.config.repeat).toBe(-1);
      expect(t.config.delay).toBe(300);
    }
  });

  it('startIdle adds extra tweens for trait kinds, none for plain, none when disabled', async () => {
    const plain = fakeScene();
    new CharacterRig(plain.scene, 'plain').startIdle(0);
    const smelly = fakeScene();
    new CharacterRig(smelly.scene, 'smelly').startIdle(0);
    expect(smelly.tweens.length).toBeGreaterThan(plain.tweens.length);
    expect(smelly.tweens.every((t) => t.config.repeat === -1)).toBe(true);
    await setAnimationsDisabled(true);
    const off = fakeScene();
    const rig = new CharacterRig(off.scene, 'smelly');
    rig.startIdle(0);
    expect(off.tweens).toHaveLength(0);
    expect(off.images.every((i) => i.angle === 0)).toBe(true);
  });

  it('applies outward-positive arm angles, mirrored for the right arm', () => {
    const { scene, images, tweens } = fakeScene();
    const rig = new CharacterRig(scene, 'plain');
    rig.setPose('slip');
    const arms = tweens.filter((t) => images.includes(t.config.targets as FakeImage) && 'angle' in t.config);
    const byTarget = new Map(arms.map((t) => [t.config.targets, t.config.angle]));
    expect(byTarget.get(images[2])).toBe(70);
    expect(byTarget.get(images[3])).toBe(-70);
  });

  it('setPose stops previous tweens and loops happy', () => {
    const { scene, tweens } = fakeScene();
    const rig = new CharacterRig(scene, 'plain');
    rig.startIdle(0);
    const idle = [...tweens];
    rig.setPose('happy');
    idle.forEach((t) => expect(t.stop).toHaveBeenCalled());
    const fresh = tweens.slice(idle.length);
    expect(fresh.some((t) => t.config.yoyo === true && t.config.repeat === -1 && t.config.duration === 180)).toBe(true);
  });

  it('with animations disabled loop poses show a static end pose; stop returns to neutral', async () => {
    await setAnimationsDisabled(true);
    const { scene, images } = fakeScene();
    const rig = new CharacterRig(scene, 'plain');
    rig.setPose('happy');
    expect(images[2]!.angle).toBe(150);
    expect(images[3]!.angle).toBe(-150);
    rig.setPose('brawl');
    expect(images[2]!.angle).toBe(110);
    expect(images[3]!.angle).toBe(-110);
    rig.stop();
    expect(images.every((i) => i.angle === 0)).toBe(true);
    rig.startIdle(0);
    expect(images.every((i) => i.angle === 0)).toBe(true);
  });

  it('setPose slip with animations disabled applies the end pose', async () => {
    await setAnimationsDisabled(true);
    const { scene, images } = fakeScene();
    const rig = new CharacterRig(scene, 'plain');
    rig.setPose('slip');
    expect(images[2]!.angle).toBe(70);
    expect(images[3]!.angle).toBe(-70);
  });

  it('stop clears tint, tweens and angles', () => {
    const { scene, images, tweens } = fakeScene();
    const rig = new CharacterRig(scene, 'plain');
    rig.startIdle(0);
    rig.setTint(0x86c05a);
    expect(images.every((i) => i.tint === 0x86c05a)).toBe(true);
    images[2]!.angle = 40;
    rig.stop();
    expect(images.every((i) => i.tint === null && i.angle === 0)).toBe(true);
    tweens.forEach((t) => expect(t.stop).toHaveBeenCalled());
  });

  it('destroy destroys the container', () => {
    const { scene, container } = fakeScene();
    new CharacterRig(scene, 'plain').destroy();
    expect(container.destroyed).toBe(true);
  });

  it('keeps the buddy lean when idle restarts without a facing (after a brawl)', () => {
    const { scene, images, tweens } = fakeScene();
    const rig = new CharacterRig(scene, 'buddyA');
    rig.startIdle(0, -1);
    rig.stop();
    tweens.length = 0;
    rig.startIdle(0);
    expect(tweens.some((t) => t.config.targets === images[1] && t.config.angle === -14)).toBe(true);
  });
});
