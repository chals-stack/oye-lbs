export const SIZE = 7;
const TYPES = 5;
export type Cell = {type: number};

function randomType() {
  return Math.floor(Math.random() * TYPES);
}

function candidateBoard() {
  const board: Cell[] = [];
  const available = [0, 1, 2, 3, 4];
  for (let i = 0; i < SIZE * SIZE; i++) {
    const col = i % SIZE;
    const forbidden: number[] = [];
    if (col > 1 && board[i - 1].type === board[i - 2].type) forbidden.push(board[i - 1].type);
    if (i >= SIZE * 2 && board[i - SIZE].type === board[i - SIZE * 2].type) forbidden.push(board[i - SIZE].type);
    const choices = available.filter(type => !forbidden.includes(type));
    board.push({type: choices[Math.floor(Math.random() * choices.length)]});
  }
  return board;
}

export function matches(board: Cell[]) {
  const hit = new Set<number>();
  for (let i = 0; i < board.length; i++) {
    for (const step of [1, SIZE]) {
      const room = step === 1 ? SIZE - i % SIZE : SIZE - Math.floor(i / SIZE);
      if (room >= 3 && board[i].type === board[i + step].type && board[i].type === board[i + step * 2].type) {
        hit.add(i).add(i + step).add(i + step * 2);
      }
    }
  }
  return hit;
}

export function swap(board: Cell[], a: number, b: number) {
  const next = [...board];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

export function hasMove(board: Cell[]) {
  return board.some((_, index) =>
    (index % SIZE < SIZE - 1 && matches(swap(board, index, index + 1)).size > 0)
    || (index < SIZE * (SIZE - 1) && matches(swap(board, index, index + SIZE)).size > 0)
  );
}

export function makeBoard() {
  for (let attempt = 0; attempt < 20; attempt++) {
    const board = candidateBoard();
    if (hasMove(board)) return board;
  }
  // Moving (row 2, column 3) up completes the starting pair.
  const board = Array.from({length: SIZE * SIZE}, (_, i) => ({type: (i % SIZE + Math.floor(i / SIZE) * 2) % TYPES}));
  board[1] = {type: 0};
  board[SIZE + 2] = {type: 0};
  return board;
}

function collapse(board: Cell[], hit: Set<number>) {
  const next = [...board];
  for (let col = 0; col < SIZE; col++) {
    let destination = SIZE - 1;
    for (let row = SIZE - 1; row >= 0; row--) {
      const index = row * SIZE + col;
      if (!hit.has(index)) next[destination-- * SIZE + col] = board[index];
    }
    while (destination >= 0) next[destination-- * SIZE + col] = {type: randomType()};
  }
  return next;
}

export function settle(initial: Cell[]) {
  let board = initial;
  let points = 0;
  for (let combo = 1; combo <= 20; combo++) {
    const hit = matches(board);
    if (!hit.size) return {board, points};
    points += hit.size * 70 * combo;
    board = collapse(board, hit);
  }
  return {board: makeBoard(), points};
}
