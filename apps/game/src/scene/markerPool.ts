/** Phaser-free fixed pool: reuse preallocated items instead of creating them mid-game. */
export class SlotPool<T> {
  private free: T[];

  constructor(items: T[]) {
    this.free = [...items];
  }

  /** A free item, or undefined when the pool is exhausted. */
  acquire(): T | undefined {
    return this.free.shift();
  }

  /** Give an item back; releasing one that is already free is ignored. */
  release(item: T): void {
    if (!this.free.includes(item)) this.free.push(item);
  }
}
