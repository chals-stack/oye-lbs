import type {MetadataRoute} from 'next';
import {getRequestLocale} from './i18n/server';
import {messages} from './i18n/catalog';

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const locale = await getRequestLocale();
  const copy = messages[locale];
  return {
    name: copy.meta.home.title,
    short_name: 'Oye',
    description: copy.meta.home.description,
    start_url: locale === 'en' ? '/?lang=en' : '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f6efe4',
    theme_color: '#142b32',
    lang: locale,
    icons: [
      {src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any'},
      {src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any'},
      {src: '/brand/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'},
    ],
  };
}
