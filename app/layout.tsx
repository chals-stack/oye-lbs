import type {Viewport} from 'next';
import {buildMetadata} from './i18n/metadata';
import {I18nProvider} from './i18n/provider';
import {getRequestLocale} from './i18n/server';
import './globals.css';

export const generateMetadata = () => buildMetadata('home');

export const viewport: Viewport = {
  themeColor: '#142b32',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function Layout({children}: {children: React.ReactNode}) {
  const locale = await getRequestLocale();
  return <html lang={locale}>
    <body>
      <I18nProvider locale={locale}>{children}</I18nProvider>
    </body>
  </html>;
}
