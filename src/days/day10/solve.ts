import * as fs from 'fs';
import * as path from 'path';

const DIRS = [
  [-1, 0], // Up
  [1, 0],  // Down
  [0, -1], // Left
  [0, 1],  // Right
] as const;

const INF = 0x3fffffff;

interface Region {
  grid: string[];
  rows: number;
  cols: number;
  robots: [number, number][];
  shelters: [number, number][];
}

function parseInput(filePath: string): Region[] {
  const raw = fs.readFileSync(filePath, 'utf-8').trim();
  const blocks = raw.split(/\r?\n\r?\n/);

  return blocks.map((block) => {
    const grid = block.split(/\r?\n/).filter((l) => l.length > 0);
    const rows = grid.length;
    const cols = grid[0].length;
    const robots: [number, number][] = [];
    const shelters: [number, number][] = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c] === '@') robots.push([r, c]);
        if (grid[r][c] === 'S') shelters.push([r, c]);
      }
    }

    return { grid, rows, cols, robots, shelters };
  });
}

function bfsDistances(region: Region, startR: number, startC: number): Int32Array {
  const { grid, rows, cols } = region;
  const dist = new Int32Array(rows * cols).fill(-1);
  const queue = new Int32Array(rows * cols);
  let head = 0;
  let tail = 0;

  const startIdx = startR * cols + startC;
  dist[startIdx] = 0;
  queue[tail++] = startIdx;

  while (head < tail) {
    const curr = queue[head++];
    const r = Math.floor(curr / cols);
    const c = curr % cols;
    const d = dist[curr] + 1;

    for (const [dr, dc] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] !== '#') {
        const nIdx = nr * cols + nc;
        if (dist[nIdx] === -1) {
          dist[nIdx] = d;
          queue[tail++] = nIdx;
        }
      }
    }
  }
  return dist;
}

/**
 * Part 1: Minimum totale instructies (individuele robots).
 * Gebruikt bitmask DP voor exacte minimum-weight bipartite matching.
 */
function solveRegionPart1(region: Region): number {
  const k = region.robots.length;
  const m = region.shelters.length;
  const cost: number[][] = Array.from({ length: k }, () => Array(m).fill(INF));

  for (let i = 0; i < k; i++) {
    const [rr, rc] = region.robots[i];
    const dist = bfsDistances(region, rr, rc);
    for (let j = 0; j < m; j++) {
      const [sr, sc] = region.shelters[j];
      const d = dist[sr * region.cols + sc];
      if (d !== -1) cost[i][j] = d;
    }
  }

  // Bitmask DP: dp[mask] = min kosten om eerste popcount(mask) robots aan shelters in mask te koppelen
  const totalMasks = 1 << m;
  const dp = new Int32Array(totalMasks).fill(INF);
  dp[0] = 0;

  for (let mask = 0; mask < totalMasks; mask++) {
    if (dp[mask] === INF) continue;
    // Tel aantal gezette bits (welke robot we nu toewijzen)
    let robotIdx = 0;
    let tmp = mask;
    while (tmp > 0) {
      tmp &= tmp - 1;
      robotIdx++;
    }
    if (robotIdx >= k) continue;

    for (let s = 0; s < m; s++) {
      if ((mask & (1 << s)) === 0 && cost[robotIdx][s] < INF) {
        const nextMask = mask | (1 << s);
        const val = dp[mask] + cost[robotIdx][s];
        if (val < dp[nextMask]) dp[nextMask] = val;
      }
    }
  }

  let best = INF;
  for (let mask = 0; mask < totalMasks; mask++) {
    let bits = 0;
    let tmp = mask;
    while (tmp > 0) {
      tmp &= tmp - 1;
      bits++;
    }
    if (bits === k && dp[mask] < best) best = dp[mask];
  }
  return best;
}

interface SubMaze {
  n: number;
  start: number;
  shelters: number[];
  isShelter: Uint8Array;
  next: Int32Array[];      // next[dir][u] = v
  prev: number[][][];      // prev[dir][v] = lijst van u's waarvoor next[dir][u] === v
  dist1: Int32Array;       // kortste afstand van u naar dichtstbijzijnde shelter
}

/**
 * Bouwt gecomprimeerde deel-doolhoven per robot als ze in disjuncte componenten zitten.
 * Retourneert null als twee robots dezelfde component delen.
 */
function buildDisjointSubMazes(region: Region): SubMaze[] | null {
  const { grid, rows, cols, robots } = region;
  const owner = new Int32Array(rows * cols).fill(-1);
  const subMazes: SubMaze[] = [];

  for (let i = 0; i < robots.length; i++) {
    const [sr, sc] = robots[i];
    const dist = bfsDistances(region, sr, sc);
    const globalToLocal = new Int32Array(rows * cols).fill(-1);
    const localToGlobal: number[] = [];

    for (let idx = 0; idx < rows * cols; idx++) {
      if (dist[idx] !== -1) {
        if (owner[idx] !== -1) return null; // Robots delen een component
        owner[idx] = i;
        globalToLocal[idx] = localToGlobal.length;
        localToGlobal.push(idx);
      }
    }

    const n = localToGlobal.length;
    const start = globalToLocal[sr * cols + sc];
    const shelters: number[] = [];
    const isShelter = new Uint8Array(n);

    for (let u = 0; u < n; u++) {
      const gIdx = localToGlobal[u];
      const r = Math.floor(gIdx / cols);
      const c = gIdx % cols;
      if (grid[r][c] === 'S') {
        shelters.push(u);
        isShelter[u] = 1;
      }
    }

    const next: Int32Array[] = Array.from({ length: 4 }, () => new Int32Array(n));
    const prev: number[][][] = Array.from({ length: 4 }, () =>
      Array.from({ length: n }, () => [])
    );

    for (let u = 0; u < n; u++) {
      const gIdx = localToGlobal[u];
      const r = Math.floor(gIdx / cols);
      const c = gIdx % cols;

      for (let d = 0; d < 4; d++) {
        const nr = r + DIRS[d][0];
        const nc = c + DIRS[d][1];
        let v = u;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] !== '#') {
          v = globalToLocal[nr * cols + nc];
        }
        next[d][u] = v;
        prev[d][v].push(u);
      }
    }

    // Achterwaartse BFS voor exacte 1-robot afstand tot shelter
    const dist1 = new Int32Array(n).fill(INF);
    const q = new Int32Array(n);
    let head = 0;
    let tail = 0;
    for (const s of shelters) {
      dist1[s] = 0;
      q[tail++] = s;
    }
    while (head < tail) {
      const v = q[head++];
      const nd = dist1[v] + 1;
      for (let d = 0; d < 4; d++) {
        for (const u of prev[d][v]) {
          if (dist1[u] === INF) {
            dist1[u] = nd;
            q[tail++] = u;
          }
        }
      }
    }

    subMazes.push({ n, start, shelters, isShelter, next, prev, dist1 });
  }

  return subMazes;
}

/**
 * Precomputatie van exacte 2-robot broadcast afstanden (Pairwise Pattern Database)
 * via achterwaartse BFS vanuit (shelter_i, shelter_j).
 */
function computePairwiseDist(a: SubMaze, b: SubMaze): Int32Array | null {
  const total = a.n * b.n;
  if (total > 150_000) return null; // Veiligheidsgrens voor geheugen

  const dist = new Int32Array(total).fill(INF);
  const q = new Int32Array(total);
  let head = 0;
  let tail = 0;

  for (const sa of a.shelters) {
    for (const sb of b.shelters) {
      const idx = sa * b.n + sb;
      if (dist[idx] === INF) {
        dist[idx] = 0;
        q[tail++] = idx;
      }
    }
  }

  while (head < tail) {
    const curr = q[head++];
    const va = Math.floor(curr / b.n);
    const vb = curr % b.n;
    const nd = dist[curr] + 1;

    for (let d = 0; d < 4; d++) {
      const prevA = a.prev[d][va];
      const prevB = b.prev[d][vb];
      for (let ia = 0; ia < prevA.length; ia++) {
        const ua = prevA[ia];
        const base = ua * b.n;
        for (let ib = 0; ib < prevB.length; ib++) {
          const idx = base + prevB[ib];
          if (dist[idx] === INF) {
            dist[idx] = nd;
            q[tail++] = idx;
          }
        }
      }
    }
  }

  return dist;
}

/**
 * Part 2 (Disjuncte componenten): A* met Pairwise PDB + Bucket Queue.
 */
function solveDisjointPart2(subMazes: SubMaze[]): number {
  const k = subMazes.length;
  if (k === 1) return subMazes[0].dist1[subMazes[0].start];

  // Pairwise Pattern Database bouwen
  const pairDist: (Int32Array | null)[][] = Array.from({ length: k }, () =>
    Array(k).fill(null)
  );
  for (let i = 0; i < k; i++) {
    for (let j = i + 1; j < k; j++) {
      pairDist[i][j] = computePairwiseDist(subMazes[i], subMazes[j]);
    }
  }

  // Mixed-radix multipliers voor snelle state-packing in een JS number
  const mult = new Float64Array(k);
  let totalStates = 1;
  for (let i = k - 1; i >= 0; i--) {
    mult[i] = totalStates;
    totalStates *= subMazes[i].n;
  }
  const useNumericKey = totalStates <= Number.MAX_SAFE_INTEGER;

  const pack = (pos: Int32Array): number | string => {
    if (useNumericKey) {
      let key = 0;
      for (let i = 0; i < k; i++) key += pos[i] * mult[i];
      return key;
    }
    return pos.join(',');
  };

  const unpack = (key: number | string, out: Int32Array): void => {
    if (typeof key === 'number') {
      let rem = key;
      for (let i = 0; i < k; i++) {
        const m = mult[i];
        const val = Math.floor(rem / m);
        out[i] = val;
        rem -= val * m;
      }
    } else {
      const parts = key.split(',');
      for (let i = 0; i < k; i++) out[i] = Number(parts[i]);
    }
  };

  const heuristic = (pos: Int32Array): number => {
    let h = 0;
    for (let i = 0; i < k; i++) {
      const d1 = subMazes[i].dist1[pos[i]];
      if (d1 === INF) return INF;
      if (d1 > h) h = d1;
    }
    for (let i = 0; i < k; i++) {
      for (let j = i + 1; j < k; j++) {
        const pd = pairDist[i][j];
        if (pd !== null) {
          const d2 = pd[pos[i] * subMazes[j].n + pos[j]];
          if (d2 === INF) return INF;
          if (d2 > h) h = d2;
        }
      }
    }
    return h;
  };

  const startPos = new Int32Array(k);
  for (let i = 0; i < k; i++) startPos[i] = subMazes[i].start;

  const startKey = pack(startPos);
  const startH = heuristic(startPos);
  if (startH === INF) throw new Error('Geen oplossing mogelijk in broadcast mode.');

  // Bucket Queue (Dial's algorithm) voor O(1) A*
  const buckets: (number | string)[][] = [];
  const pushBucket = (f: number, key: number | string) => {
    if (!buckets[f]) buckets[f] = [];
    buckets[f].push(key);
  };

  const gScore = new Map<number | string, number>();
  gScore.set(startKey, 0);
  pushBucket(startH, startKey);

  const currPos = new Int32Array(k);
  const nextPos = new Int32Array(k);
  let currF = startH;

  while (currF < buckets.length) {
    const bucket = buckets[currF];
    if (!bucket || bucket.length === 0) {
      currF++;
      continue;
    }

    const key = bucket.pop()!;
    const g = gScore.get(key)!;
    unpack(key, currPos);

    // Check doeltoestand
    let allInShelter = true;
    for (let i = 0; i < k; i++) {
      if (!subMazes[i].isShelter[currPos[i]]) {
        allInShelter = false;
        break;
      }
    }
    if (allInShelter) return g;

    // Verouderde entry in bucket overslaan
    const hCurr = heuristic(currPos);
    if (g + hCurr > currF) continue;

    const nextG = g + 1;

    for (let d = 0; d < 4; d++) {
      let moved = false;
      for (let i = 0; i < k; i++) {
        const np = subMazes[i].next[d][currPos[i]];
        nextPos[i] = np;
        if (np !== currPos[i]) moved = true;
      }
      if (!moved) continue;

      const nextKey = pack(nextPos);
      const prevG = gScore.get(nextKey);
      if (prevG === undefined || nextG < prevG) {
        const h = heuristic(nextPos);
        if (h === INF) continue;
        gScore.set(nextKey, nextG);
        pushBucket(nextG + h, nextKey);
      }
    }
  }

  throw new Error('Geen pad gevonden in Part 2.');
}

/**
 * Fallback voor Part 2 als robots een verbonden component delen (inclusief botsingen).
 */
function solveSharedPart2(region: Region): number {
  const { grid, rows, cols, robots, shelters } = region;
  const k = robots.length;
  const isShelter = new Uint8Array(rows * cols);
  for (const [sr, sc] of shelters) isShelter[sr * cols + sc] = 1;

  // Multi-source BFS vanaf alle shelters voor 1-robot heuristiek
  const distToShelter = new Int32Array(rows * cols).fill(INF);
  const q = new Int32Array(rows * cols);
  let head = 0;
  let tail = 0;
  for (const [sr, sc] of shelters) {
    const idx = sr * cols + sc;
    distToShelter[idx] = 0;
    q[tail++] = idx;
  }
  while (head < tail) {
    const curr = q[head++];
    const r = Math.floor(curr / cols);
    const c = curr % cols;
    for (const [dr, dc] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] !== '#') {
        const nIdx = nr * cols + nc;
        if (distToShelter[nIdx] === INF) {
          distToShelter[nIdx] = distToShelter[curr] + 1;
          q[tail++] = nIdx;
        }
      }
    }
  }

  const startPos = robots.map(([r, c]) => r * cols + c).sort((a, b) => a - b);
  const startKey = startPos.join(',');

  const heuristic = (pos: number[]): number => {
    let h = 0;
    for (let i = 0; i < k; i++) {
      if (distToShelter[pos[i]] > h) h = distToShelter[pos[i]];
    }
    return h;
  };

  const buckets: string[][] = [];
  const gScore = new Map<string, number>();
  const startH = heuristic(startPos);
  gScore.set(startKey, 0);
  buckets[startH] = [startKey];

  let currF = startH;
  while (currF < buckets.length) {
    const bucket = buckets[currF];
    if (!bucket || bucket.length === 0) {
      currF++;
      continue;
    }
    const key = bucket.pop()!;
    const g = gScore.get(key)!;
    const pos = key.split(',').map(Number);

    if (pos.every((p) => isShelter[p] === 1)) return g;
    if (g + heuristic(pos) > currF) continue;

    for (const [dr, dc] of DIRS) {
      const occupied = new Set(pos);
      const nextPos = [...pos];
      // Sorteer in bewegingsrichting zodat robots in een rij elkaar niet onnodig blokkeren
      const order = Array.from({ length: k }, (_, i) => i).sort((a, b) => {
        const ra = Math.floor(pos[a] / cols), ca = pos[a] % cols;
        const rb = Math.floor(pos[b] / cols), cb = pos[b] % cols;
        return (rb - ra) * dr + (cb - ca) * dc;
      });

      let moved = false;
      for (const idx of order) {
        const r = Math.floor(pos[idx] / cols);
        const c = pos[idx] % cols;
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] !== '#') {
          const target = nr * cols + nc;
          if (!occupied.has(target)) {
            occupied.delete(pos[idx]);
            occupied.add(target);
            nextPos[idx] = target;
            moved = true;
          }
        }
      }
      if (!moved) continue;

      nextPos.sort((a, b) => a - b);
      const nextKey = nextPos.join(',');
      const nextG = g + 1;
      const prevG = gScore.get(nextKey);
      if (prevG === undefined || nextG < prevG) {
        gScore.set(nextKey, nextG);
        const f = nextG + heuristic(nextPos);
        if (!buckets[f]) buckets[f] = [];
        buckets[f].push(nextKey);
      }
    }
  }

  throw new Error('Geen pad gevonden in Part 2 (shared).');
}

function solveRegionPart2(region: Region): number {
  const subMazes = buildDisjointSubMazes(region);
  if (subMazes !== null) {
    return solveDisjointPart2(subMazes);
  }
  return solveSharedPart2(region);
}

function main() {
  const inputPath = path.resolve('./src/days/day10/input.txt');
  const regions = parseInput(inputPath);

  let part1Product = 1n;
  let part2Product = 1n;

  for (let i = 0; i < regions.length; i++) {
    const p1 = solveRegionPart1(regions[i]);
    const p2 = solveRegionPart2(regions[i]);
    part1Product *= BigInt(p1);
    part2Product *= BigInt(p2);
  }

  console.log(`Part 1: ${part1Product.toString()}`);
  console.log(`Part 2: ${part2Product.toString()}`);
}

main();