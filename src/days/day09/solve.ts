// Code by Gemini

import * as fs from 'fs';
import * as path from 'path';

const UNKNOWN = -1;
const DISCONNECTED = 0;
const CONNECTED = 1;

type EdgeState = -1 | 0 | 1;

const TILE_EDGES: Record<string, [EdgeState, EdgeState, EdgeState, EdgeState]> = {
  // [N, S, W, E]
  '|': [1, 1, 0, 0],
  '-': [0, 0, 1, 1],
  'F': [0, 1, 0, 1],
  '7': [0, 1, 1, 0],
  'L': [1, 0, 0, 1],
  'J': [1, 0, 1, 0],
  '#': [0, 0, 0, 0],
};

const BASE_PRINT_TIME: Record<string, bigint> = {
  '|': 2n,
  '-': 3n,
  'F': 5n,
  '7': 7n,
  'L': 11n,
  'J': 13n,
};

interface SolverState {
  hEdge: Int8Array;    // H * (W + 1)
  vEdge: Int8Array;    // (H + 1) * W
  otherEnd: Int32Array; // H * W
  compSize: Int32Array; // H * W
  closedLoops: number;
}

function cloneState(s: SolverState): SolverState {
  return {
    hEdge: new Int8Array(s.hEdge),
    vEdge: new Int8Array(s.vEdge),
    otherEnd: new Int32Array(s.otherEnd),
    compSize: new Int32Array(s.compSize),
    closedLoops: s.closedLoops,
  };
}

function edgesToTile(n: EdgeState, s: EdgeState, w: EdgeState, e: EdgeState): string | null {
  if (n === 1 && s === 1 && w === 0 && e === 0) return '|';
  if (n === 0 && s === 0 && w === 1 && e === 1) return '-';
  if (n === 0 && s === 1 && w === 0 && e === 1) return 'F';
  if (n === 0 && s === 1 && w === 1 && e === 0) return '7';
  if (n === 1 && s === 0 && w === 0 && e === 1) return 'L';
  if (n === 1 && s === 0 && w === 1 && e === 0) return 'J';
  return null;
}

class ParlorSolver {
  readonly H: number;
  readonly W: number;
  readonly grid: string[];
  readonly totalTraces: number;

  constructor(grid: string[]) {
    this.grid = grid;
    this.H = grid.length;
    this.W = grid[0].length;
    let count = 0;
    for (let r = 0; r < this.H; r++) {
      for (let c = 0; c < this.W; c++) {
        if (grid[r][c] !== '#') count++;
      }
    }
    this.totalTraces = count;
  }

  private hIdx(r: number, c: number): number {
    return r * (this.W + 1) + c;
  }

  private vIdx(r: number, c: number): number {
    return r * this.W + c;
  }

  private cellIdx(r: number, c: number): number {
    return r * this.W + c;
  }

  private createInitialState(): SolverState {
    const { H, W } = this;
    const hEdge = new Int8Array(H * (W + 1)).fill(UNKNOWN);
    const vEdge = new Int8Array((H + 1) * W).fill(UNKNOWN);
    const otherEnd = new Int32Array(H * W);
    const compSize = new Int32Array(H * W);

    for (let i = 0; i < H * W; i++) {
      otherEnd[i] = i;
      compSize[i] = 1;
    }

    for (let r = 0; r < H; r++) {
      hEdge[this.hIdx(r, 0)] = DISCONNECTED;
      hEdge[this.hIdx(r, W)] = DISCONNECTED;
    }
    for (let c = 0; c < W; c++) {
      vEdge[this.vIdx(0, c)] = DISCONNECTED;
      vEdge[this.vIdx(H, c)] = DISCONNECTED;
    }

    const state: SolverState = { hEdge, vEdge, otherEnd, compSize, closedLoops: 0 };

    // Initialiseer bekende tegels en obstakels
    for (let r = 0; r < H; r++) {
      for (let c = 0; c < W; c++) {
        const ch = this.grid[r][c];
        if (ch === '.') continue;
        const [n, s, w, e] = TILE_EDGES[ch];
        this.setVEdge(state, r, c, n, null, false);
        this.setVEdge(state, r + 1, c, s, null, false);
        this.setHEdge(state, r, c, w, null, false);
        this.setHEdge(state, r, c + 1, e, null, false);
      }
    }

    return state;
  }

  private setHEdge(
    state: SolverState,
    r: number,
    c: number,
    val: EdgeState,
    queue: number[] | null,
    enforceSingleLoop: boolean
  ): boolean {
    const idx = this.hIdx(r, c);
    const cur = state.hEdge[idx];
    if (cur === val) return true;
    if (cur !== UNKNOWN) return false;

    state.hEdge[idx] = val;

    if (queue) {
      if (c > 0 && this.grid[r][c - 1] !== '#') queue.push(this.cellIdx(r, c - 1));
      if (c < this.W && this.grid[r][c] !== '#') queue.push(this.cellIdx(r, c));
    }

    if (val === CONNECTED) {
      return this.connectCells(state, this.cellIdx(r, c - 1), this.cellIdx(r, c), queue, enforceSingleLoop);
    }
    return true;
  }

  private setVEdge(
    state: SolverState,
    r: number,
    c: number,
    val: EdgeState,
    queue: number[] | null,
    enforceSingleLoop: boolean
  ): boolean {
    const idx = this.vIdx(r, c);
    const cur = state.vEdge[idx];
    if (cur === val) return true;
    if (cur !== UNKNOWN) return false;

    state.vEdge[idx] = val;

    if (queue) {
      if (r > 0 && this.grid[r - 1][c] !== '#') queue.push(this.cellIdx(r - 1, c));
      if (r < this.H && this.grid[r][c] !== '#') queue.push(this.cellIdx(r, c));
    }

    if (val === CONNECTED) {
      return this.connectCells(state, this.cellIdx(r - 1, c), this.cellIdx(r, c), queue, enforceSingleLoop);
    }
    return true;
  }

  private connectCells(
    state: SolverState,
    u: number,
    v: number,
    queue: number[] | null,
    enforceSingleLoop: boolean
  ): boolean {
    const endU = state.otherEnd[u];
    const endV = state.otherEnd[v];

    if (endU === v) {
      // Lus gesloten
      const size = state.compSize[u];
      if (enforceSingleLoop && size < this.totalTraces) {
        return false; // Voortijdige kleine lus
      }
      state.closedLoops++;
      return true;
    }

    const newSize = state.compSize[endU] + state.compSize[endV];
    state.otherEnd[endU] = endV;
    state.otherEnd[endV] = endU;
    state.compSize[endU] = newSize;
    state.compSize[endV] = newSize;

    // Subtour-eliminatie: als de twee nieuwe uiteinden buren zijn en de keten nog niet compleet is,
    // mag de rand ertussen niet verbonden worden.
    if (enforceSingleLoop && newSize < this.totalTraces) {
      const r1 = Math.floor(endU / this.W);
      const c1 = endU % this.W;
      const r2 = Math.floor(endV / this.W);
      const c2 = endV % this.W;

      if (r1 === r2 && Math.abs(c1 - c2) === 1) {
        const cMax = Math.max(c1, c2);
        if (state.hEdge[this.hIdx(r1, cMax)] === UNKNOWN) {
          if (!this.setHEdge(state, r1, cMax, DISCONNECTED, queue, true)) return false;
        }
      } else if (c1 === c2 && Math.abs(r1 - r2) === 1) {
        const rMax = Math.max(r1, r2);
        if (state.vEdge[this.vIdx(rMax, c1)] === UNKNOWN) {
          if (!this.setVEdge(state, rMax, c1, DISCONNECTED, queue, true)) return false;
        }
      }
    }

    return true;
  }

  private propagate(state: SolverState, initialQueue: number[], enforceSingleLoop: boolean): boolean {
    const queue = [...initialQueue];
    let head = 0;

    while (head < queue.length) {
      const idx = queue[head++];
      const r = Math.floor(idx / this.W);
      const c = idx % this.W;
      if (this.grid[r][c] === '#') continue;

      const n = state.vEdge[this.vIdx(r, c)];
      const s = state.vEdge[this.vIdx(r + 1, c)];
      const w = state.hEdge[this.hIdx(r, c)];
      const e = state.hEdge[this.hIdx(r, c + 1)];

      let connected = 0;
      let unknown = 0;
      if (n === CONNECTED) connected++; else if (n === UNKNOWN) unknown++;
      if (s === CONNECTED) connected++; else if (s === UNKNOWN) unknown++;
      if (w === CONNECTED) connected++; else if (w === UNKNOWN) unknown++;
      if (e === CONNECTED) connected++; else if (e === UNKNOWN) unknown++;

      if (connected > 2 || connected + unknown < 2) return false;
      if (unknown === 0) continue;

      let fill: EdgeState | null = null;
      if (connected === 2) fill = DISCONNECTED;
      else if (connected + unknown === 2) fill = CONNECTED;

      if (fill !== null) {
        if (n === UNKNOWN && !this.setVEdge(state, r, c, fill, queue, enforceSingleLoop)) return false;
        if (s === UNKNOWN && !this.setVEdge(state, r + 1, c, fill, queue, enforceSingleLoop)) return false;
        if (w === UNKNOWN && !this.setHEdge(state, r, c, fill, queue, enforceSingleLoop)) return false;
        if (e === UNKNOWN && !this.setHEdge(state, r, c + 1, fill, queue, enforceSingleLoop)) return false;
      }
    }

    return true;
  }

  private backtrack(state: SolverState): SolverState | null {
    // Kies een onbekende rand (voorkeur voor rand aan cel met al 1 verbinding)
    let bestEdge: { isH: boolean; r: number; c: number } | null = null;

    outer: for (let r = 0; r < this.H; r++) {
      for (let c = 0; c < this.W; c++) {
        if (this.grid[r][c] === '#') continue;
        const n = state.vEdge[this.vIdx(r, c)];
        const s = state.vEdge[this.vIdx(r + 1, c)];
        const w = state.hEdge[this.hIdx(r, c)];
        const e = state.hEdge[this.hIdx(r, c + 1)];

        const conn =
          (n === CONNECTED ? 1 : 0) +
          (s === CONNECTED ? 1 : 0) +
          (w === CONNECTED ? 1 : 0) +
          (e === CONNECTED ? 1 : 0);

        if (n === UNKNOWN || s === UNKNOWN || w === UNKNOWN || e === UNKNOWN) {
          const candidate =
            e === UNKNOWN ? { isH: true, r, c: c + 1 } :
            s === UNKNOWN ? { isH: false, r: r + 1, c } :
            w === UNKNOWN ? { isH: true, r, c } :
            { isH: false, r, c };

          if (conn === 1) {
            bestEdge = candidate;
            break outer;
          }
          if (!bestEdge) bestEdge = candidate;
        }
      }
    }

    if (!bestEdge) {
      return state.closedLoops === 1 ? state : null;
    }

    for (const choice of [CONNECTED, DISCONNECTED] as EdgeState[]) {
      const next = cloneState(state);
      const q: number[] = [];
      const ok = bestEdge.isH
        ? this.setHEdge(next, bestEdge.r, bestEdge.c, choice, q, true)
        : this.setVEdge(next, bestEdge.r, bestEdge.c, choice, q, true);

      if (ok && this.propagate(next, q, true)) {
        const res = this.backtrack(next);
        if (res) return res;
      }
    }

    return null;
  }

  public calculatePrintTime(state: SolverState): bigint {
    let total = 0n;
    for (let r = 0; r < this.H; r++) {
      for (let c = 0; c < this.W; c++) {
        if (this.grid[r][c] === '#') continue;
        const tile = edgesToTile(
          state.vEdge[this.vIdx(r, c)] as EdgeState,
          state.vEdge[this.vIdx(r + 1, c)] as EdgeState,
          state.hEdge[this.hIdx(r, c)] as EdgeState,
          state.hEdge[this.hIdx(r, c + 1)] as EdgeState
        );
        if (tile !== null) {
          const positionFactor = 1n + BigInt(r) + 1000n * BigInt(c);
          total += BASE_PRINT_TIME[tile] * positionFactor;
        }
      }
    }
    return total;
  }

  public solve(): { part1: bigint; part2: bigint } {
    const state = this.createInitialState();
    const allCells: number[] = [];
    for (let i = 0; i < this.H * this.W; i++) allCells.push(i);

    // Deel 1: alleen graad-2 propagatie
    this.propagate(state, allCells, false);
    const part1 = this.calculatePrintTime(state);

    // Deel 2: subtour-eliminatie + backtracking voor 1 gesloten lus
    const part2State = cloneState(state);
    const solved = this.backtrack(part2State);
    if (!solved) {
      throw new Error('Geen geldige gesloten lus gevonden voor Deel 2');
    }
    const part2 = this.calculatePrintTime(solved);

    return { part1, part2 };
  }
}

const inputPath = path.resolve('./src/days/day09/input.txt');
const grid = fs
  .readFileSync(inputPath, 'utf-8')
  .trim()
  .split(/\r?\n/)
  .map((line) => line.trim());

const solver = new ParlorSolver(grid);
const { part1, part2 } = solver.solve();

console.log('Part 1:', part1.toString());
console.log('Part 2:', part2.toString());