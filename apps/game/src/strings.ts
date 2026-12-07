/** UI text dictionaries. Both languages must have identical keys (tested). */
export const PL = {
  'test.hello': 'Cześć {name}', // removed in Task 6
  'settings.title': 'Ustawienia',
  'settings.music': 'Głośność muzyki',
  'settings.disableAnimations': 'Wyłącz animacje',
  'common.close': 'Zamknij',
} as const;

export const EN: Record<keyof typeof PL, string> = {
  'test.hello': 'Hello {name}',
  'settings.title': 'Settings',
  'settings.music': 'Music volume',
  'settings.disableAnimations': 'Disable animations',
  'common.close': 'Close',
};

export type StringKey = keyof typeof PL;
export type Lang = 'pl' | 'en';

export const STRINGS: Record<Lang, Record<string, string>> = { pl: PL, en: EN };
