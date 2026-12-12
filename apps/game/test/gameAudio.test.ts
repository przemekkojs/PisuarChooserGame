import { describe, expect, it } from 'vitest';
import { cueForEvent, cueForPowerUp } from '../src/soundCatalog';

describe('cueForEvent', () => {
  it('maps the sounding events', () => {
    expect(cueForEvent('DoorOpening')).toBe('creak');
    expect(cueForEvent('PickedBest')).toBe('relief');
    expect(cueForEvent('PickedWorse')).toBe('displeasure');
    expect(cueForEvent('PickedOccupied')).toBe('pickOccupied');
    expect(cueForEvent('TimedOut')).toBe('peedSting');
    expect(cueForEvent('Bought')).toBe('shopBought');
    expect(cueForEvent('BuyDenied')).toBe('shopDenied');
  });
  it('is silent for the rest', () => {
    expect(cueForEvent('GiftWon')).toBe('giftWon');
    for (const t of ['LevelStarted', 'Telegraphed', 'Applied', 'Paused', 'RunEnded', 'NewRecord', 'x']) {
      expect(cueForEvent(t)).toBeNull();
    }
  });
});

describe('cueForPowerUp', () => {
  it('maps every power-up, freezes share one cue', () => {
    expect(cueForPowerUp('hint')).toBe('puHint');
    expect(cueForPowerUp('skip')).toBe('puSkip');
    expect(cueForPowerUp('pants')).toBe('puPants');
    for (const f of ['freeze1', 'freeze2', 'freeze3'] as const) expect(cueForPowerUp(f)).toBe('puFreeze');
    expect(cueForPowerUp('plugs')).toBe('puPlugs');
    expect(cueForPowerUp('mop')).toBe('puMop');
    expect(cueForPowerUp('cleaner')).toBe('puCleaner');
  });
});
