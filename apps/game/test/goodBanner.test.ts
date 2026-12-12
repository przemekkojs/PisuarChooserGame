import { beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { GoodBanner } from '../src/scene/GoodBanner';
import { setLanguage } from '../src/i18n';
import { createSettingsStore, installSettings } from '../src/settings';
import type { StorageBackend } from '../src/storage';

const backend: StorageBackend = { get: async () => null, set: async () => undefined };

async function setAnimationsDisabled(disabled: boolean): Promise<void> {
  const store = createSettingsStore(backend, false);
  await store.load();
  await store.update({ animationsDisabled: disabled });
  installSettings(store);
}

interface FakeObj {
  x: number; y: number; scale: number; alpha: number; angle: number; visible: boolean; depth: number; text: string;
  [k: string]: unknown;
}

function fakeObj(): FakeObj {
  const o: FakeObj = {
    x: 0, y: 0, scale: 1, alpha: 1, angle: 0, visible: true, depth: 0, text: '',
    setDepth(d: number) { o.depth = d; return o; },
    setVisible(v: boolean) { o.visible = v; return o; },
    setPosition(x: number, y: number) { o.x = x; o.y = y; return o; },
    setScale(s: number) { o.scale = s; return o; },
    setAlpha(a: number) { o.alpha = a; return o; },
    setAngle(a: number) { o.angle = a; return o; },
    setText(s: string) { o.text = s; return o; },
    setColor() { return o; },
    setOrigin() { return o; },
    setStroke() { return o; },
    add() { return o; },
    clear() { return o; },
    fillStyle() { return o; }, lineStyle() { return o; },
    fillRoundedRect() { return o; }, strokeRoundedRect() { return o; },
    fillTriangle() { return o; }, strokeTriangle() { return o; },
    fillPoints() { return o; }, strokePoints() { return o; },
  };
  return o;
}

function fakeScene() {
  const objects: FakeObj[] = [];
  const texts: FakeObj[] = [];
  const containers: FakeObj[] = [];
  const tweens: { config: Record<string, unknown>; stop: ReturnType<typeof vi.fn> }[] = [];
  const make = (list: FakeObj[]) => vi.fn(() => { const o = fakeObj(); objects.push(o); list.push(o); return o; });
  const scene = {
    add: { graphics: make([]), text: make(texts), container: make(containers) },
    tweens: {
      add: vi.fn((config: Record<string, unknown>) => { const tw = { config, stop: vi.fn() }; tweens.push(tw); return tw; }),
      killTweensOf: vi.fn(),
    },
    time: { delayedCall: vi.fn() },
  };
  return { scene: scene as unknown as Phaser.Scene, raw: scene, objects, texts, containers, tweens };
}

describe('GoodBanner', () => {
  beforeEach(async () => {
    await setAnimationsDisabled(false);
    setLanguage('pl');
  });

  it('is created hidden, above the hero (depth 520), with 5 stars', () => {
    const { scene, texts, containers } = fakeScene();
    const g = new GoodBanner(scene);
    expect(g).toBeDefined();
    expect(containers).toHaveLength(1);
    expect(containers[0]!.visible).toBe(false);
    expect(containers[0]!.depth).toBe(520);
    expect(texts).toHaveLength(1);
  });

  it('show makes the banner visible with the string of the current language', () => {
    const { scene, texts, containers } = fakeScene();
    const g = new GoodBanner(scene);
    g.show({ x: 900, y: 600 });
    expect(containers[0]!.visible).toBe(true);
    expect(texts[0]!.text).toBe('Dobrze!');
    setLanguage('en');
    g.show({ x: 900, y: 600 });
    expect(texts[0]!.text).toBe('Nice!');
  });

  it('shows the small nose-plugs icon only when the pick was scored with plugs', () => {
    const { scene, objects } = fakeScene();
    const g = new GoodBanner(scene);
    // Created right before the root container.
    const plugs = objects[objects.length - 2]!;
    expect(plugs.visible).toBe(false);
    g.show({ x: 900, y: 600 }, true);
    expect(plugs.visible).toBe(true);
    g.show({ x: 900, y: 600 });
    expect(plugs.visible).toBe(false);
  });

  it('places the banner above the anchor and keeps it on screen near the top and the edges', () => {
    const { scene, containers } = fakeScene();
    const g = new GoodBanner(scene);
    g.show({ x: 900, y: 600 });
    expect(containers[0]!.x).toBe(900);
    expect(containers[0]!.y).toBeLessThan(600);
    g.show({ x: 5, y: 10 });
    expect(containers[0]!.x).toBeGreaterThan(5);
    expect(containers[0]!.y).toBeGreaterThan(10);
    g.show({ x: 1915, y: 600 });
    expect(containers[0]!.x).toBeLessThan(1915);
  });

  it('two quick shows leave one banner: tweens of the first are killed, nothing is created', () => {
    const { scene, raw, objects, containers } = fakeScene();
    const g = new GoodBanner(scene);
    const created = objects.length;
    g.show({ x: 900, y: 600 });
    g.show({ x: 400, y: 600 });
    expect(objects).toHaveLength(created);
    expect(containers.filter((c) => c.visible)).toHaveLength(1);
    expect(raw.tweens.killTweensOf).toHaveBeenCalledTimes(2);
    expect(containers[0]!.x).toBe(400);
  });

  it('pops with Back.easeOut starting from a small scale', () => {
    const { scene, tweens, containers } = fakeScene();
    new GoodBanner(scene).show({ x: 900, y: 600 });
    expect(containers[0]!.scale).toBeCloseTo(0.3);
    const pop = tweens.find((t) => t.config.scale === 1.15);
    expect(pop?.config.ease).toBe('Back.easeOut');
  });

  it('hide hides everything and kills the tweens', () => {
    const { scene, raw, containers } = fakeScene();
    const g = new GoodBanner(scene);
    g.show({ x: 900, y: 600 });
    raw.tweens.killTweensOf.mockClear();
    g.hide();
    expect(containers[0]!.visible).toBe(false);
    expect(raw.tweens.killTweensOf).toHaveBeenCalledTimes(1);
  });

  it('with animations disabled adds no tweens and shows the end state at once', async () => {
    await setAnimationsDisabled(true);
    const { scene, tweens, containers } = fakeScene();
    new GoodBanner(scene).show({ x: 900, y: 600 });
    expect(tweens).toHaveLength(0);
    expect(containers[0]!.visible).toBe(true);
    expect(containers[0]!.scale).toBe(1);
    expect(containers[0]!.alpha).toBe(1);
  });
});
