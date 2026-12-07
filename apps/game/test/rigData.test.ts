import { describe, expect, it } from 'vitest';
import { PART_NAMES, RIGS, RIG_KINDS, idlePhase, idleSpec, partTextureKey, poseFor, rigKindOf } from '../src/scene/rigData';
import type { Pose } from '../src/scene/rigData';

const POSES: Pose[] = ['idle', 'happy', 'slip', 'sick', 'stare', 'brawl'];

describe('rigData', () => {
  it('has valid parts for every kind', () => {
    expect(RIG_KINDS).toHaveLength(7);
    for (const k of RIG_KINDS) {
      expect(RIGS[k].w).toBeGreaterThan(0);
      expect(RIGS[k].h).toBeGreaterThan(0);
      for (const p of PART_NAMES) {
        const s = RIGS[k].parts[p];
        expect(s.w).toBeGreaterThan(0);
        expect(s.h).toBeGreaterThan(0);
        expect(s.originX).toBeGreaterThanOrEqual(0);
        expect(s.originX).toBeLessThanOrEqual(1);
        expect(s.originY).toBeGreaterThanOrEqual(0);
        expect(s.originY).toBeLessThanOrEqual(1);
      }
    }
  });
  it('maps texture keys and occupant kinds', () => {
    expect(partTextureKey('plain', 'armR')).toBe('plain_arm');
    expect(partTextureKey('plain', 'armL')).toBe('plain_arm');
    expect(partTextureKey('hero', 'head')).toBe('hero_head');
    expect(rigKindOf('gap')).toBeNull();
    expect(rigKindOf('outOfOrder')).toBeNull();
    expect(rigKindOf('shy')).toBe('shy');
  });
  it('poses are finite and idle is neutral', () => {
    for (const k of RIG_KINDS) {
      for (const pose of POSES) {
        const r = poseFor(k, pose);
        for (const p of PART_NAMES) {
          expect(Number.isFinite(r[p].angle)).toBe(true);
          expect(Number.isFinite(r[p].dy)).toBe(true);
          if (pose === 'idle') expect(r[p]).toEqual({ angle: 0, dy: 0 });
        }
      }
      expect(Number.isFinite(idleSpec(k).periodMs)).toBe(true);
    }
  });
  it('idlePhase stays in range', () => {
    const v = idlePhase(3, 0.5);
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(2000);
  });
});
