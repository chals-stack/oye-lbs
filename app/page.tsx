'use client';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import LaunchLinks from './LaunchLinks';
import {useI18n} from './i18n/provider';

function Splash() {
  const {t} = useI18n();
  return <main className="oye-launch">
    <div className="panel oye-launch-panel">
      <Image className="oye-splash-logo" src="/brand/oye-logo.png" alt="" width={160} height={160} priority/>
      <h1>{t.launch.preparing}</h1>
      <LaunchLinks/>
    </div>
  </main>;
}

const Experience = dynamic(() => import('./Experience'), {ssr: false, loading: () => <Splash/>});
export default function Page(){return <Experience/>}
