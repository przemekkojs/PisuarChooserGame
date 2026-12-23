import { describe, expect, it } from 'vitest';
import { pickReason } from '../src/reason';
import { parseBoard } from './helpers';

describe('pickReason', () => {
  it('blames a smelly neighbour', () => {
    expect(pickReason(parseBoard('Z _'), 1)).toBe('smelly');
  });

  it('blames the own pee floor over a plain neighbour', () => {
    expect(pickReason(parseBoard('S X'), 0)).toBe('floorPee');
  });

  it('blames a buddy neighbour', () => {
    expect(pickReason(parseBoard('C _ _'), 1)).toBe('buddyA');
  });

  it('blames the own wet floor when nobody is around', () => {
    expect(pickReason(parseBoard('M _'), 0)).toBe('floorWet');
  });

  it('returns null when nothing contributes', () => {
    expect(pickReason(parseBoard('_ _'), 0)).toBeNull();
  });

  it('breaks ties deterministically', () => {
    const board = parseBoard('X _ X');
    const first = pickReason(board, 1);
    expect(first).toBe('plain');
    for (let i = 0; i < 10; i++) expect(pickReason(board, 1)).toBe(first);
  });

  it('returns null for an occupied or out-of-range index', () => {
    const board = parseBoard('X _');
    expect(pickReason(board, 0)).toBeNull();
    expect(pickReason(board, -1)).toBeNull();
    expect(pickReason(board, 99)).toBeNull();
  });

  it('counts the floor scent under a neighbour as floor, not as the person', () => {
    expect(pickReason(parseBoard('X:S _'), 1)).toBe('floorPee');
  });

  it('breaks a tie between buckets by list order (floorPee before plain)', () => {
    // own pee floor 3 vs plain at distance 1 weight 1 + ... use equal: pee 3 vs smelly 3
    // smelly (3) vs floorPee (3): floorPee comes first in the list.
    expect(pickReason(parseBoard('S Z'), 0)).toBe('floorPee');
  });
});
