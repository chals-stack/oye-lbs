import {cookies, headers} from 'next/headers';
import {type Locale} from './catalog';
import {localeFromAcceptLanguage} from './locale';

export async function getRequestLocale(): Promise<Locale> {
  const headerStore = await headers();
  const forced = headerStore.get('x-oye-locale');
  if (forced === 'fr' || forced === 'en') return forced;
  const saved = (await cookies()).get('oye-locale')?.value;
  if (saved === 'fr' || saved === 'en') return saved;
  return localeFromAcceptLanguage(headerStore.get('accept-language'));
}
