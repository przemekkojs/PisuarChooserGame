import { describe, expect, it } from 'vitest';
import { cueForEvent } from '../src/soundCatalog';

describe('cueForEvent', () => {
  it('maps the sounding events', () => {
    expect(cueForEvent('DoorOpening')).toBe('creak');
    expect(cueForEvent('PickedBest')).toBe('relief');
    expect(cueForEvent('PickedWorse')).toBe('displeasure');
    expect(cueForEvent('PickedOccupied')).toBe('pickOccupied');
    expect(cueForEvent('TimedOut')).toBe('peedSting');
    expect(cueForEvent('PerkBought')).toBe('perk');
  });
  it('is silent for the rest', () => {
    for (const t of ['LevelStarted', 'Telegraphed', 'Applied', 'Paused', 'RunEnded', 'NewRecord', 'x']) {
      expect(cueForEvent(t)).toBeNull();
    }
  });
});
