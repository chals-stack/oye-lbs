import {expect, test} from '@playwright/test';
import {messages, type Locale} from '../app/i18n/catalog';
import {localeFromAcceptLanguage} from '../app/i18n/locale';

function paths(value: unknown, prefix = ''): string[] {
  if (typeof value === 'function') return [prefix];
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) => paths(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

test('French and English catalogs expose the same keys', () => {
  const french = paths(messages.fr).sort();
  const english = paths(messages.en).sort();
  expect(english).toEqual(french);
  expect(new Set(french).size).toBe(french.length);
  const locales: Locale[] = ['fr', 'en'];
  expect(locales.every(locale => messages[locale].meta.home.title.length > 0)).toBe(true);
});

test('browser language picks French or English and otherwise stays French', () => {
  expect(localeFromAcceptLanguage('en-US,en;q=0.9')).toBe('en');
  expect(localeFromAcceptLanguage('fr-FR,fr;q=0.9,en;q=0.8')).toBe('fr');
  expect(localeFromAcceptLanguage('en;q=0.4,fr;q=0.9')).toBe('fr');
  expect(localeFromAcceptLanguage('de-DE,de;q=0.9')).toBe('fr');
  expect(localeFromAcceptLanguage(null)).toBe('fr');
});
