'use client';

import Image from 'next/image';
import {useI18n} from './i18n/provider';
import LaunchLinks from './LaunchLinks';

export default function ErrorPage({reset}: {reset: () => void}) {
  const {t} = useI18n();
  return <main className="oye-launch">
    <div className="panel oye-launch-panel">
      <Image className="oye-splash-logo" src="/brand/oye-logo.png" alt="" width={96} height={96}/>
      <h1>{t.error.title}</h1>
      <p>{t.error.body}</p>
      <button className="primary-button" onClick={reset}>{t.error.retry}</button>
      <LaunchLinks/>
    </div>
  </main>;
}
