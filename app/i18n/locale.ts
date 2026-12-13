import type {Locale} from './catalog';

export const SITE_URL = 'https://oye-lbs.vercel.app';

export function localeFromAcceptLanguage(header: string | null): Locale {
  if (!header) return 'fr';
  const ranked = header.split(',').map(part => {
    const [tag, ...params] = part.trim().split(';');
    const qParam = params.find(item => item.trim().startsWith('q='));
    const q = qParam ? Number(qParam.split('=')[1]) : 1;
    return {tag: tag.toLowerCase(), q: Number.isFinite(q) ? q : 0};
  }).filter(item => item.tag !== '*').sort((a, b) => b.q - a.q);
  for (const item of ranked) {
    if (item.tag.startsWith('fr')) return 'fr';
    if (item.tag.startsWith('en')) return 'en';
  }
  return 'fr';
}

export function formatNumber(locale: Locale, value: number) {
  return new Intl.NumberFormat(locale === 'fr' ? 'fr-FR' : 'en-US').format(value);
}

export function withLang(path: string, locale: Locale) {
  if (locale === 'fr') return path || '/';
  const [pathname, hash = ''] = path.split('#');
  const url = new URL(pathname || '/', SITE_URL);
  url.searchParams.set('lang', 'en');
  return `${url.pathname}${url.search}${hash ? `#${hash}` : ''}`;
}
