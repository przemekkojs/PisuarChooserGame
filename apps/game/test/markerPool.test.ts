import { describe, expect, it } from 'vitest';
import { SlotPool } from '../src/scene/markerPool';

describe('SlotPool', () => {
  it('hands out items in order, then undefined when exhausted', () => {
    const p = new SlotPool(['a', 'b']);
    expect(p.acquire()).toBe('a');
    expect(p.acquire()).toBe('b');
    expect(p.acquire()).toBeUndefined();
  });

  it('hands a released item out again', () => {
    const p = new SlotPool(['a']);
    const a = p.acquire()!;
    p.release(a);
    expect(p.acquire()).toBe('a');
  });

  it('does not duplicate an item released twice', () => {
    const p = new SlotPool(['a']);
    const a = p.acquire()!;
    p.release(a);
    p.release(a);
    expect(p.acquire()).toBe('a');
    expect(p.acquire()).toBeUndefined();
  });

  it('is empty for an empty pool', () => {
    expect(new SlotPool<string>([]).acquire()).toBeUndefined();
  });
});
