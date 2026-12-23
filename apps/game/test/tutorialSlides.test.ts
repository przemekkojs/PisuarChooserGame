import { describe, expect, it } from 'vitest';
import { bestIndices, pickReason, type PickReason } from '@pisuar/core';
import { SLIDES, judgePick, reasonKey } from '../src/scene/tutorialSlides';
import { EN, PL } from '../src/strings';

const REASONS: PickReason[] = ['floorPee', 'floorWet', 'smelly', 'buddyA', 'buddyB', 'shy', 'splasher', 'plain'];
const puzzles = SLIDES.filter((s) => s.kind === 'puzzle');
const kinds = (id: string) => SLIDES.find((s) => s.id === id)!.board.flatMap((s) => (s.occupant ? [s.occupant.kind] : []));

describe('SLIDES', () => {
  it('has 15 unique slides, rule first, four puzzles last', () => {
    expect(SLIDES).toHaveLength(15);
    expect(new Set(SLIDES.map((s) => s.id)).size).toBe(15);
    expect(SLIDES[0]!.id).toBe('rule');
    expect(SLIDES.slice(-4).every((s) => s.kind === 'puzzle')).toBe(true);
    expect(puzzles).toHaveLength(4);
  });

  it('every title and text exists, non-empty, in both languages', () => {
    for (const s of SLIDES) {
      for (const k of [s.titleKey, s.textKey]) {
        expect(PL[k].length).toBeGreaterThan(0);
        expect(EN[k].length).toBeGreaterThan(0);
      }
    }
  });

  it('highlight and hero point at free slots; rule highlights exactly the best', () => {
    for (const s of SLIDES) {
      if (s.kind !== 'info') continue;
      for (const i of [...(s.highlight ?? []), ...(s.hero === undefined ? [] : [s.hero])]) {
        expect(s.board[i]).toBeDefined();
        expect(s.board[i]!.occupant).toBeNull();
      }
    }
    const rule = SLIDES[0]!;
    expect(rule.kind === 'info' && rule.highlight).toEqual(bestIndices(rule.board));
  });

  it('state and character slides show what they teach', () => {
    expect(kinds('oos')).toContain('outOfOrder');
    expect(kinds('gap')).toContain('gap');
    expect(SLIDES.find((s) => s.id === 'wet')!.board.some((s) => s.floor === 'wet')).toBe(true);
    expect(SLIDES.find((s) => s.id === 'pee')!.board.some((s) => s.floor === 'pee')).toBe(true);
    expect(kinds('plain')).toContain('plain');
    expect(kinds('smelly')).toContain('smelly');
    expect(kinds('buddies')).toEqual(expect.arrayContaining(['buddyB', 'buddyA']));
    expect(kinds('shySplasher')).toEqual(expect.arrayContaining(['shy', 'splasher']));
  });
});

describe('puzzles', () => {
  it('are 5-6 slots with a lesson in a wrong pick', () => {
    for (const p of puzzles) {
      const free = p.board.map((s, i) => (s.occupant ? -1 : i)).filter((i) => i >= 0);
      const best = bestIndices(p.board);
      expect(p.board.length).toBeGreaterThanOrEqual(5);
      expect(p.board.length).toBeLessThanOrEqual(6);
      expect(free.length).toBeGreaterThanOrEqual(2);
      expect(best.length).toBeGreaterThan(0);
      expect(free.some((i) => !best.includes(i) && pickReason(p.board, i) !== null)).toBe(true);
    }
  });

  it('teach at least 3 different reasons', () => {
    const seen = new Set<PickReason>();
    for (const p of puzzles) {
      const best = bestIndices(p.board);
      p.board.forEach((s, i) => {
        const r = s.occupant || best.includes(i) ? null : pickReason(p.board, i);
        if (r) seen.add(r);
      });
    }
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });

  it('judgePick: best ok, other free wrong with core reason, occupied flagged', () => {
    for (const p of puzzles) {
      const best = bestIndices(p.board);
      p.board.forEach((s, i) => {
        const j = judgePick(p.board, i);
        if (s.occupant) expect(j).toEqual({ ok: 'occupied', occupant: s.occupant.kind });
        else if (best.includes(i)) expect(j).toEqual({ ok: true, best });
        else expect(j).toMatchObject({ ok: false, best, reason: pickReason(p.board, i) });
      });
    }
  });
});

describe('reasonKey', () => {
  it('maps every reason and null to existing translations', () => {
    for (const r of [...REASONS, null]) {
      const k = reasonKey(r);
      expect(PL[k].length).toBeGreaterThan(0);
      expect(EN[k].length).toBeGreaterThan(0);
    }
  });
});
