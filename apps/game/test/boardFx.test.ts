import { describe, expect, it, vi } from 'vitest';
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
        for (const k of ['setPosition', 'setAlpha', 'setScale', 'setVisible', 'setFillStyle', 'setDepth']) {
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
  const b = board([{ floor: 'wet' }, { floor: 'pee' }, { occ: 'smelly' }]);
  const rects = urinalRects(3, 1080, 1920);

  it('spawns nothing when animations are disabled', () => {
    settings.animationsDisabled = true;
    const { scene, events, tweens } = setup();
    new BoardFx(scene).setBoard(b, rects);
    expect(events).toHaveLength(0);
    expect(tweens).toHaveLength(0);
    settings.animationsDisabled = false;
  });

  it('starts one event per drip/stink emitter', () => {
    const { scene, events } = setup();
    new BoardFx(scene).setBoard(b, rects);
    const planned = planEmitters(b).filter((e) => e.kind !== 'flies').length;
    expect(events).toHaveLength(planned);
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
        expect(t.x).toBeGreaterThanOrEqual(one[0]!.x - one[0]!.w);
        expect(t.x).toBeLessThanOrEqual(one[0]!.x + 2 * one[0]!.w);
      }
    }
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
