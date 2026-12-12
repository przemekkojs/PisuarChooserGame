import type { PowerUpId } from '@pisuar/core';

/** Every sound of the game in one table: the manifest, the placeholder files and the docs follow it. */
export type Channel = 'music' | 'game' | 'ui';
export interface SoundDef {
  key: string;
  channel: Channel;
  seconds: number;
  event: string;
}

const variants = (base: string, n: number, seconds: number, event: string, channel: Channel = 'game'): SoundDef[] =>
  Array.from({ length: n }, (_, i) => ({ key: `${base}_${i + 1}`, channel, seconds, event }));

export const SOUNDS: readonly SoundDef[] = [
  { key: 'music_menu', channel: 'music', seconds: 30, event: 'Muzyka menu i samouczka (pętla)' },
  { key: 'music_game', channel: 'music', seconds: 30, event: 'Muzyka rozgrywki (pętla)' },
  { key: 'music_peed', channel: 'music', seconds: 30, event: 'Muzyka po zsikaniu (pętla)' },
  ...variants('relief', 3, 1, 'Dobry wybór (losowy z 3)'),
  ...variants('displeasure', 3, 1, 'Zły wybór (losowy z 3)'),
  ...variants('creak', 3, 1, 'Otwarcie drzwi (losowy z 3)'),
  { key: 'peed_sting', channel: 'game', seconds: 2, event: 'Zsikanie się (klip niezadowolenia)' },
  { key: 'heart_slow', channel: 'game', seconds: 3, event: 'Czas < 5 s (pętla serca)' },
  { key: 'heart_fast', channel: 'game', seconds: 5, event: 'Czas < 3 s (szybka pętla serca)' },
  { key: 'pop', channel: 'ui', seconds: 0.5, event: 'Zmiana ekranu / kontrolka bez koloru' },
  { key: 'btn_green', channel: 'ui', seconds: 0.3, event: 'Zielony przycisk' },
  { key: 'btn_yellow', channel: 'ui', seconds: 0.3, event: 'Żółty przycisk' },
  { key: 'btn_red', channel: 'ui', seconds: 0.3, event: 'Czerwony przycisk' },
  { key: 'pick_occupied', channel: 'game', seconds: 0.3, event: 'Tap w zajęty pisuar' },
  { key: 'shop_denied', channel: 'ui', seconds: 0.5, event: 'Sklep: za mało monet' },
  { key: 'shop_bought', channel: 'ui', seconds: 0.5, event: 'Sklep: zakup' },
  { key: 'pu_none', channel: 'ui', seconds: 0.5, event: 'Brak power-upa w ekwipunku' },
  { key: 'pu_used', channel: 'ui', seconds: 0.5, event: 'Power-up już użyty na tej planszy' },
  { key: 'pu_hint', channel: 'game', seconds: 0.5, event: 'Użycie podpowiedzi' },
  { key: 'pu_skip', channel: 'game', seconds: 0.5, event: 'Użycie pominięcia' },
  { key: 'pu_pants', channel: 'game', seconds: 0.5, event: 'Użycie nowych spodni' },
  { key: 'pu_freeze', channel: 'game', seconds: 0.5, event: 'Użycie zamrożenia (I/II/III)' },
  { key: 'pu_freeze_end', channel: 'game', seconds: 0.5, event: 'Koniec zamrożenia' },
  { key: 'pu_plugs', channel: 'game', seconds: 0.5, event: 'Użycie zatyczek' },
  { key: 'pu_mop', channel: 'game', seconds: 0.5, event: 'Użycie mopa' },
  { key: 'pu_cleaner', channel: 'game', seconds: 0.5, event: 'Użycie sprzątacza' },
  { key: 'gift_won', channel: 'game', seconds: 0.5, event: 'Wygrany prezent (pudełko leci do licznika)' },
  { key: 'gift_open', channel: 'ui', seconds: 0.5, event: 'Otwarcie prezentu (ekran rozpakowania)' },
  { key: 'gift_coins', channel: 'ui', seconds: 0.5, event: 'Prezent: monety' },
  { key: 'gift_powerup', channel: 'ui', seconds: 0.7, event: 'Prezent: power-up' },
  { key: 'tick', channel: 'game', seconds: 0.1, event: 'Tykanie (nieużywane)' },
];

export type Theme = 'menu' | 'game' | 'peed';
export const THEME_KEY: Record<Theme, string> = { menu: 'music_menu', game: 'music_game', peed: 'music_peed' };

export type Cue =
  | 'relief' | 'displeasure' | 'creak' | 'peedSting' | 'pop'
  | 'btnGreen' | 'btnYellow' | 'btnRed' | 'pickOccupied'
  | 'shopDenied' | 'shopBought' | 'puNone' | 'puUsed' | 'puHint' | 'puSkip' | 'puPants'
  | 'puFreeze' | 'puFreezeEnd' | 'puPlugs' | 'puMop' | 'puCleaner'
  | 'giftWon' | 'giftOpen' | 'giftCoins' | 'giftPowerUp';
export const CUE_KEYS: Record<Cue, readonly string[]> = {
  relief: ['relief_1', 'relief_2', 'relief_3'],
  displeasure: ['displeasure_1', 'displeasure_2', 'displeasure_3'],
  creak: ['creak_1', 'creak_2', 'creak_3'],
  peedSting: ['peed_sting'],
  pop: ['pop'],
  btnGreen: ['btn_green'],
  btnYellow: ['btn_yellow'],
  btnRed: ['btn_red'],
  pickOccupied: ['pick_occupied'],
  shopDenied: ['shop_denied'],
  shopBought: ['shop_bought'],
  puNone: ['pu_none'],
  puUsed: ['pu_used'],
  puHint: ['pu_hint'],
  puSkip: ['pu_skip'],
  puPants: ['pu_pants'],
  puFreeze: ['pu_freeze'],
  puFreezeEnd: ['pu_freeze_end'],
  puPlugs: ['pu_plugs'],
  puMop: ['pu_mop'],
  puCleaner: ['pu_cleaner'],
  giftWon: ['gift_won'],
  giftOpen: ['gift_open'],
  giftCoins: ['gift_coins'],
  giftPowerUp: ['gift_powerup'],
};

export type LoopCue = 'heartSlow' | 'heartFast';
export const LOOP_KEYS: Record<LoopCue, string> = { heartSlow: 'heart_slow', heartFast: 'heart_fast' };

/** One-shot sound of a core event (null: the event makes no sound of its own). */
export function cueForEvent(type: string): Cue | null {
  switch (type) {
    case 'DoorOpening': return 'creak';
    case 'PickedBest': return 'relief';
    case 'PickedWorse': return 'displeasure';
    case 'PickedOccupied': return 'pickOccupied';
    case 'TimedOut': return 'peedSting';
    case 'Bought': return 'shopBought';
    case 'BuyDenied': return 'shopDenied';
    case 'GiftWon': return 'giftWon';
    default: return null;
  }
}

/** One-shot sound of using a power-up (played by the UI; all three freezes share one cue). */
export function cueForPowerUp(id: PowerUpId): Cue {
  switch (id) {
    case 'hint': return 'puHint';
    case 'skip': return 'puSkip';
    case 'pants': return 'puPants';
    case 'freeze1': case 'freeze2': case 'freeze3': return 'puFreeze';
    case 'plugs': return 'puPlugs';
    case 'mop': return 'puMop';
    case 'cleaner': return 'puCleaner';
  }
}
