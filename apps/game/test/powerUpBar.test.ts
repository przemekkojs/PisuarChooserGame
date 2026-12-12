import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { createGame, emptyInventory, type GameState } from '@pisuar/core';
import { PowerUpBar } from '../src/scene/PowerUpBar';

/* eslint-disable @typescript-eslint/no-explicit-any */
function fakeObj(kind: string): any {
  const calls: string[] = [];
  const o: any = { kind, calls, visible: true, alpha: 1, scale: 1, texture: '', text: '', destroyed: false };
  const chain = (name: string, fn?: (...a: any[]) => void) => (...a: any[]) => {
    calls.push(name);
    fn?.(...a);
    return o;
  };
  for (const m of [
    'fillStyle', 'lineStyle', 'fillRoundedRect', 'strokeRoundedRect', 'fillCircle', 'strokeCircle', 'fillPoints',
    'strokePoints', 'fillRect', 'strokeRect', 'fillTriangle', 'strokeTriangle', 'lineBetween', 'clear', 'setOrigin',
    'setStroke', 'setDepth', 'setColor', 'setPosition',
  ]) o[m] = chain(m);
  o.setVisible = chain('setVisible', (v: boolean) => (o.visible = v));
  o.setAlpha = chain('setAlpha', (a: number) => (o.alpha = a));
  o.setScale = chain('setScale', (s: number) => (o.scale = s));
  o.setTexture = chain('setTexture', (k: string) => (o.texture = k));
  o.setText = chain('setText', (t: string) => (o.text = t));
  o.generateTexture = chain('generateTexture');
  o.destroy = chain('destroy', () => (o.destroyed = true));
  return o;
}

function fakeScene() {
  const textures = new Set<string>();
  const graphics: any[] = [];
  const images: any[] = [];
  const texts: any[] = [];
  const generated: string[] = [];
  const scene = {
    add: {
      graphics: vi.fn(() => {
        const g = fakeObj('graphics');
        g.generateTexture = (key: string) => {
          generated.push(key);
          textures.add(key);
          return g;
        };
        graphics.push(g);
        return g;
      }),
      image: vi.fn((_x: number, _y: number, key: string) => {
        const i = fakeObj('image');
        i.texture = key;
        images.push(i);
        return i;
      }),
      text: vi.fn(() => {
        const t = fakeObj('text');
        texts.push(t);
        return t;
      }),
      container: vi.fn(() => fakeObj('container')),
    },
    textures: { exists: (k: string) => textures.has(k) },
    tweens: { add: vi.fn(() => ({ stop: vi.fn() })), killTweensOf: vi.fn() },
  };
  return { scene: scene as unknown as Phaser.Scene, graphics, images, texts, generated };
}

function state(inv: Partial<GameState['inventory']>, used: GameState['usedThisBoard'] = []): GameState {
  const g = createGame({ seed: 1, balance: 0, records: { easy: 0, medium: 0, hard: 0 }, inventory: emptyInventory() });
  return { ...g.state, inventory: { ...emptyInventory(), ...inv }, usedThisBoard: used };
}

describe('PowerUpBar', () => {
  it('bakes icon, background and badge textures once and keeps no live Graphics', () => {
    const f = fakeScene();
    new PowerUpBar(f.scene);
    expect(f.generated).toHaveLength(9 + 3 + 3);
    expect(new Set(f.generated).size).toBe(f.generated.length);
    expect(f.graphics.every((g) => g.destroyed)).toBe(true);
    // A second run (scene restart) reuses the textures.
    const before = f.generated.length;
    new PowerUpBar(f.scene);
    expect(f.generated).toHaveLength(before);
  });

  it('refresh swaps textures only when an icon changes', () => {
    const f = fakeScene();
    const bar = new PowerUpBar(f.scene);
    bar.refresh(state({ hint: 2 }));
    const touched = () => [...f.images, ...f.texts].reduce((n, o) => n + o.calls.length, 0);
    const n0 = touched();
    bar.refresh(state({ hint: 2 }));
    expect(touched()).toBe(n0);
    bar.refresh(state({ hint: 1 }, ['hint']));
    expect(touched()).toBeGreaterThan(n0);
    expect(f.images.some((i) => i.texture.includes('used'))).toBe(true);
  });

  it('no taps while hidden', () => {
    const f = fakeScene();
    const bar = new PowerUpBar(f.scene);
    bar.setVisible(false);
    expect(bar.hit(960, 1000)).toBeNull();
  });
});
