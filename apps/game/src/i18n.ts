import { STRINGS, type Lang, type StringKey } from './strings';

export type { Lang } from './strings';

let current: Lang = 'pl';

/** `pl*` (pl, pl_PL, pl-PL) -> Polish; everything else, incl. every en_* -> English. */
export function detectLanguage(locale: string): Lang {
  return /^pl([_-]|$)/i.test(locale.trim()) ? 'pl' : 'en';
}

export function setLanguage(lang: Lang): void {
  current = lang;
}

export function getLanguage(): Lang {
  return current;
}

export function initLanguage(locale: string): void {
  setLanguage(detectLanguage(locale));
}

/** Pure lookup: `primary`, then `fallback`, then the key itself; `{name}` placeholders filled from params. */
export function translate(
  primary: Record<string, string>,
  fallback: Record<string, string>,
  key: string,
  params?: Record<string, string | number>,
): string {
  const raw = primary[key] ?? fallback[key] ?? key;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m));
}

export function t(key: StringKey, params?: Record<string, string | number>): string {
  return translate(STRINGS[current], STRINGS.en, key, params);
}
