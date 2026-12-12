import { shopPrice, type GameState } from '@pisuar/core';
import { t } from '../i18n';
import { GAME_WIDTH } from '../constants';
import type { Rect } from './layout';

export interface SummaryLook {
  title: string;
  wet: boolean;
  /** Rig shown on the left: the peed hero has a stained body and a grimacing head. */
  skin: 'hero' | 'heroPeed';
  /** Yellow pee puddle under the hero's feet. */
  puddle: boolean;
}

/** Pure summary-overlay presentation (no Phaser): timeout wets the hero, a voluntary end does not. */
export function summaryInfo(s: Readonly<GameState>): SummaryLook {
  return s.endedByPlayer
    ? { title: t('summary.ended'), wet: false, skin: 'hero', puddle: false }
    : { title: t('summary.peed'), wet: true, skin: 'heroPeed', puddle: true };
}

/**
 * The peed summary's pants button: owned pants are used ("Kontynuuj (×n)");
 * with none it buys one at the in-run price first ("Kup spodnie (750)"), disabled
 * when coins are short. Never shown after a voluntary end of the run.
 */
export function pantsButtonInfo(s: Readonly<GameState>): {
  label: string;
  price: number;
  buyFirst: boolean;
  enabled: boolean;
} {
  const price = shopPrice('pants', true);
  const owned = s.inventory.pants;
  const buyFirst = owned === 0;
  return {
    label: buyFirst ? t('shop.buyPants', { price }) : t('summary.continueOwned', { n: owned }),
    price,
    buyFirst,
    enabled: s.phase === 'SUMMARY' && !s.endedByPlayer && (!buyFirst || s.balance >= price),
  };
}

/** Big hero on the left half, stats to his right, buttons along the bottom. */
export const SUMMARY_HERO_RECT: Rect = { x: 330, y: 230, w: 460, h: 600 };
export const SUMMARY_STATS_X = 900;

const PUDDLE_W = SUMMARY_HERO_RECT.w * 0.9;
const PUDDLE_H = (PUDDLE_W * 60) / 200; // floor_pee.svg is 200x60
/** The floor_pee puddle, centred on the hero's feet (bottom edge of the hero rect). */
export const SUMMARY_PUDDLE_RECT: Rect = {
  x: SUMMARY_HERO_RECT.x + SUMMARY_HERO_RECT.w / 2 - PUDDLE_W / 2,
  y: SUMMARY_HERO_RECT.y + SUMMARY_HERO_RECT.h - PUDDLE_H / 2,
  w: PUDDLE_W,
  h: PUDDLE_H,
};
const BTN_W = 520;
const BTN_H = 140;
const BTN_Y = 880;

/** Menu (green) always; Kontynuuj (yellow) next to it only after a timeout, not after a voluntary end. */
export function summaryButtons(endedByPlayer: boolean): { menu: Rect; cont: Rect | null } {
  if (endedByPlayer) return { menu: { x: GAME_WIDTH / 2 - BTN_W / 2, y: BTN_Y, w: BTN_W, h: BTN_H }, cont: null };
  return {
    cont: { x: GAME_WIDTH / 2 - BTN_W - 30, y: BTN_Y, w: BTN_W, h: BTN_H },
    menu: { x: GAME_WIDTH / 2 + 30, y: BTN_Y, w: BTN_W, h: BTN_H },
  };
}
