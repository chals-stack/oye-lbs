import type {Metadata} from 'next';
import {messages, type Locale} from './catalog';
import {SITE_URL, withLang} from './locale';
import {getRequestLocale} from './server';

type PageId = 'home' | 'games' | 'arena';
const paths: Record<PageId, string> = {home: '/', games: '/jeux', arena: '/esport'};

export async function buildMetadata(page: PageId): Promise<Metadata> {
  const locale = await getRequestLocale();
  return metadataFor(locale, page);
}

export function metadataFor(locale: Locale, page: PageId): Metadata {
  const copy = messages[locale].meta[page];
  const path = paths[page];
  const canonical = withLang(path, locale);
  return {
    metadataBase: new URL(SITE_URL),
    title: copy.title,
    description: copy.description,
    applicationName: 'Oye',
    alternates: {
      canonical,
      languages: {
        fr: path,
        en: withLang(path, 'en'),
        'x-default': path,
      },
    },
    openGraph: {
      type: 'website',
      siteName: 'Oye',
      title: copy.title,
      description: copy.description,
      url: canonical,
      locale: locale === 'fr' ? 'fr_FR' : 'en_US',
      alternateLocale: locale === 'fr' ? ['en_US'] : ['fr_FR'],
      images: [{url: `/og/${locale}`, width: 1200, height: 630, alt: messages[locale].meta.ogAlt}],
    },
    twitter: {
      card: 'summary_large_image',
      title: copy.title,
      description: copy.description,
      images: [`/og/${locale}`],
    },
    robots: {index: true, follow: true},
  };
}
