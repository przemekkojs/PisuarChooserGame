import { describe, expect, it, vi } from 'vitest';
import type { Board } from '@pisuar/core';
import { RigLayer } from '../src/scene/RigLayer';
import type { RigKind } from '../src/scene/rigData';

interface FakeRig {
  kind: RigKind;
  container: { visible: boolean; setVisible(v: boolean): unknown };
  place: ReturnType<typeof vi.fn>;
  startIdle: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  setVisible(v: boolean): void;
  destroy: ReturnType<typeof vi.fn>;
}

function setup() {
  const made: FakeRig[] = [];
  const fakeContainer = { add: vi.fn(), setVisible: vi.fn() };
  const scene = { add: { container: () => fakeContainer } };
  const makeRig = vi.fn((kind: RigKind): FakeRig => {
    const rig: FakeRig = {
      kind,
      container: { visible: true, setVisible(v) { this.visible = v; return this; } },
      place: vi.fn(),
      startIdle: vi.fn(),
      stop: vi.fn(),
      setVisible(v) { this.container.visible = v; },
      destroy: vi.fn(),
    };
    made.push(rig);
    return rig;
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const layer = new RigLayer(scene as any, makeRig as any);
  return { layer, makeRig, made };
}

const slot = (kind?: string) => ({ floor: 'clean', occupant: kind ? { kind } : null });
const board = (...kinds: (string | undefined)[]): Board => kinds.map(slot) as unknown as Board;
const rects = (n: number) => Array.from({ length: n }, (_, i) => ({ x: i * 100, y: 0, w: 100, h: 200 }));

describe('RigLayer', () => {
  it('gives rigs to occupants only', () => {
    const { layer } = setup();
    layer.sync(board('plain', undefined, 'gap', 'outOfOrder', 'buddyA'), rects(5));
    expect(layer.rigAt(0)).not.toBeNull();
    expect(layer.rigAt(1)).toBeNull();
    expect(layer.rigAt(2)).toBeNull();
    expect(layer.rigAt(3)).toBeNull();
    expect(layer.rigAt(4)).not.toBeNull();
  });

  it('reuses pooled rigs on re-sync', () => {
    const { layer, makeRig } = setup();
    layer.sync(board('plain', 'plain'), rects(2));
    expect(makeRig).toHaveBeenCalledTimes(2);
    layer.sync(board(undefined, 'plain', 'plain'), rects(3));
    expect(makeRig).toHaveBeenCalledTimes(2);
    expect(layer.rigAt(0)).toBeNull();
    expect(layer.rigAt(1)).not.toBeNull();
    expect(layer.rigAt(2)).not.toBeNull();
  });

  it('places in the floor-standing box of the slot and starts idle', () => {
    const { layer, made } = setup();
    layer.sync(board('plain'), rects(1));
    expect(made[0]!.place).toHaveBeenCalledWith({ x: 5, y: 12, w: 90, h: 200 });
    expect(made[0]!.startIdle).toHaveBeenCalledTimes(1);
  });

  it('shows no rig for slots the predicate rejects', () => {
    const { layer, makeRig } = setup();
    layer.sync(board('plain', 'buddyA'), rects(2), (i) => i === 1);
    expect(layer.rigAt(0)).toBeNull();
    expect(layer.rigAt(1)).not.toBeNull();
    expect(makeRig).toHaveBeenCalledTimes(1);
  });

  it('isLive is true only while acquired', () => {
    const { layer } = setup();
    layer.sync(board('plain'), rects(1));
    const rig = layer.rigAt(0);
    expect(layer.isLive(rig)).toBe(true);
    layer.clear();
    expect(layer.isLive(rig)).toBe(false);
  });

  it('clear releases all', () => {
    const { layer, made } = setup();
    layer.sync(board('plain', 'buddyA'), rects(2));
    layer.clear();
    expect(layer.rigAt(0)).toBeNull();
    expect(layer.rigAt(1)).toBeNull();
    expect(made.every((r) => r.container.visible === false)).toBe(true);
    expect(made.every((r) => r.stop.mock.calls.length === 1)).toBe(true);
  });

  it('setSlot acquires one slot without touching the others', () => {
    const { layer, made } = setup();
    layer.sync(board('plain', undefined, undefined), rects(3));
    const first = layer.rigAt(0);
    layer.setSlot(2, 'plain', rects(3)[2]!);
    expect(layer.rigAt(2)).not.toBeNull();
    expect(layer.rigAt(0)).toBe(first);
    expect(made).toHaveLength(2);
    expect(made[1]!.place).toHaveBeenCalledWith({ x: 205, y: 12, w: 90, h: 200 });
    expect(made[1]!.startIdle).toHaveBeenCalledTimes(1);
  });

  it('setSlot(null) releases to the pool and the rig is reused', () => {
    const { layer, makeRig } = setup();
    layer.setSlot(2, 'plain', rects(3)[2]!);
    const rig = layer.rigAt(2);
    layer.setSlot(2, null, rects(3)[2]!);
    expect(layer.rigAt(2)).toBeNull();
    expect(layer.isLive(rig)).toBe(false);
    layer.setSlot(1, 'plain', rects(3)[1]!);
    expect(makeRig).toHaveBeenCalledTimes(1);
  });

  it('does not carry a buddy lean over to a single-slot arrival on a pooled rig', () => {
    const { layer, made } = setup();
    layer.sync(board('buddyA', 'gap', 'buddyB'), rects(3));
    layer.setSlot(0, 'buddyA', rects(3)[0]!);
    expect(made[0]!.startIdle.mock.calls.at(-1)![1]).toBe(0);
  });
});
