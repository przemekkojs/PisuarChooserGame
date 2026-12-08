import { describe, expect, it } from 'vitest';
import { bestIndices } from '@pisuar/core';
import { SLIDES, judgePick, puzzleOutcome } from '../src/scene/tutorialSlides';
import { EN, PL } from '../src/strings';

describe('puzzleOutcome', () => {
  for (const p of SLIDES.filter((s) => s.kind === 'puzzle')) {
    it(`${p.id}: every slot gives a sensible outcome`, () => {
      const best = bestIndices(p.board);
      p.board.forEach((s, i) => {
        const o = puzzleOutcome(judgePick(p.board, i));
        expect(puzzleOutcome(judgePick(p.board, i))).toEqual(o);
        expect(PL[o.textKey].length).toBeGreaterThan(0);
        expect(EN[o.textKey].length).toBeGreaterThan(0);
        if (s.occupant) expect(o).toMatchObject({ kind: 'occupied', banner: false, revealBest: [] });
        else if (best.includes(i)) expect(o).toMatchObject({ kind: 'hero', reaction: 'happy', banner: true, revealBest: [] });
        else expect(o).toMatchObject({ kind: 'hero', banner: false, revealBest: best });
      });
    });
  }
});
