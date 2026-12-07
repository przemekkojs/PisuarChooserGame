import { describe, expect, it, vi } from 'vitest';
import { ReactionFx } from '../src/scene/ReactionFx';

vi.mock('../src/scene/motion', () => ({ motionTween: vi.fn(() => null) }));
vi.mock('../src/scene/placeholders', () => ({
  PALETTE: { hero: 0x123456 },
  makeText: vi.fn(() => {
    const t = { visible: false, setDepth: () => t, setVisible: (v: boolean) => { t.visible = v; return t; }, setPosition: () => t, setAlpha: () => t };
    return t;
  }),
}));

const rect = { x: 10, y: 20, w: 100, h: 200 };

function fakeRig() {
  return {
    kind: 'hero' as const,
    container: { setDepth: vi.fn() },
    place: vi.fn(),
    setPose: vi.fn(),
    startIdle: vi.fn(),
    stop: vi.fn(),
    setTint: vi.fn(),
    setVisible: vi.fn(),
    destroy: vi.fn(),
  };
}

function setup(ready = true) {
  const rects: any[] = [];
  const scene = {
    add: {
      rectangle: vi.fn(() => {
        const r: any = { setOrigin: () => r, setDepth: () => r, destroy: vi.fn(), scaleX: 1 };
        rects.push(r);
        return r;
      }),
      circle: vi.fn(() => {
        const c: any = { setDepth: () => c, destroy: vi.fn() };
        return c;
      }),
    },
    textures: { exists: vi.fn(() => ready) },
    tweens: { killTweensOf: vi.fn() },
    time: { delayedCall: vi.fn(() => ({ remove: vi.fn() })) },
  };
  const heroes: ReturnType<typeof fakeRig>[] = [];
  const fx = new ReactionFx(scene as any, () => {
    const r = fakeRig();
    heroes.push(r);
    return r as any;
  });
  return { fx, heroes, scene, rects };
}

describe('ReactionFx', () => {
  it('happy creates a hero rig and poses it', () => {
    const { fx, heroes } = setup();
    fx.playHero('happy', rect);
    expect(heroes).toHaveLength(1);
    expect(heroes[0]!.place).toHaveBeenCalled();
    expect(heroes[0]!.setPose).toHaveBeenCalledWith('happy');
  });

  it('sick tints the hero', () => {
    const { fx, heroes } = setup();
    fx.playHero('sick', rect);
    expect(heroes[0]!.setPose).toHaveBeenCalledWith('sick');
    expect(heroes[0]!.setTint).toHaveBeenCalledWith(0x86c05a);
  });

  it('clear after brawl stops and resets the foe and destroys the hero; twice is safe', () => {
    const { fx, heroes } = setup();
    const foe = fakeRig();
    fx.playOccupied('brawl', rect, foe as any);
    expect(heroes[0]!.setPose).toHaveBeenCalledWith('brawl');
    expect(foe.setPose).toHaveBeenCalledWith('brawl');
    fx.clear();
    fx.clear();
    expect(foe.stop).toHaveBeenCalled();
    expect(foe.startIdle).toHaveBeenCalledTimes(1);
    expect(heroes[0]!.destroy).toHaveBeenCalledTimes(1);
  });

  it('dispose does not restart foe idles', () => {
    const { fx } = setup();
    const foe = fakeRig();
    fx.playOccupied('brawl', rect, foe as any);
    fx.dispose();
    expect(foe.startIdle).not.toHaveBeenCalled();
  });

  it('a foe no longer live (released by a rebuild) is not restarted', () => {
    const live = { v: true };
    const fx = new ReactionFx(setup().scene as any, () => fakeRig() as any, () => live.v);
    const foe = fakeRig();
    fx.playOccupied('brawl', rect, foe as any);
    live.v = false;
    fx.clear();
    expect(foe.startIdle).not.toHaveBeenCalled();
  });

  it('brawl with a null foe still plays', () => {
    const { fx, heroes } = setup();
    fx.playOccupied('brawl', rect, null);
    expect(heroes[0]!.setPose).toHaveBeenCalledWith('brawl');
  });

  it('occupied stare poses the hero stare', () => {
    const { fx, heroes } = setup();
    fx.playOccupied('stare', rect, fakeRig() as any);
    expect(heroes[0]!.setPose).toHaveBeenCalledWith('stare');
  });

  it('falls back to a rectangle when rig textures are missing', () => {
    const { fx, heroes, scene } = setup(false);
    fx.playHero('happy', rect);
    expect(heroes).toHaveLength(0);
    expect(scene.add.rectangle).toHaveBeenCalled();
    fx.clear();
  });
});
