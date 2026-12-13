'use client';
import Link from 'next/link';
import {useI18n} from './i18n/provider';

export default function LaunchLinks() {
  const {t} = useI18n();
  return <nav aria-label={t.launch.direct} className="oye-launch-links">
    <Link href="/jeux">{t.launch.games}</Link>
    <Link href="/esport">{t.launch.arena}</Link>
  </nav>;
}
