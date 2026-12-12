import { describe, expect, it } from 'vitest';
import type { Board } from '@pisuar/core';
import { hintMarks } from '../src/scene/hintView';

const free = { floor: 'clean' as const, occupant: null };
const taken = { floor: 'clean' as const, occupant: { kind: 'plain' as const } };

describe('hintMarks', () => {
  it('nothing without a hint', () => {
    expect(hintMarks(null, [free, free], null, 'PLAYING')).toEqual([]);
  });

  it('yellow arrows over the hinted urinals while playing', () => {
    expect(hintMarks([0, 2], [free, free, free], null, 'PLAYING')).toEqual([
      { index: 0, color: 'yellow' },
      { index: 2, color: 'yellow' },
    ]);
  });

  it('never over an urinal that got occupied after the hint', () => {
    const board: Board = [free, taken, free];
    expect(hintMarks([0, 1, 2], board, null, 'PLAYING').map((m) => m.index)).toEqual([0, 2]);
  });

  it('after the pick: green on best, red on the rest', () => {
    expect(hintMarks([0, 1, 3], [free, free, free, free], [1], 'LEVEL_RESULT')).toEqual([
      { index: 0, color: 'red' },
      { index: 1, color: 'green' },
      { index: 3, color: 'red' },
    ]);
  });

  it('hidden on the summary and behind the door', () => {
    expect(hintMarks([0], [free], [0], 'SUMMARY')).toEqual([]);
    expect(hintMarks([0], [free], null, 'DOOR_CLOSED')).toEqual([]);
  });

  it('ignores indices outside the board', () => {
    expect(hintMarks([5], [free], null, 'PLAYING')).toEqual([]);
  });
});
