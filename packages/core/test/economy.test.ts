import { describe, expect, it } from 'vitest';
import {
  FREEZE_MS,
  IN_RUN_MARKUP,
  POWER_UP_IDS,
  SCORING,
  SHOP,
  bundleSaving,
  shopPrice,
} from '../src';

describe('SCORING', () => {
  it('has the shop-era values', () => {
    expect(SCORING).toEqual({ rewardBest: 20, penaltyPerCost: 6, maxPenalty: 30 });
  });
});

describe('shop catalogue', () => {
  it('lists every price', () => {
    const prices = Object.fromEntries(SHOP.map((i) => [i.id, i.price]));
    expect(prices).toEqual({
      hint: 50, skip: 250, pants: 500, freeze1: 50, freeze2: 100, freeze3: 200,
      plugs: 200, mop: 200, cleaner: 300, starter: 700, mysteryBox: 250,
    });
  });
  it('mysteryBox has no contents', () => {
    expect(SHOP.find((i) => i.id === 'mysteryBox')!.contents).toEqual({});
  });
  it('singles contain one of themselves; starter bundles four', () => {
    for (const id of POWER_UP_IDS) {
      expect(SHOP.find((i) => i.id === id)!.contents).toEqual({ [id]: 1 });
    }
    expect(SHOP.find((i) => i.id === 'starter')!.contents).toEqual({ skip: 1, pants: 1, freeze1: 1, hint: 1 });
  });
  it('in-run markup is 1.5x rounded', () => {
    expect(IN_RUN_MARKUP).toBe(1.5);
    expect(shopPrice('hint', false)).toBe(50);
    expect(shopPrice('hint', true)).toBe(75);
    expect(shopPrice('pants', true)).toBe(750);
    expect(shopPrice('mysteryBox', false)).toBe(250);
  });
  it('bundle saving', () => {
    expect(bundleSaving('starter')).toBe(150);
    expect(bundleSaving('hint')).toBe(0);
  });
  it('freeze durations', () => {
    expect(FREEZE_MS).toEqual({ freeze1: 3000, freeze2: 5000, freeze3: 10000 });
  });
});
