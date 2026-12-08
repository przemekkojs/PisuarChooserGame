/** 0-100 (settings) -> 0-1; anything not a finite number is silence. */
export function clampVolume(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.min(100, Math.max(0, v)) / 100;
}

/** Moves `current` towards `target` linearly (a full 0-1 swing takes `durationMs`), never overshooting. */
export function stepFade(current: number, target: number, dtMs: number, durationMs: number): number {
  if (durationMs <= 0) return target;
  const step = dtMs / durationMs;
  if (current < target) return Math.min(target, current + step);
  return Math.max(target, current - step);
}

/** Random variant, never the same as `last` when there are at least two. */
export function pickVariant(keys: readonly string[], last: string | null, rand: () => number): string {
  const pool = keys.length > 1 ? keys.filter((k) => k !== last) : keys;
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]!;
}
