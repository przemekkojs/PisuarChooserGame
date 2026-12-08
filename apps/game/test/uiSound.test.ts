import { describe, expect, it } from 'vitest';
import { BUTTON_CANCEL, BUTTON_CONFIRM, BUTTON_MEDIUM } from '../src/scene/buttonStyle';
import { PALETTE } from '../src/scene/placeholders';
import { MENU_BUTTONS } from '../src/scene/menuButtons';
import { buttonCue } from '../src/uiSound';

describe('buttonCue', () => {
  it('maps colours to cues', () => {
    expect(buttonCue(BUTTON_CONFIRM)).toBe('btnGreen');
    expect(buttonCue(BUTTON_MEDIUM)).toBe('btnYellow');
    expect(buttonCue(BUTTON_CANCEL)).toBe('btnRed');
    expect(buttonCue(PALETTE.button)).toBe('pop');
  });
});

describe('menu buttons', () => {
  it('easy/medium/hard sound green/yellow/red', () => {
    const cue = (d: string) => buttonCue(MENU_BUTTONS.find((b) => b.d === d)!.fill);
    expect([cue('easy'), cue('medium'), cue('hard')]).toEqual(['btnGreen', 'btnYellow', 'btnRed']);
  });
});
