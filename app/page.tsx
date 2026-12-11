'use client';
import dynamic from 'next/dynamic';
import LaunchLinks from './LaunchLinks';

const Experience = dynamic(() => import('./Experience'), {
  ssr: false,
  loading: () => <main className="oye-launch">
    <div className="panel oye-launch-panel">
      <h1>Préparation du campus</h1>
      <LaunchLinks/>
    </div>
  </main>,
});
export default function Page(){return <Experience/>}
