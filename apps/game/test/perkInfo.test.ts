import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../src/i18n';
import { createGame, emptyInventory, shopPrice, type GameState } from '@pisuar/core';
import { continueInfo, skipInfo } from '../src/scene/perkInfo';

function base(): GameState {
  const g = createGame({ seed: 3, balance: 0, records: { easy: 0, medium: 0, hard: 0 }, inventory: emptyInventory() });
  g.dispatch({ type: 'startGame', difficulty: 'easy' });
  return { ...g.state };
}

const withInv = (s: GameState, inv: Partial<GameState['inventory']>): GameState => ({
  ...s,
  inventory: { ...s.inventory, ...inv },
});

describe('skipInfo', () => {
  it('label carries the owned count; enabled only when owned, unused on this board and PLAYING', () => {
    const s = withInv({ ...base(), phase: 'PLAYING' }, { skip: 2 });
    expect(skipInfo(s)).toEqual({ label: 'Pomiń poziom (×2)', enabled: true });
    expect(skipInfo(withInv(s, { skip: 0 })).enabled).toBe(false);
    expect(skipInfo({ ...s, usedThisBoard: ['skip'] }).enabled).toBe(false);
    expect(skipInfo({ ...s, paused: true }).enabled).toBe(false);
    expect(skipInfo({ ...s, phase: 'DOOR_CLOSED' }).enabled).toBe(false);
    expect(skipInfo({ ...s, phase: 'SUMMARY' }).enabled).toBe(false);
    expect(skipInfo({ ...s, phase: 'LEVEL_RESULT' }).enabled).toBe(false);
  });
});

describe('continueInfo', () => {
  it('without pants: label carries the in-run price; enabled only on a peed SUMMARY when affordable', () => {
    const p = shopPrice('pants', true);
    const s = { ...base(), phase: 'SUMMARY' as const, balance: p };
    expect(continueInfo(s)).toEqual({ label: `Kontynuuj (${p})`, price: p, enabled: true });
    expect(continueInfo({ ...s, balance: p - 1 }).enabled).toBe(false);
    expect(continueInfo({ ...s, phase: 'PLAYING' }).enabled).toBe(false);
    expect(continueInfo({ ...s, endedByPlayer: true }).enabled).toBe(false);
  });

  it('with pants owned: enabled without coins, label shows the count', () => {
    const p = shopPrice('pants', true);
    const s = withInv({ ...base(), phase: 'SUMMARY', balance: 0 }, { pants: 1 });
    expect(continueInfo(s)).toEqual({ label: 'Kontynuuj (×1)', price: p, enabled: true });
    expect(continueInfo({ ...s, endedByPlayer: true }).enabled).toBe(false);
  });
});

describe('perk labels in English', () => {
  afterEach(() => setLanguage('pl'));
  it('translates the skip and continue labels', () => {
    setLanguage('en');
    const s = base();
    expect(skipInfo(s).label).toBe('Skip level (×0)');
    expect(continueInfo(s).label).toBe(`Continue (${shopPrice('pants', true)})`);
    expect(continueInfo(withInv(s, { pants: 3 })).label).toBe('Continue (×3)');
  });
});
