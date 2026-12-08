import { describe, expect, it } from 'vitest';
import { BUTTON_CANCEL, BUTTON_CONFIRM, BUTTON_MEDIUM } from '../src/scene/buttonStyle';
import { PALETTE } from '../src/scene/placeholders';
import { buttonCue } from '../src/uiSound';

describe('buttonCue', () => {
  it('maps colours to cues', () => {
    expect(buttonCue(BUTTON_CONFIRM)).toBe('btnGreen');
    expect(buttonCue(BUTTON_MEDIUM)).toBe('btnYellow');
    expect(buttonCue(BUTTON_CANCEL)).toBe('btnRed');
    expect(buttonCue(PALETTE.button)).toBe('pop');
  });
});
