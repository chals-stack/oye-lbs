export type ShellPhase = 'intro' | 'count' | 'play' | 'results';

/** 3-2-1, then `play`. Returns a cancel function. */
export function armCountdown(setCount: (value: number) => void, setPhase: (phase: ShellPhase) => void, play: () => void) {
  const timers: number[] = [];
  setCount(3);
  setPhase('count');
  for (const [index, step] of [3, 2, 1].entries()) {
    timers.push(window.setTimeout(() => {
      setCount(step);
      if (step === 1) timers.push(window.setTimeout(() => { play(); setPhase('play'); }, 500));
    }, (index + 1) * 500));
  }
  return () => { for (const id of timers) window.clearTimeout(id); };
}
