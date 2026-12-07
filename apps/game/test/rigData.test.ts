import { describe, expect, it } from 'vitest';
import { PART_NAMES, RIGS, RIG_KINDS, idleExtra, idlePhase, idleSpec, partTextureKey, poseFor, rigKindOf } from '../src/scene/rigData';
import type { Pose } from '../src/scene/rigData';

const POSES: Pose[] = ['idle', 'happy', 'slip', 'sick', 'stare', 'brawl', 'needy', 'upset'];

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

describe('poseFor arm convention (outward-positive)', () => {
  it('uses outward-positive angles for both arms', () => {
    const a = (p: Pose) => poseFor('plain', p);
    expect([a('happy').armL.angle, a('happy').armR.angle]).toEqual([150, 150]);
    expect([a('slip').armL.angle, a('slip').armR.angle]).toEqual([70, 70]);
    expect([a('brawl').armL.angle, a('brawl').armR.angle]).toEqual([110, 110]);
    expect([a('sick').armL.angle, a('sick').armR.angle]).toEqual([-40, 0]);
    expect([a('stare').armL.angle, a('stare').armR.angle]).toEqual([0, 0]);
  });
});

describe('idleExtra', () => {
  it('trait kinds have an extra idle, plain and hero do not', () => {
    for (const k of ['shy', 'smelly', 'splasher', 'child', 'parent'] as const) {
      const extra = idleExtra(k);
      expect(extra.length).toBeGreaterThan(0);
      for (const x of extra) {
        expect(x.periodMs).toBeGreaterThan(0);
        expect(Math.abs(x.amplitude)).toBeLessThanOrEqual(60);
      }
    }
    expect(idleExtra('plain')).toEqual([]);
    expect(idleExtra('hero')).toEqual([]);
  });
});

describe('needy pose', () => {
  it('pulls both arms inward (hands in front) and tilts the head', () => {
    const r = poseFor('hero', 'needy');
    expect(r.armL.angle).toBeLessThan(0);
    expect(r.armR.angle).toBeLessThan(0);
    expect(r.head.angle).not.toBe(0);
  });
});

describe('upset pose', () => {
  it('drops the head and holds both arms stiffly out', () => {
    const r = poseFor('hero', 'upset');
    expect(r.head.angle).toBeGreaterThan(0);
    expect(r.armL.angle).toBeGreaterThan(0);
    expect(r.armR.angle).toBeGreaterThan(0);
  });
});
