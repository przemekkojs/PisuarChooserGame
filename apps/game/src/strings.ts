/** UI text dictionaries. Both languages must have identical keys (tested). */
export const PL = {
  'test.hello': 'Cześć {name}', // removed in Task 6
} as const;

export const EN: Record<keyof typeof PL, string> = {
  'test.hello': 'Hello {name}',
};

export type StringKey = keyof typeof PL;
export type Lang = 'pl' | 'en';

export const STRINGS: Record<Lang, Record<string, string>> = { pl: PL, en: EN };
