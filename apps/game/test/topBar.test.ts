import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { TopBar } from '../src/scene/TopBar';
import { BAR_DEPTH, BAR_FONT } from '../src/scene/topBarLayout';
import { GAME_WIDTH } from '../src/constants';

interface FakeObj { x: number; y: number; visible: boolean; depth: number; text: string; [k: string]: unknown }

function fakeScene() {
  const objects: FakeObj[] = [];
  const texts: FakeObj[] = [];
  const mk = (list?: FakeObj[]) =>
    vi.fn((x = 0, y = 0, msg = '') => {
      const o: FakeObj = {
        x: typeof x === 'number' ? x : 0, y: typeof y === 'number' ? y : 0, visible: true, depth: 0,
        text: typeof msg === 'string' ? msg : '',
        setDepth(d: number) { o.depth = d; return o; },
        setVisible(v: boolean) { o.visible = v; return o; },
        setText(s: string) { o.text = s; return o; },
        setOrigin() { return o; }, setColor() { return o; }, setStroke() { return o; },
        fillStyle() { return o; }, lineStyle() { return o; }, fillCircle() { return o; }, strokeCircle() { return o; },
        fillRect() { return o; }, fillRoundedRect() { return o; }, strokeRoundedRect() { return o; },
      };
      objects.push(o);
      list?.push(o);
      return o;
    });
  const scene = { add: { graphics: mk(), text: mk(texts), rectangle: mk() }, scale: { width: GAME_WIDTH } };
  return { scene: scene as unknown as Phaser.Scene, objects, texts };
}

describe('TopBar', () => {
  it('creates exactly two texts, all at the bar depth', () => {
    const { scene, objects, texts } = fakeScene();
    new TopBar(scene);
    expect(texts).toHaveLength(2);
    for (const o of objects) expect(o.depth).toBe(BAR_DEPTH);
  });
  it('shows a large balance right-aligned, clear of the centre', () => {
    const { scene, texts } = fakeScene();
    const bar = new TopBar(scene);
    bar.setBalance(123456);
    const num = texts.find((t) => t.text === '123456');
    expect(num).toBeDefined();
    expect(num!.x - 6 * BAR_FONT * 0.6).toBeGreaterThan(GAME_WIDTH / 2 + 300);
  });
  it('centre label shows and hides', () => {
    const { scene, texts } = fakeScene();
    const bar = new TopBar(scene);
    bar.setCentre('Poziom 3');
    const c = texts.find((t) => t.text === 'Poziom 3');
    expect(c?.visible).toBe(true);
    bar.setCentre(null);
    expect(c?.visible).toBe(false);
  });
});
