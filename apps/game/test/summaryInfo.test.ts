import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../src/i18n';
import { createGame, emptyInventory, shopPrice, type GameState } from '@pisuar/core';
import { SUMMARY_HERO_RECT, SUMMARY_PUDDLE_RECT, pantsButtonInfo, summaryButtons, summaryInfo } from '../src/scene/summaryInfo';
import { t } from '../src/i18n';
import { GAME_HEIGHT, GAME_WIDTH } from '../src/constants';

function base(): GameState {
  const g = createGame({ seed: 3, balance: 0, records: { easy: 0, medium: 0, hard: 0 }, inventory: emptyInventory() });
  g.dispatch({ type: 'startGame', difficulty: 'easy' });
  return { ...g.state };
}

describe('summaryInfo', () => {
  it('timeout keeps the wetting title and stain animation', () => {
    expect(summaryInfo({ ...base(), phase: 'SUMMARY', endedByPlayer: false })).toEqual({
      title: 'Zsikałeś się!',
      wet: true,
      skin: 'heroPeed',
      puddle: true,
    });
  });
  it('voluntary end of turn shows a neutral title and no stain', () => {
    expect(summaryInfo({ ...base(), phase: 'SUMMARY', endedByPlayer: true })).toEqual({
      title: 'Koniec tury',
      wet: false,
      skin: 'hero',
      puddle: false,
    });
  });
});

describe('summaryInfo in English', () => {
  afterEach(() => setLanguage('pl'));
  it('translates both titles', () => {
    setLanguage('en');
    expect(summaryInfo({ ...base(), endedByPlayer: false }).title).toBe('You peed yourself!');
    expect(summaryInfo({ ...base(), endedByPlayer: true }).title).toBe('Run ended');
  });
});

describe('summaryButtons', () => {
  it('after a timeout: Kontynuuj on the left, Menu on the right, both below the hero', () => {
    const b = summaryButtons(false);
    expect(b.cont).not.toBeNull();
    expect(b.cont!.x + b.cont!.w).toBeLessThanOrEqual(b.menu.x);
    for (const r of [b.cont!, b.menu]) {
      expect(r.y).toBeGreaterThanOrEqual(SUMMARY_HERO_RECT.y + SUMMARY_HERO_RECT.h);
      expect(r.y + r.h).toBeLessThanOrEqual(GAME_HEIGHT);
    }
  });
  it('after a voluntary end: only Menu, centred', () => {
    const b = summaryButtons(true);
    expect(b.cont).toBeNull();
    expect(b.menu.x + b.menu.w / 2).toBe(GAME_WIDTH / 2);
  });
  it('the Menu label exists in both languages', () => {
    setLanguage('pl');
    expect(t('summary.menu')).toBe('Menu');
    setLanguage('en');
    expect(t('summary.menu')).toBe('Menu');
    setLanguage('pl');
  });
});

describe('SUMMARY_PUDDLE_RECT', () => {
  it('lies under the hero feet, centred, about 0.9 of his width, with the floor_pee aspect', () => {
    const r = SUMMARY_HERO_RECT;
    const p = SUMMARY_PUDDLE_RECT;
    expect(p.x + p.w / 2).toBeCloseTo(r.x + r.w / 2, 6);
    expect(p.y + p.h / 2).toBeCloseTo(r.y + r.h, 6);
    expect(p.w).toBeCloseTo(r.w * 0.9, 6);
    expect(p.h).toBeCloseTo((p.w * 60) / 200, 6);
  });
});

describe('pantsButtonInfo', () => {
  const withInv = (s: GameState, inv: Partial<GameState['inventory']>): GameState => ({
    ...s,
    inventory: { ...s.inventory, ...inv },
  });

  it('without pants: "Kup spodnie (750)", buys first, enabled only on a peed SUMMARY when affordable', () => {
    const p = shopPrice('pants', true);
    expect(p).toBe(750);
    const s = { ...base(), phase: 'SUMMARY' as const, balance: p };
    expect(pantsButtonInfo(s)).toEqual({ label: 'Kup spodnie (750)', price: p, buyFirst: true, enabled: true });
    expect(pantsButtonInfo({ ...s, balance: p - 1 }).enabled).toBe(false);
    expect(pantsButtonInfo({ ...s, phase: 'PLAYING' }).enabled).toBe(false);
    expect(pantsButtonInfo({ ...s, endedByPlayer: true }).enabled).toBe(false);
  });

  it('with pants owned: uses one, enabled without coins, label shows the count', () => {
    const s = withInv({ ...base(), phase: 'SUMMARY', balance: 0 }, { pants: 2 });
    expect(pantsButtonInfo(s)).toEqual({ label: 'Kontynuuj (×2)', price: 750, buyFirst: false, enabled: true });
    expect(pantsButtonInfo({ ...s, endedByPlayer: true }).enabled).toBe(false);
  });

  it('English labels', () => {
    setLanguage('en');
    try {
      const s = { ...base(), phase: 'SUMMARY' as const };
      expect(pantsButtonInfo(s).label).toBe('Buy pants (750)');
      expect(pantsButtonInfo(withInv(s, { pants: 3 })).label).toBe('Continue (×3)');
    } finally {
      setLanguage('pl');
    }
  });
});
