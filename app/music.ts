/**
 * Original Christmas bed, written for Oye and synthesised in the browser.
 * No recording and no third-party composition. The loop is eight seconds:
 * a held pad, a soft bass pulse, and a bell phrase that starts and ends on
 * the same chord so the repeat has no seam.
 */

type Bed = {
  setVolume: (amount: number) => void;
  setDuck: (ducked: boolean) => void;
  setMuted: (muted: boolean) => void;
  stop: () => void;
};

const LOOP = 8;
// An original phrase in C major. Frequencies are Hz.
const BELLS: {at: number; freq: number; dur: number}[] = [
  {at: 0, freq: 523.25, dur: 0.7},
  {at: 0.5, freq: 659.25, dur: 0.55},
  {at: 1, freq: 783.99, dur: 0.7},
  {at: 2, freq: 659.25, dur: 0.5},
  {at: 2.5, freq: 587.33, dur: 0.6},
  {at: 3.25, freq: 523.25, dur: 0.8},
  {at: 4, freq: 440, dur: 0.55},
  {at: 4.5, freq: 523.25, dur: 0.5},
  {at: 5, freq: 587.33, dur: 0.7},
  {at: 6, freq: 493.88, dur: 0.45},
  {at: 6.5, freq: 523.25, dur: 0.9},
  {at: 7.25, freq: 392, dur: 0.7},
];
const BASS: {at: number; freq: number}[] = [
  {at: 0, freq: 130.81},
  {at: 2, freq: 196},
  {at: 4, freq: 174.61},
  {at: 6, freq: 130.81},
];

export function startBed(ctx: AudioContext): Bed {
  const master = ctx.createGain();
  master.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1400;
  filter.Q.value = 0.4;
  filter.connect(master);
  master.connect(ctx.destination);

  const pad = ctx.createGain();
  pad.gain.value = 0.045;
  pad.connect(filter);
  for (const freq of [261.63, 329.63, 392]) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const voice = ctx.createGain();
    voice.gain.value = 0.35;
    osc.connect(voice).connect(pad);
    osc.start();
  }

  let volume = 0.7;
  let ducked = false;
  let muted = false;
  let cursor = ctx.currentTime + 0.08;
  let timer = 0;

  function level() {
    const next = muted ? 0 : volume * (ducked ? 0.32 : 1);
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(next, ctx.currentTime, 0.08);
  }

  function bell(when: number, freq: number, dur: number) {
    const osc = ctx.createOscillator();
    const partial = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sine';
    partial.type = 'sine';
    osc.frequency.value = freq;
    partial.frequency.value = freq * 2.01;
    amp.gain.setValueAtTime(0.0001, when);
    amp.gain.exponentialRampToValueAtTime(0.07, when + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(amp);
    partial.connect(amp);
    amp.connect(filter);
    osc.start(when);
    partial.start(when);
    osc.stop(when + dur + 0.05);
    partial.stop(when + dur + 0.05);
  }

  function bass(when: number, freq: number) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(0.0001, when);
    amp.gain.exponentialRampToValueAtTime(0.03, when + 0.04);
    amp.gain.exponentialRampToValueAtTime(0.0001, when + 1.3);
    osc.connect(amp).connect(filter);
    osc.start(when);
    osc.stop(when + 1.4);
  }

  function schedule() {
    const horizon = ctx.currentTime + 1.25;
    while (cursor < horizon) {
      for (const note of BELLS) bell(cursor + note.at, note.freq, note.dur);
      for (const note of BASS) bass(cursor + note.at, note.freq);
      cursor += LOOP;
    }
  }

  schedule();
  level();
  timer = window.setInterval(schedule, 400);

  return {
    setVolume(amount: number) {
      volume = Math.min(1, Math.max(0, amount));
      level();
    },
    setDuck(next: boolean) {
      ducked = next;
      level();
    },
    setMuted(next: boolean) {
      muted = next;
      level();
    },
    stop() {
      window.clearInterval(timer);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    },
  };
}
