'use client';

import Link from 'next/link';
import {useCallback, useEffect, useRef, useState} from 'react';
import {LanguageSwitcher, useI18n} from '../i18n/provider';
import {cleanName, compareResults, pilotKey, readResult, resultRanks, type Result} from './results';
import {
  ATTEMPTS, MAX_PILOTS, MAX_TOURNAMENTS, TOURNAMENT_KEY, eventName, readTournaments,
  recordAttempt, reserveAttempt, type Tournament,
} from './tournament';
import {
  advance, encode, FINISH, formatTime, gates, MAX_TICKS, newRun, replay, SECTORS, TICK_MS,
  type Command, type Input,
} from './sprint';

type Phase = 'ready' | 'countdown' | 'racing' | 'finished' | 'interrupted';
const SAVE_KEY = 'oye.arena.sprint-v1';
const MAX_RESULTS_PER_SOURCE = 50;
const resultKey = (entry: Result) => `${entry.shared ? 'shared' : 'local'}/${pilotKey(entry.name)}`;

function addResult(board: Result[], entry: Result) {
  const key = resultKey(entry);
  const current = board.find(item => resultKey(item) === key);
  if (current && compareResults(current, entry) <= 0) return board;
  const sameSource = [entry, ...board.filter(item => item.shared === entry.shared && resultKey(item) !== key)]
    .sort(compareResults).slice(0, MAX_RESULTS_PER_SOURCE);
  return [...sameSource, ...board.filter(item => item.shared !== entry.shared)].sort(compareResults);
}

function exportResults(results: Result[], labels: {rank: string; name: string; time: string; hits: string; source: string; event: string; shared: string; local: string}, tournament?: Tournament) {
  const csvCell = (value: string) => {
    // Treat a pseudo beginning with a formula character as text in spreadsheets.
    const safe = /^[=+@-]/.test(value) ? "'" + value : value;
    return '"' + safe.replace(/"/g, '""') + '"';
  };
  const ranks = resultRanks(results);
  const rows = results.map((entry, index) => [
    ranks[index], csvCell(entry.name), formatTime(entry.ticks), entry.hits,
    tournament ? csvCell(tournament.name) : entry.shared ? labels.shared : labels.local,
  ].join(';'));
  const file = new Blob([`\uFEFF${labels.rank};${labels.name};${labels.time};${labels.hits};${tournament ? labels.event : labels.source}\r\n` + rows.join('\r\n')], {type: 'text/csv;charset=utf-8'});
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = tournament ? 'oye-arena-tournoi.csv' : 'oye-arena-classement.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Arena() {
  const {t} = useI18n();
  const engine = useRef(newRun());
  const inputs = useRef<Input[]>([]);
  const queue = useRef<Command[]>([]);
  const clock = useRef(0);
  const phaseRef = useRef<Phase>('ready');
  const pilotInput = useRef<HTMLInputElement>(null);
  const focusPilot = useRef(false);
  const tournamentState = useRef<Tournament[]>([]);
  const tournamentRun = useRef<{id: string; name: string} | null>(null);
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
  const [mode, setMode] = useState<'practice' | 'tournament'>('practice');
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [selectedTournament, setSelectedTournament] = useState('');
  const [draftEvent, setDraftEvent] = useState('');
  const [eventPilot, setEventPilot] = useState('');
  const [confirmClose, setConfirmClose] = useState(false);
  const [tournamentNotice, setTournamentNotice] = useState('');
  const inTournament = mode === 'tournament';
  const tournament = inTournament ? tournaments.find(event => event.id === selectedTournament) : undefined;
  const gridName = inTournament ? eventPilot : name;
  const pilot = tournament?.pilots.find(entry => pilotKey(entry.name) === pilotKey(gridName));
  const remainingAttempts = ATTEMPTS - (pilot?.attempts ?? 0);
  const best = inTournament ? pilot?.best ?? null : board.find(entry => !entry.shared && pilotKey(entry.name) === pilotKey(name)) ?? null;
  const ranking = inTournament ? (tournament?.pilots.flatMap(entry => entry.best ? [entry.best] : []) ?? []).sort(compareResults)
    : listing === 'all' ? board : board.filter(entry => !entry.shared);
  const ranks = resultRanks(ranking);
  const target = (inTournament ? null : rival) ?? best;
  const [ghostRun, setGhostRun] = useState<ReturnType<typeof replay> | null>(null);
  const hydrated = useRef(false);
  const persistTournaments = useRef<(events: Tournament[]) => void>(() => {});
  const active = phase === 'countdown' || phase === 'racing';

  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    function restore() {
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
      try {
        const saved = readTournaments(localStorage.getItem(TOURNAMENT_KEY));
        tournamentState.current = saved;
        setTournaments(saved);
        setSelectedTournament(saved.find(event => !event.closed)?.id ?? saved[0]?.id ?? '');
      } catch {/* Invalid session data does not prevent practice. */}
      const hash = new URLSearchParams(window.location.hash.slice(1));
      if (hash.has('defi')) {
        const opponent = hash.get('defi') === '1' && readResult({name: hash.get('pilote'), code: hash.get('trace')}, true);
        if (opponent) {
          setRival(opponent);
          setListing('all');
          restored = addResult(restored, opponent);
        } else setNotice(t.arena.invalidLink);
      }
      setBoard(restored);
      setLoaded(true);
    }
    restore();
  }, [t]);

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

  const saveTournaments = useCallback((events: Tournament[]) => {
    tournamentState.current = events;
    setTournaments(events);
    try {
      localStorage.setItem(TOURNAMENT_KEY, JSON.stringify(events));
    } catch {
      setTournamentNotice(t.arena.saveFailed);
    }
  }, [t]);

  useEffect(() => { persistTournaments.current = saveTournaments; }, [saveTournaments]);

  function selectMode(next: typeof mode) {
    if (active || mode === next) return;
    setMode(next);
    setView(newRun());
    setResult(null);
    setNotice('');
    setShareUrl('');
    setConfirmClose(false);
    changePhase('ready');
  }

  function createTournament() {
    const title = eventName(draftEvent);
    const events = tournamentState.current;
    if (!title || events.length >= MAX_TOURNAMENTS || active) return;
    const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(36)).join('-');
    const event = {id, name: title, closed: false, pilots: []};
    saveTournaments([event, ...events]);
    setSelectedTournament(event.id);
    setDraftEvent('');
    setEventPilot('');
    setView(newRun());
    setResult(null);
    setConfirmClose(false);
    changePhase('ready');
  }

  function closeTournament() {
    if (!confirmClose || !tournament || active) return;
    saveTournaments(tournamentState.current.map(event => event.id === tournament.id ? {...event, closed: true} : event));
    setConfirmClose(false);
    setResult(null);
    setView(newRun());
    changePhase('ready');
  }

  function start() {
    if (phaseRef.current === 'racing' || phaseRef.current === 'countdown') return;
    tournamentRun.current = null;
    if (inTournament) {
      const event = tournamentState.current.find(item => item.id === selectedTournament);
      if (!event || confirmClose) return;
      const reserved = reserveAttempt(event, eventPilot);
      if (!reserved) return;
      saveTournaments(tournamentState.current.map(item => item === event ? reserved : item));
      tournamentRun.current = {id: event.id, name: cleanName(eventPilot)};
    }
    engine.current = newRun();
    inputs.current = [];
    queue.current = [];
    clock.current = performance.now() + 3000;
    setGhostRun(target ? replay(target.code) : null);
    setView(newRun());
    setResult(null);
    setNotice('');
    setShareUrl('');
    setCountdown(3);
    changePhase('countdown');
  }

  function nextPilot() {
    if (inTournament) setEventPilot('');
    else setName('');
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
          const session = tournamentRun.current;
          const completed = {name: session?.name ?? cleanName(name), code: encode(inputs.current), ticks: run.tick, hits: run.hits, shared: false};
          setResult(completed);
          if (session) {
            const updated = tournamentState.current.map(event => event.id === session.id ? recordAttempt(event, completed) : event);
            persistTournaments.current(updated);
          } else setBoard(previous => addResult(previous, completed));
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
      setNotice(t.arena.copied);
    } catch {
      setNotice(t.arena.copyManually);
    }
  }

  const ghostFrame = ghostRun?.frames[Math.min(view.tick, (ghostRun?.frames.length ?? 1) - 1)];
  const ghostDistance = ghostFrame ? ghostFrame.position - view.position : 0;
  const progress = view.position / FINISH * 100;
  const upcomingGates = gates.filter(gate => gate.at >= view.position && gate.at - view.position < 2400);
  const distanceToFinish = FINISH - view.position;
  const duel = !inTournament && result && rival ? compareResults(result, rival) : null;
  const tournamentFull = !!tournament && !pilot && tournament.pilots.length >= MAX_PILOTS;
  const blockedTournamentStart = inTournament && (!tournament || tournament.closed || !eventPilot.trim()
    || !remainingAttempts || tournamentFull || confirmClose);
  const csvLabels = {rank: t.arena.csvRank, name: t.arena.csvName, time: t.arena.csvTime, hits: t.arena.csvHits, source: t.arena.csvSource, event: t.arena.csvEvent, shared: t.arena.csvShared, local: t.arena.csvLocal};
  return <main className="arena">
    <header className="arena-header">
      <Link href="/" className="arena-home">{t.arena.home}</Link>
      <LanguageSwitcher/>
      <p>{t.arena.place}</p>
    </header>
    <div className="arena-content">
      <section className="arena-main">
        <p className="arena-label">{t.arena.kicker}</p>
        <h1>{t.arena.title}</h1>
        <div className="arena-actions arena-mode" aria-label={t.arena.mode}>
          <button className="arena-secondary" disabled={active} aria-pressed={!inTournament} onClick={() => selectMode('practice')}>{t.arena.practice}</button>
          <button className="arena-secondary" disabled={active} aria-pressed={inTournament} onClick={() => selectMode('tournament')}>{t.arena.tournament}</button>
        </div>
        {inTournament && !active && <section className="arena-panel arena-event" aria-label={t.arena.organize}>
          <div className="arena-event-setup">
            <form onSubmit={event => {event.preventDefault();createTournament();}}>
              <label>{t.arena.eventName}<input value={draftEvent} maxLength={40} disabled={active || tournaments.length >= MAX_TOURNAMENTS} onChange={event => setDraftEvent(event.target.value)} placeholder={t.arena.eventPlaceholder}/></label>
              <button className="arena-secondary" disabled={!loaded || active || !eventName(draftEvent) || tournaments.length >= MAX_TOURNAMENTS}>{t.arena.create}</button>
            </form>
            {tournaments.length > 0 && <label>{t.arena.eventSelect}<select value={selectedTournament} disabled={active} onChange={event => {
              setSelectedTournament(event.target.value);
              setEventPilot('');
              setView(newRun());
              setResult(null);
              setConfirmClose(false);
              changePhase('ready');
            }}>{tournaments.map(event => <option key={event.id} value={event.id}>{event.name}{event.closed ? t.arena.closedSuffix : ''}</option>)}</select></label>}
          </div>
          <p>{t.arena.sameTab(ATTEMPTS)}</p>
          {tournaments.length >= MAX_TOURNAMENTS && <p>{t.arena.eventLimit(MAX_TOURNAMENTS)}</p>}
          {tournamentNotice && <p role="status">{tournamentNotice}</p>}
        </section>}
        <div className="arena-hud">
          <div><small>{t.arena.chrono}</small><strong>{formatTime(view.tick)}</strong></div>
          <div><small>{t.arena.sector}</small><strong>{SECTORS[Math.min(view.splits.length, SECTORS.length - 1)]}</strong></div>
          <div><small>{t.arena.boost}</small><strong>{view.boost > 0 ? t.arena.boostOn : `${view.energy}/2`}</strong></div>
        </div>
        <div className="arena-stage" aria-label={t.arena.track}>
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
            {ghostFrame && <span className="arena-ghost-gap">{Math.abs(ghostDistance) < 10 ? t.arena.sideBySide
              : t.arena.gap(Math.round(Math.abs(ghostDistance) / 10), ghostDistance > 0)}</span>}
            {view.slow > 0 && <span className="arena-hit">{t.arena.hit}</span>}
          </div>}
          {phase !== 'racing' && <div className="arena-overlay">
            {phase === 'countdown' ? <strong className="arena-count">{countdown}</strong>
              : <>
                <h2>{phase === 'finished' ? t.arena.arrival : phase === 'interrupted' ? t.arena.interrupted
                  : tournament?.closed ? t.arena.closed : tournament ? tournament.name
                  : inTournament ? t.arena.tournament : rival ? t.arena.challengeOf(rival.name) : t.arena.onGrid}</h2>
                <p>{phase === 'finished' && result ? `${formatTime(result.ticks)} · ${t.arena.collisions(result.hits)}`
                  : phase === 'interrupted' ? t.arena.finishNote
                  : tournament?.closed ? t.arena.seeFinal
                  : inTournament && !tournament ? t.arena.createFirst
                  : !inTournament && rival ? t.arena.targetTime(formatTime(rival.ticks)) : t.arena.blurb}</p>
                {phase === 'finished' && duel !== null && <p>{duel < 0 ? t.arena.duelWin : duel === 0 ? t.arena.duelTie : t.arena.duelLose}</p>}
                {(phase === 'ready' || phase === 'interrupted') && (!inTournament || tournament && !tournament.closed) &&
                  <label>{t.arena.nickname} <input ref={pilotInput} autoComplete="nickname" value={gridName} maxLength={20} onChange={event => {
                    if (inTournament) setEventPilot(event.target.value);
                    else setName(event.target.value);
                    setShareUrl('');
                  }} placeholder={t.arena.nicknamePlaceholder}/></label>}
                {tournament && !tournament.closed && <p role="status">{tournamentFull ? t.arena.pilotCap(MAX_PILOTS)
                  : remainingAttempts ? t.arena.attemptsLeft(remainingAttempts, ATTEMPTS) : t.arena.attemptsUsed}</p>}
                <div className="arena-actions">
                  {(!inTournament || tournament && !tournament.closed) && <button className="arena-primary" disabled={!loaded || blockedTournamentStart} onClick={start}>{phase === 'finished' ? t.arena.again : t.arena.start}</button>}
                  {phase === 'finished' && <button className="arena-secondary" onClick={nextPilot}>{t.arena.nextPilot}</button>}
                </div>
              </>}
          </div>}
        </div>
        <progress aria-label={t.arena.progress} className="arena-progress" value={progress} max={100}/>
        <div className="arena-controls" aria-label={t.arena.controls}>
          <button disabled={phase !== 'racing'} onClick={() => command(1)} aria-label={t.arena.laneLeft}>←</button>
          <button disabled={phase !== 'racing' || !view.energy || !!view.boost} onClick={() => command(3)}>{t.arena.boostButton}</button>
          <button disabled={phase !== 'racing'} onClick={() => command(2)} aria-label={t.arena.laneRight}>→</button>
        </div>
        <p className="arena-help">{t.arena.help}</p>
      </section>
      <aside className="arena-sidebar">
        <section className="arena-panel">
          <h2>{inTournament ? t.arena.pilotRecord : t.arena.personalRecord}</h2>
          <strong className="arena-record">{best ? formatTime(best.ticks) : '—'}</strong>
          {best && !inTournament && <button className="arena-primary" onClick={() => share(best)}>{t.arena.share}</button>}
          {shareUrl && <input className="arena-share" aria-label={t.arena.shareLink} readOnly value={shareUrl} onFocus={event => event.target.select()}/>}
          {notice && <p role="status">{notice}</p>}
          {view.splits.length > 0 && <ul className="arena-splits">{view.splits.map((tick, index) =>
            <li key={tick}><span>{SECTORS[index]}</span><b>{formatTime(tick - (view.splits[index - 1] ?? 0))}</b></li>)}</ul>}
        </section>
        <section className="arena-panel">
          <h2>{tournament?.closed ? t.arena.podium : t.arena.ranking}</h2>
          <p>{inTournament ? t.arena.tournamentOnly : t.arena.rankingHelp}</p>
          {!inTournament && <div className="arena-actions arena-ranking-actions" aria-label={t.arena.filter}>
            <button className="arena-secondary" aria-pressed={listing === 'local'} onClick={() => setListing('local')}>{t.arena.localOnly}</button>
            <button className="arena-secondary" aria-pressed={listing === 'all'} onClick={() => setListing('all')}>{t.arena.withChallenges}</button>
          </div>}
          {ranking.length ? <><ol className="arena-board">{ranking.map((entry, rank) =>
            <li key={resultKey(entry)}><span>{ranks[rank]}</span><div><b>{entry.name}</b><small>{tournament ? t.arena.sourceTournament : entry.shared ? t.arena.sourceShared : t.arena.sourceLocal} · {t.arena.collisions(entry.hits)}</small></div><time>{formatTime(entry.ticks)}</time></li>)}</ol>
            <button className="arena-secondary arena-export" onClick={() => exportResults(ranking, csvLabels, tournament)}>{t.arena.export}</button></>
            : <p className="arena-empty-board">{t.arena.empty}</p>}
          {tournament && !tournament.closed && <div className="arena-actions arena-ranking-actions">
            {confirmClose ? <>
              <p>{t.arena.closeWarning}</p>
              <button className="arena-secondary" onClick={() => setConfirmClose(false)}>{t.arena.cancel}</button>
              <button className="arena-primary" disabled={active} onClick={closeTournament}>{t.arena.confirmClose}</button>
            </> : <button className="arena-secondary" disabled={active} onClick={() => setConfirmClose(true)}>{t.arena.closeEvent}</button>}
          </div>}
        </section>
      </aside>
    </div>
  </main>;
}
