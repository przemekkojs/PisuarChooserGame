export type HeartState = 'none' | 'slow' | 'fast';

/** Heartbeat for the time left: under 5 s slow, under 3 s fast; only while the level is being played. */
export function heartState(timeLeftMs: number, phase: string, paused: boolean): HeartState {
  if (phase !== 'PLAYING' || paused) return 'none';
  if (timeLeftMs < 3000) return 'fast';
  if (timeLeftMs < 5000) return 'slow';
  return 'none';
}
