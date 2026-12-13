'use client';

import Image from 'next/image';
import Link from 'next/link';
import LaunchLinks from './LaunchLinks';
import {LanguageSwitcher, useI18n} from './i18n/provider';

export default function NotFound() {
  const {locale, t} = useI18n();
  return <main className="oye-launch">
    <div className="panel oye-launch-panel">
      <Image className="oye-splash-logo" src="/brand/oye-logo.png" alt="" width={120} height={120}/>
      <h1>{t.notFound.title}</h1>
      <p>{t.notFound.body}</p>
      <nav className="oye-launch-links">
        <Link href={locale === 'en' ? '/?lang=en' : '/'}>{t.notFound.home}</Link>
      </nav>
      <LaunchLinks/>
      <LanguageSwitcher/>
    </div>
  </main>;
}
