import * as fs from "fs";
import * as path from "path";

// Richtingen: 0 = Noord, 1 = Oost, 2 = Zuid, 3 = West
const enum Dir {
  N = 0,
  E = 1,
  S = 2,
  W = 3,
}

type DistMatrix = number[][]; // 4x4 matrix met kortste afstanden tussen de 4 deuren

interface RoomDef {
  name: string;
  recursiveGrid: string[];
  mundaneGrid: string[];
}

const OPPOSITE: Record<Dir, Dir> = {
  [Dir.N]: Dir.S,
  [Dir.E]: Dir.W,
  [Dir.S]: Dir.N,
  [Dir.W]: Dir.E,
};

const DR = [-1, 0, 1, 0];
const DC = [0, 1, 0, -1];

function parseInput(raw: string): Map<string, RoomDef> {
  const rooms = new Map<string, RoomDef>();
  const blocks = raw.replace(/\r\n/g, "\n").trim().split(/\n(?=Room ")/);

  for (const block of blocks) {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    const headerMatch = lines[0].match(/^Room "(.)":$/);
    if (!headerMatch) continue;
    const name = headerMatch[1];

    // De eerste helft van de overige regels is de recursieve grid, de tweede helft de mundane grid
    const gridLines = lines.slice(1);
    const half = gridLines.length / 2;
    const recursiveGrid = gridLines.slice(0, half);
    const mundaneGrid = gridLines.slice(half);

    rooms.set(name, { name, recursiveGrid, mundaneGrid });
  }

  return rooms;
}

/**
 * Niveau 0: Bereken via BFS de 4x4 afstandsmatrix tussen de 4 deuren in mundane mode.
 */
function computeMundaneMatrix(grid: string[]): DistMatrix {
  const size = grid.length;
  const doors: [number, number][] = new Array(4);

  // Zoek de enkele opening op elke buitenrand
  for (let i = 0; i < size; i++) {
    if (grid[0][i] === ".") doors[Dir.N] = [0, i];
    if (grid[i][size - 1] === ".") doors[Dir.E] = [i, size - 1];
    if (grid[size - 1][i] === ".") doors[Dir.S] = [size - 1, i];
    if (grid[i][0] === ".") doors[Dir.W] = [i, 0];
  }

  const matrix: DistMatrix = Array.from({ length: 4 }, () =>
    Array(4).fill(Infinity)
  );

  for (let startDir = 0; startDir < 4; startDir++) {
    const [sr, sc] = doors[startDir];
    const dist = Array.from({ length: size }, () => Array(size).fill(Infinity));
    dist[sr][sc] = 0;
    const queue: [number, number][] = [[sr, sc]];
    let head = 0;

    while (head < queue.length) {
      const [r, c] = queue[head++];
      const d = dist[r][c];

      for (let dir = 0; dir < 4; dir++) {
        const nr = r + DR[dir];
        const nc = c + DC[dir];
        if (
          nr >= 0 &&
          nr < size &&
          nc >= 0 &&
          nc < size &&
          grid[nr][nc] === "." &&
          dist[nr][nc] === Infinity
        ) {
          dist[nr][nc] = d + 1;
          queue.push([nr, nc]);
        }
      }
    }

    for (let endDir = 0; endDir < 4; endDir++) {
      const [er, ec] = doors[endDir];
      matrix[startDir][endDir] = dist[er][ec];
    }
  }

  return matrix;
}

/**
 * Voert Dijkstra uit op het N x N grid van kamers vanaf een verzameling startknopen.
 */
function runGridDijkstra(
  grid: string[],
  prevMatrices: Map<string, DistMatrix>,
  startNodes: Array<{ r: number; c: number; dir: Dir }>
): number[] {
  const N = grid.length;
  const totalNodes = N * N * 4;
  const dist = new Array<number>(totalNodes).fill(Infinity);
  const visited = new Uint8Array(totalNodes);

  const nodeId = (r: number, c: number, dir: Dir) => (r * N + c) * 4 + dir;

  for (const s of startNodes) {
    dist[nodeId(s.r, s.c, s.dir)] = 0;
  }

  // O(V^2) Dijkstra is voor V <= 100 sneller en eenvoudiger dan een binary heap
  for (let iter = 0; iter < totalNodes; iter++) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < totalNodes; i++) {
      if (!visited[i] && dist[i] < best) {
        best = dist[i];
        u = i;
      }
    }
    if (u === -1) break;
    visited[u] = 1;

    const dir = (u & 3) as Dir;
    const cell = u >> 2;
    const r = Math.floor(cell / N);
    const c = cell % N;

    // 1. Interne overgangen binnen dezelfde subkamer
    const roomMatrix = prevMatrices.get(grid[r][c])!;
    for (let nextDir = 0; nextDir < 4; nextDir++) {
      const w = roomMatrix[dir][nextDir];
      if (w < Infinity) {
        const v = nodeId(r, c, nextDir as Dir);
        if (best + w < dist[v]) {
          dist[v] = best + w;
        }
      }
    }

    // 2. Externe overgang (1 stap) naar de aangrenzende subkamer
    const nr = r + DR[dir];
    const nc = c + DC[dir];
    if (nr >= 0 && nr < N && nc >= 0 && nc < N) {
      const v = nodeId(nr, nc, OPPOSITE[dir]);
      if (best + 1 < dist[v]) {
        dist[v] = best + 1;
      }
    }
  }

  return dist;
}

/**
 * Niveau k -> k+1: Bereken de nieuwe 4x4 afstandsmatrix voor een kamer.
 */
function computeRecursiveMatrix(
  grid: string[],
  prevMatrices: Map<string, DistMatrix>
): DistMatrix {
  const N = grid.length;
  const mid = Math.floor(N / 2);

  const ports: Array<{ r: number; c: number; dir: Dir }> = [
    { r: 0, c: mid, dir: Dir.N },
    { r: mid, c: N - 1, dir: Dir.E },
    { r: N - 1, c: mid, dir: Dir.S },
    { r: mid, c: 0, dir: Dir.W },
  ];

  const nodeId = (r: number, c: number, dir: Dir) => (r * N + c) * 4 + dir;
  const matrix: DistMatrix = Array.from({ length: 4 }, () =>
    Array(4).fill(Infinity)
  );

  for (let s = 0; s < 4; s++) {
    const dist = runGridDijkstra(grid, prevMatrices, [ports[s]]);
    for (let e = 0; e < 4; e++) {
      const target = ports[e];
      matrix[s][e] = dist[nodeId(target.r, target.c, target.dir)];
    }
  }

  return matrix;
}

function solve(input: string, expansions = 8): number {
  const rooms = parseInput(input);

  // Niveau 0: mundane mode voor alle kamers
  let currentMatrices = new Map<string, DistMatrix>();
  for (const [name, def] of rooms) {
    currentMatrices.set(name, computeMundaneMatrix(def.mundaneGrid));
  }

  // Niveau 1 t/m expansions (8 expansies -> we bouwen t/m niveau 8 voor alle kamers)
  for (let level = 1; level <= expansions; level++) {
    const nextMatrices = new Map<string, DistMatrix>();
    for (const [name, def] of rooms) {
      nextMatrices.set(
        name,
        computeRecursiveMatrix(def.recursiveGrid, currentMatrices)
      );
    }
    currentMatrices = nextMatrices;
  }

  // Laatste niveau (niveau 9) voor kamer "T":
  // Start op een willekeurige West-deur in kolom 0, eindig op een willekeurige Oost-deur in kolom N-1
  const rootGrid = rooms.get("T")!.recursiveGrid;
  const N = rootGrid.length;
  const startNodes = Array.from({ length: N }, (_, r) => ({
    r,
    c: 0,
    dir: Dir.W,
  }));

  const dist = runGridDijkstra(rootGrid, currentMatrices, startNodes);
  const nodeId = (r: number, c: number, dir: Dir) => (r * N + c) * 4 + dir;

  let minSteps = Infinity;
  for (let r = 0; r < N; r++) {
    const d = dist[nodeId(r, N - 1, Dir.E)];
    if (d < minSteps) minSteps = d;
  }

  return minSteps;
}

// --- Uitvoeren ---
const inputPath = path.resolve("./src/days/day12/input.txt");
const input = fs.readFileSync(inputPath, "utf-8");

console.log("Day 12 - Fewest steps:", solve(input, 8));