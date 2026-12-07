import { afterEach, describe, expect, it } from 'vitest';
import { detectLanguage, getLanguage, initLanguage, setLanguage, t, translate } from '../src/i18n';
import { STRINGS } from '../src/strings';

afterEach(() => setLanguage('pl'));

describe('detectLanguage', () => {
  const cases: [string, 'pl' | 'en'][] = [
    ['pl_PL', 'pl'],
    ['pl-PL', 'pl'],
    ['PL-pl', 'pl'],
    ['pl', 'pl'],
    ['en_CD', 'en'],
    ['en-GB', 'en'],
    ['en_AU', 'en'],
    ['EN', 'en'],
    ['de-DE', 'en'],
    ['plx', 'en'],
    ['', 'en'],
  ];
  it.each(cases)('%s -> %s', (locale, lang) => expect(detectLanguage(locale)).toBe(lang));
});

describe('language state', () => {
  it('defaults to Polish', () => expect(getLanguage()).toBe('pl'));
  it('initLanguage sets the detected language', () => {
    initLanguage('en_US');
    expect(getLanguage()).toBe('en');
    initLanguage('pl_PL');
    expect(getLanguage()).toBe('pl');
  });
});

describe('translate', () => {
  const pl = { hello: 'Cześć {name}', only_pl: 'tylko pl' };
  const en = { hello: 'Hello {name}', only_en: 'only en' };

  it('interpolates params', () => expect(translate(pl, en, 'hello', { name: 'Ala' })).toBe('Cześć Ala'));
  it('falls back to English, then to the key', () => {
    expect(translate(pl, en, 'only_en')).toBe('only en');
    expect(translate(pl, en, 'nope')).toBe('nope');
  });
  it('keeps unknown placeholders intact', () => expect(translate(pl, en, 'hello')).toBe('Cześć {name}'));
});

describe('dictionaries', () => {
  it('have identical keys in pl and en', () => {
    expect(Object.keys(STRINGS.pl).sort()).toEqual(Object.keys(STRINGS.en).sort());
  });
  it('t uses the current language', () => {
    setLanguage('en');
    expect(t('test.hello', { name: 'Bob' })).toBe('Hello Bob');
    setLanguage('pl');
    expect(t('test.hello', { name: 'Bob' })).toBe('Cześć Bob');
  });
});
