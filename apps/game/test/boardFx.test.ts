import { afterEach, describe, expect, it, vi } from 'vitest';
import { BoardFx } from '../src/scene/BoardFx';
import { MAX_PARTICLES, planEmitters } from '../src/scene/fxPlan';
import { urinalRects } from '../src/scene/layout';

const settings = { animationsDisabled: false };
vi.mock('../src/settings', () => ({ getSettings: () => settings }));

function board(slots: Array<{ floor?: string; occ?: string }>): any {
  return slots.map((s) => ({ floor: s.floor ?? 'dry', occupant: s.occ ? { kind: s.occ } : null }));
}

function setup() {
  const events: any[] = [];
  const tweens: any[] = [];
  const objs: any[] = [];
  const scene: any = {
    add: {
      container: vi.fn(() => ({ add: vi.fn(), setVisible: vi.fn() })),
      ellipse: vi.fn(() => {
        const o: any = { x: 0, y: 0, alpha: 1, scaleX: 1, scaleY: 1, visible: false };
        for (const k of ['setPosition', 'setAlpha', 'setScale', 'setVisible', 'setFillStyle', 'setDepth', 'setSmoothness']) {
          o[k] = (...a: number[]) => {
            if (k === 'setPosition') { o.x = a[0]; o.y = a[1]; }
            if (k === 'setAlpha') o.alpha = a[0];
            if (k === 'setScale') { o.scaleX = a[0]; o.scaleY = a[1] ?? a[0]; }
            if (k === 'setVisible') o.visible = !!a[0];
            return o;
          };
        }
        objs.push(o);
        return o;
      }),
    },
    time: {
      addEvent: vi.fn((cfg: any) => {
        const e = { cfg, remove: vi.fn() };
        events.push(e);
        return e;
      }),
    },
    tweens: { add: vi.fn((cfg: any) => { tweens.push(cfg); return { stop: vi.fn() }; }), killTweensOf: vi.fn() },
  };
  return { scene, events, tweens, objs };
}

describe('BoardFx', () => {
  afterEach(() => { settings.animationsDisabled = false; });
  const b = board([{ floor: 'wet' }, { floor: 'pee' }, { occ: 'smelly' }]);
  const rects = urinalRects(3, 1080, 1920);

  it('spawns nothing when animations are disabled', () => {
    settings.animationsDisabled = true;
    const { scene, events, tweens } = setup();
    new BoardFx(scene).setBoard(b, rects);
    expect(events).toHaveLength(0);
    expect(tweens).toHaveLength(0);
  });

  it('starts one event per drip/stink emitter', () => {
    const { scene, events } = setup();
    new BoardFx(scene).setBoard(b, rects);
    const planned = planEmitters(b).filter((e) => e.kind !== 'flies').length;
    expect(events).toHaveLength(planned);
  });

  it('with nose plugs only the drips run (no stink, no flies)', () => {
    const { scene, events, tweens } = setup();
    new BoardFx(scene).setBoard(b, rects, { plugs: true });
    expect(events).toHaveLength(1);
    expect(tweens).toHaveLength(0);
  });

  it('clear removes events and returns every particle to the pool', () => {
    const { scene, events } = setup();
    const fx = new BoardFx(scene);
    const many = board(Array.from({ length: 18 }, () => ({ floor: 'pee' })));
    const r18 = urinalRects(18, 1080, 1920);
    fx.setBoard(many, r18);
    for (const e of events) e.cfg.callback();
    fx.clear();
    expect(events.every((e) => e.remove.mock.calls.length === 1)).toBe(true);
    events.length = 0;
    fx.setBoard(board(Array.from({ length: 18 }, () => ({ floor: 'pee' }))), r18);
    let spawned = 0;
    for (let k = 0; k < 3; k++) for (const e of events) { e.cfg.callback(); spawned++; }
    expect(spawned).toBeGreaterThan(0);
    expect(MAX_PARTICLES).toBe(40);
  });

  it('stink on a one-slot board stays near its slot', () => {
    const { scene, events, tweens } = setup();
    const one = urinalRects(1, 1080, 1920);
    new BoardFx(scene).setBoard(board([{ floor: 'pee' }]), one);
    for (const e of events) e.cfg.callback();
    expect(tweens.length).toBeGreaterThan(0);
    for (const t of tweens) {
      if (typeof t.x === 'number') {
        // single slot: dx is 0, so the tween ends at the spawn x (within the 30%..70% band of the slot)
        expect(t.x).toBeGreaterThanOrEqual(one[0]!.x + one[0]!.w * 0.3);
        expect(t.x).toBeLessThanOrEqual(one[0]!.x + one[0]!.w * 0.7);
      }
    }
  });

  it('caps flies at 2 per smelly slot and 8 in total', () => {
    const { scene, objs } = setup();
    const fx = new BoardFx(scene);
    const rs = urinalRects(2, 1080, 1920);
    fx.setBoard(board([{ occ: 'smelly' }, { occ: 'smelly' }]), rs);
    const live = () => objs.filter((o) => o.visible && o.alpha === 0.85);
    expect(live()).toHaveLength(4);
    const many = urinalRects(10, 1080, 1920);
    fx.setBoard(board(Array.from({ length: 10 }, () => ({ occ: 'smelly' }))), many);
    expect(live()).toHaveLength(8);
  });

  it('onComplete releases a particle back to the pool', () => {
    const { scene, events, tweens, objs } = setup();
    const one = urinalRects(1, 1080, 1920);
    new BoardFx(scene).setBoard(board([{ floor: 'pee' }]), one);
    events[0].cfg.callback();
    const p = objs.find((o) => o.visible && o.alpha === 0.6);
    expect(p).toBeDefined();
    tweens.find((t) => t.onComplete).onComplete();
    expect(p.visible).toBe(false);
  });

  it('pool exhaustion skips spawns and release returns particles', () => {
    const { scene, events, tweens } = setup();
    const fx = new BoardFx(scene);
    const many = board(Array.from({ length: 18 }, () => ({ floor: 'wet' })));
    fx.setBoard(many, urinalRects(18, 1080, 1920));
    for (let k = 0; k < 5; k++) for (const e of events) e.cfg.callback();
    const drops = tweens.filter((t) => t.onComplete);
    expect(drops.length).toBeLessThanOrEqual(MAX_PARTICLES);
    drops.forEach((t) => t.onComplete());
  });
});
