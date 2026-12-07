import { describe, expect, it } from 'vitest';
import { heroReaction, occupiedReaction } from '../src/scene/reactionView';

describe('heroReaction', () => {
  it('is happy after a best pick', () => expect(heroReaction('best', null)).toBe('happy'));
  it('slips on a wet floor', () => expect(heroReaction('worse', 'floorWet')).toBe('slip'));
  it('feels sick near pee and a smelly person', () => {
    expect(heroReaction('worse', 'floorPee')).toBe('sick');
    expect(heroReaction('worse', 'smelly')).toBe('sick');
  });
  it('stares with a child or a parent', () => {
    expect(heroReaction('worse', 'child')).toBe('stare');
    expect(heroReaction('worse', 'parent')).toBe('stare');
  });
  it('is uneasy (sick) for the remaining reasons', () => {
    for (const r of ['plain', 'shy', 'splasher'] as const) expect(heroReaction('worse', r)).toBe('sick');
    expect(heroReaction('worse', null)).toBe('sick');
  });
});

describe('occupiedReaction', () => {
  it('stares at the gap between father and son', () => expect(occupiedReaction('gap')).toBe('stare'));
  it('brawls over an urinal with anyone or anything else', () => {
    for (const k of ['plain', 'smelly', 'child', 'parent', 'shy', 'splasher', 'outOfOrder'] as const) {
      expect(occupiedReaction(k)).toBe('brawl');
    }
  });
});
