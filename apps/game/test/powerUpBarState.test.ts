import { describe, expect, it } from 'vitest';
import { emptyInventory, POWER_UP_IDS } from '@pisuar/core';
import { barIconState } from '../src/scene/powerUpBarState';

describe('barIconState', () => {
  it('none when the player owns zero', () => {
    for (const id of POWER_UP_IDS) expect(barIconState(emptyInventory(), [], id)).toBe('none');
  });

  it('ready when owned and not used on this board', () => {
    const inv = { ...emptyInventory(), hint: 2, freeze3: 1 };
    expect(barIconState(inv, [], 'hint')).toBe('ready');
    expect(barIconState(inv, ['skip', 'freeze1'], 'freeze3')).toBe('ready');
  });

  it('used once used on this board, even with more owned or none left (core answers "used" first)', () => {
    const inv = { ...emptyInventory(), hint: 2 };
    expect(barIconState(inv, ['hint'], 'hint')).toBe('used');
    expect(barIconState(emptyInventory(), ['hint'], 'hint')).toBe('used');
  });

  it('each freeze level is its own icon', () => {
    const inv = { ...emptyInventory(), freeze1: 1, freeze2: 1 };
    expect(barIconState(inv, ['freeze1'], 'freeze1')).toBe('used');
    expect(barIconState(inv, ['freeze1'], 'freeze2')).toBe('ready');
    expect(barIconState(inv, ['freeze1'], 'freeze3')).toBe('none');
  });

  it('pants are drawn as none in the bar: only the peed summary uses them, never a bar tap', () => {
    const inv = { ...emptyInventory(), pants: 2 };
    expect(barIconState(inv, [], 'pants')).toBe('none');
    expect(barIconState(inv, ['pants'], 'pants')).toBe('none');
  });
});
