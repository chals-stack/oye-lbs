'use client';

import LaunchLinks from './LaunchLinks';

export default function ErrorPage({reset}: {reset: () => void}) {
  return <main className="oye-launch">
    <div className="panel oye-launch-panel">
      <h1>Le chargement a été interrompu</h1>
      <p>Réessaie ou ouvre directement une activité.</p>
      <button className="primary-button" onClick={reset}>Réessayer</button>
      <LaunchLinks/>
    </div>
  </main>;
}
