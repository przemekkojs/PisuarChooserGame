import { BUTTON_CANCEL, BUTTON_CONFIRM, BUTTON_MEDIUM } from './scene/buttonStyle';
import type { Cue } from './soundCatalog';

/** Button sound by the button's fill colour; any other control gets the plain pop. */
export function buttonCue(fill: number): Cue {
  if (fill === BUTTON_CONFIRM) return 'btnGreen';
  if (fill === BUTTON_MEDIUM) return 'btnYellow';
  if (fill === BUTTON_CANCEL) return 'btnRed';
  return 'pop';
}
