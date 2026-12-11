export const TICK_MS = 50;
export const FINISH = 18000; // Distances are in decimetres.
export const MAX_TICKS = 1600;
export const SECTORS = ['Marina', 'Grand Marché', 'Déckon'];
export type Command = 1 | 2 | 3;
export type Input = [tick: number, command: Command];
export type Run = ReturnType<typeof newRun>;

const layouts = [
  [[0, 2], 1], [[1], 0], [[0, 1], 2], [[2], 1],
  [[1, 2], 0], [[1], 2], [[0, 2], 1], [[0], 2],
  [[0, 1], 2], [[2], 0], [[1, 2], 0], [[1], 2],
] as const;
export const gates = layouts.map(([blocked, boost], index) => ({
  at: 1350 + index * 1380, blocked: [...blocked] as number[], boost,
}));

export function newRun() {
  return {
    tick: 0, position: 0, lane: 1, energy: 1, boost: 0, slow: 0,
    gate: 0, hits: 0, splits: [] as number[],
  };
}

export function advance(run: Run, command?: Command) {
  if (run.position >= FINISH || run.tick >= MAX_TICKS) return;
  if (command === 1) run.lane = Math.max(0, run.lane - 1);
  if (command === 2) run.lane = Math.min(2, run.lane + 1);
  if (command === 3 && run.energy && !run.boost) {
    run.energy--;
    run.boost = 30;
  }
  run.tick++;
  run.position = Math.min(FINISH, run.position + (run.slow ? 12 : run.boost ? 34 : 22));
  run.boost = Math.max(0, run.boost - 1);
  run.slow = Math.max(0, run.slow - 1);

  const gate = gates[run.gate];
  if (gate && run.position >= gate.at) {
    run.gate++;
    if (gate.blocked.includes(run.lane)) {
      run.hits++;
      run.slow = 34;
      run.boost = 0;
    } else if (run.lane === gate.boost) {
      run.energy = Math.min(2, run.energy + 1);
    }
  }
  if (run.position >= (run.splits.length + 1) * FINISH / SECTORS.length) {
    run.splits.push(run.tick);
  }
}

export function encode(inputs: Input[]) {
  return inputs.map(([tick, command]) => tick.toString(36) + command).join('.');
}

export function replay(code: string) {
  if (code.length > MAX_TICKS * 5) return null;
  const inputs: Input[] = [];
  let lastTick = -1;
  for (const token of code ? code.split('.') : []) {
    if (!/^[0-9a-z]{1,3}[123]$/.test(token)) return null;
    const tick = Number.parseInt(token.slice(0, -1), 36);
    if (tick <= lastTick || tick >= MAX_TICKS) return null;
    lastTick = tick;
    inputs.push([tick, Number(token.slice(-1)) as Command]);
  }
  if (encode(inputs) !== code) return null;
  const run = newRun();
  const frames: {position: number; lane: number}[] = [{position: 0, lane: 1}];
  let cursor = 0;
  while (run.position < FINISH && run.tick < MAX_TICKS) {
    const command = inputs[cursor]?.[0] === run.tick ? inputs[cursor++][1] : undefined;
    advance(run, command);
    frames.push({position: run.position, lane: run.lane});
  }
  if (run.position !== FINISH || cursor !== inputs.length) return null;
  return {ticks: run.tick, hits: run.hits, frames};
}

export function formatTime(ticks: number) {
  const milliseconds = ticks * TICK_MS;
  const minutes = Math.floor(milliseconds / 60000);
  const seconds = (milliseconds % 60000 / 1000).toFixed(2).padStart(5, '0');
  return `${minutes}:${seconds}`;
}
