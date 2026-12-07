import type { Difficulty } from '@pisuar/core';
import type { Rect } from './layout';
import { difficultyLabel } from './pauseInfo';

export const MENU_TITLE_Y = 220;
export const MENU_BUTTON_ALPHA = 0.8;

export const MENU_BUTTONS: { d: Difficulty; rect: Rect; fill: number }[] = [
  { d: 'easy', rect: { x: 100, y: 340, w: 520, h: 130 }, fill: 0x3f9b4a },
  { d: 'medium', rect: { x: 700, y: 340, w: 520, h: 130 }, fill: 0xe0a030 },
  { d: 'hard', rect: { x: 1300, y: 340, w: 520, h: 130 }, fill: 0xc23b3b },
];

export function menuButtonLabel(d: Difficulty, record: number): string {
  return `${difficultyLabel(d)} | ${record}`;
}
