import type {MetadataRoute} from 'next';
import {SITE_URL, withLang} from './i18n/locale';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/jeux', '/esport'].map(path => ({
    url: `${SITE_URL}${path === '/' ? '' : path}`,
    lastModified: new Date('2026-12-13'),
    alternates: {
      languages: {
        fr: `${SITE_URL}${path === '/' ? '' : path}`,
        en: `${SITE_URL}${withLang(path, 'en')}`,
      },
    },
  }));
}
