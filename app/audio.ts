type Cue = 'tap' | 'dash' | 'gift' | 'win' | 'buy' | 'hit' | 'honk';

let context: AudioContext | null = null;
let muted = true;
let unlocked = false;
let volume = 0.7;
let ducked = false;
let bed: {setVolume: (amount: number) => void; setDuck: (ducked: boolean) => void; setMuted: (muted: boolean) => void} | null = null;
let starting = false;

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
  amp.gain.setValueAtTime(gain * volume, ctx.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.connect(amp).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

async function ensureBed() {
  if (bed || starting || muted || !unlocked) return;
  const ctx = audio();
  if (!ctx) return;
  starting = true;
  try {
    const {startBed} = await import('./music');
    if (muted || !unlocked) return;
    bed = startBed(ctx);
    bed.setVolume(volume);
    bed.setDuck(ducked);
    bed.setMuted(muted);
  } finally {
    starting = false;
  }
}

/** Stores the mute choice. Music starts only from {@link unlockAudio}. */
export function setMuted(next: boolean) {
  muted = next;
  bed?.setMuted(next);
  if (!next) void ensureBed();
}

export function setMusicVolume(amount: number) {
  volume = Math.min(1, Math.max(0, amount));
  bed?.setVolume(volume);
}

/** Soften the bed while a mini-game is open. */
export function setMusicDuck(next: boolean) {
  ducked = next;
  bed?.setDuck(next);
}

export function unlockAudio(enabled: boolean) {
  unlocked = true;
  muted = !enabled;
  audio();
  if (enabled) void ensureBed();
  else bed?.setMuted(true);
}

export function play(cue: Cue) {
  if (cue === 'tap') tone(620, 0.045, 'sine', 0.035);
  if (cue === 'dash') {
    tone(180, 0.12, 'triangle', 0.02);
    tone(520, 0.08, 'sine', 0.02);
  }
  if (cue === 'gift') {
    tone(784, 0.07, 'sine', 0.045);
    window.setTimeout(() => tone(1046, 0.1, 'sine', 0.04), 60);
  }
  if (cue === 'win') {
    tone(523, 0.09, 'sine', 0.04);
    window.setTimeout(() => tone(659, 0.09, 'sine', 0.04), 80);
    window.setTimeout(() => tone(784, 0.14, 'sine', 0.045), 160);
  }
  if (cue === 'buy') tone(880, 0.1, 'sine', 0.04);
  if (cue === 'hit') tone(196, 0.09, 'triangle', 0.03);
  if (cue === 'honk') {
    tone(340, 0.14, 'square', 0.025);
    tone(290, 0.18, 'sawtooth', 0.018);
  }
}
