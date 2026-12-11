'use client';

import Link from 'next/link';
import {useEffect, useRef, useState} from 'react';
import {
  advance, encode, FINISH, formatTime, gates, MAX_TICKS, newRun, replay, SECTORS, TICK_MS,
  type Command, type Input,
} from './sprint';

type Result = {name: string; code: string; ticks: number; hits: number; shared: boolean};
type Phase = 'ready' | 'countdown' | 'racing' | 'finished' | 'interrupted';
const SAVE_KEY = 'oye.arena.sprint-v1';
const MAX_RESULTS_PER_SOURCE = 50;
const cleanName = (name: string) => name.normalize('NFC').trim().replace(/\s+/g, ' ').slice(0, 20) || 'Pilote';
const pilotKey = (name: string) => cleanName(name).toLocaleLowerCase('fr');
const resultKey = (entry: Result) => `${entry.shared ? 'shared' : 'local'}/${pilotKey(entry.name)}`;

function readResult(value: unknown, shared: boolean): Result | null {
  if (!value || typeof value !== 'object' || !('name' in value) || !('code' in value)
    || typeof value.name !== 'string' || typeof value.code !== 'string') return null;
  const data = replay(value.code);
  if (!data) return null;
  return {name: cleanName(value.name), code: value.code, ticks: data.ticks, hits: data.hits, shared};
}

function compareResults(a: Result, b: Result) {
  return a.ticks - b.ticks || a.hits - b.hits;
}

function addResult(board: Result[], entry: Result) {
  const key = resultKey(entry);
  const current = board.find(item => resultKey(item) === key);
  if (current && compareResults(current, entry) <= 0) return board;
  const sameSource = [entry, ...board.filter(item => item.shared === entry.shared && resultKey(item) !== key)]
    .sort(compareResults).slice(0, MAX_RESULTS_PER_SOURCE);
  return [...sameSource, ...board.filter(item => item.shared !== entry.shared)].sort(compareResults);
}

function exportResults(results: Result[]) {
  const csvCell = (value: string) => {
    // Treat a pseudo beginning with a formula character as text in spreadsheets.
    const safe = /^[=+@-]/.test(value) ? "'" + value : value;
    return '"' + safe.replace(/"/g, '""') + '"';
  };
  const rows = results.map((entry, index) =>
    [index + 1, csvCell(entry.name), formatTime(entry.ticks), entry.hits, entry.shared ? 'Défi reçu' : 'Local'].join(';'));
  const file = new Blob(['\uFEFFRang;Pseudo;Chrono;Collisions;Source\r\n' + rows.join('\r\n')], {type: 'text/csv;charset=utf-8'});
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'oye-arena-classement.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Arena() {
  const engine = useRef(newRun());
  const inputs = useRef<Input[]>([]);
  const queue = useRef<Command[]>([]);
  const clock = useRef(0);
  const phaseRef = useRef<Phase>('ready');
  const pilotInput = useRef<HTMLInputElement>(null);
  const focusPilot = useRef(false);
  const [phase, setPhase] = useState<Phase>('ready');
  const [countdown, setCountdown] = useState(3);
  const [view, setView] = useState(newRun);
  const [name, setName] = useState('');
  const [board, setBoard] = useState<Result[]>([]);
  const [listing, setListing] = useState<'local' | 'all'>('local');
  const [result, setResult] = useState<Result | null>(null);
  const [rival, setRival] = useState<Result | null>(null);
  const [notice, setNotice] = useState('');
  const [shareUrl, setShareUrl] = useState('');
  const [loaded, setLoaded] = useState(false);
  const best = board.find(entry => !entry.shared && pilotKey(entry.name) === pilotKey(name)) ?? null;
  const ranking = listing === 'all' ? board : board.filter(entry => !entry.shared);
  const target = rival ?? best;
  const ghost = useRef<ReturnType<typeof replay>>(null);
  const active = phase === 'countdown' || phase === 'racing';

  useEffect(() => {
    let restored: Result[] = [];
    try {
      const data = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}');
      if (typeof data.name === 'string') setName(cleanName(data.name));
      if (Array.isArray(data.board)) {
        for (const item of data.board.slice(0, MAX_RESULTS_PER_SOURCE * 2)) {
          const entry = readResult(item, item?.shared === true);
          if (entry) restored = addResult(restored, entry);
        }
      }
      const legacyBest = readResult(data.best, false);
      if (legacyBest) restored = addResult(restored, legacyBest);
    } catch {/* Play remains available without storage. */}
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (hash.has('defi')) {
      const opponent = hash.get('defi') === '1' && readResult({name: hash.get('pilote'), code: hash.get('trace')}, true);
      if (opponent) {
        setRival(opponent);
        setListing('all');
        restored = addResult(restored, opponent);
      } else setNotice('Ce lien de défi est invalide.');
    }
    setBoard(restored);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({name, board}));
    } catch {/* Play remains available without storage. */}
  }, [loaded, name, board]);

  useEffect(() => {
    if (phase === 'ready' && focusPilot.current) {
      pilotInput.current?.focus();
      focusPilot.current = false;
    }
  }, [phase]);

  function changePhase(next: Phase) {
    phaseRef.current = next;
    setPhase(next);
  }

  function start() {
    if (phaseRef.current === 'racing' || phaseRef.current === 'countdown') return;
    engine.current = newRun();
    inputs.current = [];
    queue.current = [];
    clock.current = performance.now() + 3000;
    ghost.current = target ? replay(target.code) : null;
    setView(newRun());
    setResult(null);
    setNotice('');
    setShareUrl('');
    setCountdown(3);
    changePhase('countdown');
  }

  function nextPilot() {
    setName('');
    setView(newRun());
    setResult(null);
    setShareUrl('');
    setNotice('');
    focusPilot.current = true;
    changePhase('ready');
  }

  function command(input: Command) {
    if (phaseRef.current === 'racing' && queue.current.length < 2) queue.current.push(input);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (phaseRef.current !== 'racing' || event.repeat) return;
      const key = event.key.toLowerCase();
      const input = ['arrowleft', 'q', 'a'].includes(key) ? 1
        : ['arrowright', 'd'].includes(key) ? 2 : event.code === 'Space' ? 3 : null;
      if (input) {
        event.preventDefault();
        command(input);
      }
    }
    function interrupt() {
      if (document.hidden && ['countdown', 'racing'].includes(phaseRef.current)) {
        changePhase('interrupted');
      }
    }
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', interrupt);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', interrupt);
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    let frame = requestAnimationFrame(loop);
    function loop(now: number) {
      if (phaseRef.current === 'countdown') {
        if (now < clock.current) setCountdown(Math.ceil((clock.current - now) / 1000));
        else changePhase('racing');
      }
      if (phaseRef.current === 'racing') {
        const run = engine.current;
        const tick = Math.floor((now - clock.current) / TICK_MS);
        // A long suspension would apply queued input to a stale position.
        if (tick - run.tick > 20) {
          changePhase('interrupted');
          return;
        }
        const previousTick = run.tick;
        while (run.tick < tick && run.position < FINISH && run.tick < MAX_TICKS) {
          const input = queue.current.shift();
          if (input) inputs.current.push([run.tick, input]);
          advance(run, input);
        }
        if (run.tick !== previousTick) setView({...run, splits: [...run.splits]});
        if (run.position === FINISH) {
          const completed = {name: cleanName(name), code: encode(inputs.current), ticks: run.tick, hits: run.hits, shared: false};
          setResult(completed);
          setBoard(previous => addResult(previous, completed));
          changePhase('finished');
          return;
        }
        if (run.tick === MAX_TICKS) {
          changePhase('interrupted');
          return;
        }
      }
      if (phaseRef.current === 'countdown' || phaseRef.current === 'racing') frame = requestAnimationFrame(loop);
    }
    return () => cancelAnimationFrame(frame);
  }, [active, name]);

  async function share(entry: Result) {
    const url = new URL(window.location.pathname, window.location.origin);
    url.hash = new URLSearchParams({defi: '1', pilote: entry.name, trace: entry.code}).toString();
    setShareUrl(url.href);
    try {
      await navigator.clipboard.writeText(url.href);
      setNotice('Lien de défi copié.');
    } catch {
      setNotice('Sélectionne le lien pour le copier.');
    }
  }

  const ghostFrame = ghost.current?.frames[Math.min(view.tick, ghost.current.frames.length - 1)];
  const ghostDistance = ghostFrame ? ghostFrame.position - view.position : 0;
  const progress = view.position / FINISH * 100;
  const upcomingGates = gates.filter(gate => gate.at >= view.position && gate.at - view.position < 2400);
  const distanceToFinish = FINISH - view.position;
  const duel = result && rival ? compareResults(result, rival) : null;
  return <main className="arena">
    <header className="arena-header">
      <Link href="/" className="arena-home">← Campus Oye</Link>
      <p>LBS · Lomé</p>
    </header>
    <div className="arena-content">
      <section className="arena-main">
        <p className="arena-label">OYE ARENA / CONTRE-LA-MONTRE</p>
        <h1>Sprint de Lomé</h1>
        <div className="arena-hud">
          <div><small>CHRONO</small><strong>{formatTime(view.tick)}</strong></div>
          <div><small>SECTEUR</small><strong>{SECTORS[Math.min(view.splits.length, SECTORS.length - 1)]}</strong></div>
          <div><small>BOOST</small><strong>{view.boost > 0 ? 'ACTIF' : `${view.energy}/2`}</strong></div>
        </div>
        <div className="arena-stage" aria-label="Circuit du sprint">
          <div className="arena-city" aria-hidden="true"/>
          <div className="arena-road" aria-hidden="true"/>
          <div className="arena-world" aria-hidden="true">
            {distanceToFinish < 2400 && <div className="arena-finish-line" style={{
              top: `${25 + (1 - distanceToFinish / 2400) ** 2 * 60}%`,
              width: `${22 + (1 - distanceToFinish / 2400) ** 2 * 52}%`,
            }}/>}
            {upcomingGates.reverse().map(gate => {
              const near = 1 - (gate.at - view.position) / 2400;
              return <div className="arena-gate" key={gate.at} style={{top: `${25 + near * near * 60}%`, width: `${22 + near * near * 52}%`, scale: `1 ${.32 + near * .68}`}}>
                {[0, 1, 2].map(lane => <span key={lane} className={gate.blocked.includes(lane) ? 'arena-barrier' : lane === gate.boost ? 'arena-charge' : 'arena-empty'}>{lane === gate.boost ? '✦' : ''}</span>)}
              </div>;
            })}
            {active && ghostFrame && Math.abs(ghostDistance) <= 1600 && <span className="arena-bike arena-ghost"
              style={{left: `${50 + (ghostFrame.lane - 1) * (ghostDistance > 0 ? 24 - ghostDistance / 120 : 24)}%`, top: `${85 - ghostDistance / (ghostDistance >= 0 ? 37 : 170)}%`}}><b>◆</b></span>}
            <span className="arena-bike" data-boost={view.boost > 0} data-hit={view.slow > 0} style={{left: `${50 + (view.lane - 1) * 24}%`}}><b>◆</b></span>
          </div>
          {phase === 'racing' && <div className="arena-race-status">
            <span>{Math.ceil(distanceToFinish / 10)} m</span>
            {ghostFrame && <span className="arena-ghost-gap">{Math.abs(ghostDistance) < 10 ? 'Au coude à coude'
              : `${Math.round(Math.abs(ghostDistance) / 10)} m ${ghostDistance > 0 ? 'derrière' : 'devant'} le fantôme`}</span>}
            {view.slow > 0 && <span className="arena-hit">Collision</span>}
          </div>}
          {phase !== 'racing' && <div className="arena-overlay">
            {phase === 'countdown' ? <strong className="arena-count">{countdown}</strong>
              : <>
                <h2>{phase === 'finished' ? 'Arrivée' : phase === 'interrupted' ? 'Course interrompue' : rival ? `Défi de ${rival.name}` : 'Sur la grille'}</h2>
                <p>{phase === 'finished' && result ? `${formatTime(result.ticks)} · ${result.hits} collision(s)`
                  : phase === 'interrupted' ? 'Relance le sprint pour enregistrer un chrono complet.'
                  : rival ? `Temps à battre · ${formatTime(rival.ticks)}` : '1,8 km · 3 secteurs · 12 passages'}</p>
                {phase === 'finished' && duel !== null && <p>{duel < 0 ? 'Défi remporté' : duel === 0 ? 'Égalité' : 'Défi à rejouer'}</p>}
                {(phase === 'ready' || phase === 'interrupted') && <label>Pseudo <input ref={pilotInput} autoComplete="nickname" value={name} maxLength={20} onChange={event => {setName(event.target.value);setShareUrl('');}} placeholder="Pilote"/></label>}
                <div className="arena-actions">
                  <button className="arena-primary" disabled={!loaded} onClick={start}>{phase === 'finished' ? 'Rejouer' : 'Prendre le départ'}</button>
                  {phase === 'finished' && <button className="arena-secondary" onClick={nextPilot}>Changer de pilote</button>}
                </div>
              </>}
          </div>}
        </div>
        <progress aria-label="Progression du sprint" className="arena-progress" value={progress} max={100}/>
        <div className="arena-controls" aria-label="Commandes du sprint">
          <button disabled={phase !== 'racing'} onClick={() => command(1)} aria-label="Voie de gauche">←</button>
          <button disabled={phase !== 'racing' || !view.energy || !!view.boost} onClick={() => command(3)}>✦ Boost</button>
          <button disabled={phase !== 'racing'} onClick={() => command(2)} aria-label="Voie de droite">→</button>
        </div>
        <p className="arena-help">Flèches ou boutons pour changer de voie. Passe sur les étoiles pour recharger, puis appuie sur Espace ou Boost. Une barrière te ralentit.</p>
      </section>
      <aside className="arena-sidebar">
        <section className="arena-panel">
          <h2>Record personnel</h2>
          <strong className="arena-record">{best ? formatTime(best.ticks) : '—'}</strong>
          {best && <button className="arena-primary" onClick={() => share(best)}>Partager mon défi</button>}
          {shareUrl && <input className="arena-share" aria-label="Lien du défi" readOnly value={shareUrl} onFocus={event => event.target.select()}/>}
          {notice && <p role="status">{notice}</p>}
          {view.splits.length > 0 && <ul className="arena-splits">{view.splits.map((tick, index) =>
            <li key={tick}><span>{SECTORS[index]}</span><b>{formatTime(tick - (view.splits[index - 1] ?? 0))}</b></li>)}</ul>}
        </section>
        <section className="arena-panel">
          <h2>Classement</h2>
          <p>Les 50 meilleurs pilotes sur cet appareil et jusqu’à 50 défis reçus. À chrono égal, le moins de collisions départage.</p>
          <div className="arena-actions arena-ranking-actions" aria-label="Filtrer le classement">
            <button className="arena-secondary" aria-pressed={listing === 'local'} onClick={() => setListing('local')}>Sur place</button>
            <button className="arena-secondary" aria-pressed={listing === 'all'} onClick={() => setListing('all')}>Avec les défis reçus</button>
          </div>
          {ranking.length ? <><ol className="arena-board">{ranking.map((entry, rank) =>
            <li key={resultKey(entry)}><span>{rank + 1}</span><div><b>{entry.name}</b><small>{entry.shared ? 'Défi reçu' : 'Course locale'} · {entry.hits} collision(s)</small></div><time>{formatTime(entry.ticks)}</time></li>)}</ol>
            <button className="arena-secondary arena-export" onClick={() => exportResults(ranking)}>Exporter le classement</button></>
            : <p className="arena-empty-board">Termine ton premier sprint pour inscrire un chrono.</p>}
        </section>
      </aside>
    </div>
  </main>;
}
