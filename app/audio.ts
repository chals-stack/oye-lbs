type Cue = 'tap' | 'dash' | 'gift' | 'win' | 'buy' | 'hit';

let context: AudioContext | null = null;
let muted = true;
let musicTimer = 0;
let step = 0;
const melody = [523, 587, 659, 784, 659, 587, 523, 392];

function audio() {
  if (!context && typeof AudioContext !== 'undefined') context = new AudioContext();
  if (context?.state === 'suspended') void context.resume();
  return context;
}

function tone(frequency: number, duration: number, type: OscillatorType, gain: number) {
  const ctx = audio();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  amp.gain.setValueAtTime(gain, ctx.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.connect(amp).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

export function setMuted(next: boolean) {
  muted = next;
  if (muted) window.clearInterval(musicTimer);
  else if (!musicTimer) startMusic();
}

export function unlockAudio(enabled: boolean) {
  muted = !enabled;
  audio();
  if (enabled) startMusic();
}

function startMusic() {
  if (muted || musicTimer) return;
  musicTimer = window.setInterval(() => {
    if (muted) return;
    tone(melody[step % melody.length] / 2, 0.28, 'triangle', 0.012);
    step += 1;
  }, 720);
}

export function play(cue: Cue) {
  if (cue === 'tap') tone(520, 0.05, 'triangle', 0.03);
  if (cue === 'dash') {
    tone(180, 0.16, 'sawtooth', 0.025);
    tone(440, 0.1, 'square', 0.015);
  }
  if (cue === 'gift') {
    tone(660, 0.08, 'sine', 0.04);
    window.setTimeout(() => tone(880, 0.12, 'sine', 0.04), 70);
  }
  if (cue === 'win') {
    tone(523, 0.1, 'triangle', 0.04);
    window.setTimeout(() => tone(659, 0.1, 'triangle', 0.04), 90);
    window.setTimeout(() => tone(784, 0.16, 'triangle', 0.045), 180);
  }
  if (cue === 'buy') tone(740, 0.12, 'triangle', 0.04);
  if (cue === 'hit') tone(140, 0.12, 'square', 0.03);
}
