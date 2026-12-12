/* 
// ./src/days/day07/solve.ts
import { readFileSync } from 'fs';

interface LocationDef {
  type: 'absolute' | 'offset' | 'between';
  x?: number;
  y?: number;
  dx?: number;
  dy?: number;
  fromName?: string;
  name1?: string;
  name2?: string;
}

const cache = new Map<string, { x: number; y: number }>();

function parseOffset(offsetStr: string): [number, number] {
  const parts = offsetStr.split(',').map(s => s.trim());
  const dx = parseInt(parts[0].replace('+', ''));
  const dy = parseInt(parts[1].replace('+', ''));
  return [dx, dy];
}

function getCoordinates(name: string): { x: number; y: number } | null {
  if (cache.has(name)) {
    return cache.get(name)!;
  }
  
  const line = inputLines.find(l => l.trim().startsWith(name + ' ') || l.trim() === name);
  if (!line) return null;
  
  const trimmed = line.trim();
  
  // X is at x,y
  if (trimmed.includes(' is at ')) {
    const [, coords] = trimmed.split(' is at ').map(s => s.trim());
    const [x, y] = coords.split(',').map(Number);
    const result = { x, y };
    cache.set(name, result);
    return result;
  }
  
  // X is between Y and Z
  if (trimmed.includes(' is between ')) {
    const [left, right] = trimmed.split(' is between ').map(s => s.trim());
    const name1 = right.split(' and ')[0].trim();
    const name2 = right.split(' and ')[1].trim();
    
    const coord1 = getCoordinates(name1);
    const coord2 = getCoordinates(name2);
    
    if (coord1 && coord2) {
      const result = {
        x: Math.round((coord1.x + coord2.x) / 2),
        y: Math.round((coord1.y + coord2.y) / 2)
      };
      cache.set(name, result);
      return result;
    }
  }
  
  // X is +dx,+dy from Y or X is -dx,-dy from Y
  if (trimmed.includes(' is ') && trimmed.includes(' from ')) {
    const [left, right] = trimmed.split(' is ').map(s => s.trim());
    const name2 = right.split(' from ')[1].trim();
    const offsetStr = right.split(' from ')[0].trim();
    
    const [dx, dy] = parseOffset(offsetStr);
    const coord2 = getCoordinates(name2);
    
    if (coord2) {
      const result = {
        x: coord2.x + dx,
        y: coord2.y + dy
      };
      cache.set(name, result);
      return result;
    }
  }
  
  return null;
}

const input = readFileSync('./src/days/day07/input.txt', 'utf-8');
const inputLines = input.trim().split('\n');

const shovelCoords = getCoordinates('SHOVEL');
if (shovelCoords) {
  console.log(`${shovelCoords.x},${shovelCoords.y}`);
} else {
  console.error('Could not determine SHOVEL coordinates');
}
*/
import * as fs from 'fs';
import * as path from 'path';

interface Point {
  x: number;
  y: number;
}

interface Equation {
  terms: Map<string, number>;
  rhsX: number;
  rhsY: number;
}

const ABSOLUTE_REGEX = /^([A-Z]+) is at ([+-]?\d+),([+-]?\d+)$/;
const OFFSET_REGEX = /^([A-Z]+) is ([+-]?\d+),([+-]?\d+) from ([A-Z]+)$/;
const MIDPOINT_REGEX = /^([A-Z]+) is between ([A-Z]+) and ([A-Z]+)$/;

function addTerm(terms: Map<string, number>, name: string, coeff: number): void {
  const next = (terms.get(name) ?? 0) + coeff;
  if (next === 0) terms.delete(name);
  else terms.set(name, next);
}

function parseEquations(rawInput: string): Equation[] {
  const equations: Equation[] = [];

  for (const rawLine of rawInput.trim().split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    let match = line.match(ABSOLUTE_REGEX);
    if (match) {
      const terms = new Map<string, number>();
      addTerm(terms, match[1], 1);
      equations.push({ terms, rhsX: Number(match[2]), rhsY: Number(match[3]) });
      continue;
    }

    match = line.match(OFFSET_REGEX);
    if (match) {
      const terms = new Map<string, number>();
      addTerm(terms, match[1], 1);
      addTerm(terms, match[4], -1);
      equations.push({ terms, rhsX: Number(match[2]), rhsY: Number(match[3]) });
      continue;
    }

    match = line.match(MIDPOINT_REGEX);
    if (match) {
      const terms = new Map<string, number>();
      addTerm(terms, match[1], 2);
      addTerm(terms, match[2], -1);
      addTerm(terms, match[3], -1);
      equations.push({ terms, rhsX: 0, rhsY: 0 });
      continue;
    }

    throw new Error(`Onbekend instructieformaat: "${line}"`);
  }

  return equations;
}

function solveLinearSystem(equations: Equation[]): Map<string, Point> {
  const resolved = new Map<string, Point>();
  const varToEqs = new Map<string, number[]>();

  const eqs = equations.map((eq, idx) => {
    for (const v of eq.terms.keys()) {
      if (!varToEqs.has(v)) varToEqs.set(v, []);
      varToEqs.get(v)!.push(idx);
    }
    return {
      terms: new Map(eq.terms),
      rhsX: eq.rhsX,
      rhsY: eq.rhsY,
    };
  });

  // Stap 1: Constraint propagation
  const queue: number[] = [];
  for (let i = 0; i < eqs.length; i++) {
    if (eqs[i].terms.size === 1) queue.push(i);
  }

  while (queue.length > 0) {
    const idx = queue.pop()!;
    const eq = eqs[idx];
    if (eq.terms.size !== 1) continue;

    const [varName, coeff] = eq.terms.entries().next().value as [string, number];
    const pt: Point = { x: eq.rhsX / coeff, y: eq.rhsY / coeff };
    resolved.set(varName, pt);

    for (const otherIdx of varToEqs.get(varName) ?? []) {
      const other = eqs[otherIdx];
      const c = other.terms.get(varName);
      if (c === undefined) continue;

      other.terms.delete(varName);
      other.rhsX -= c * pt.x;
      other.rhsY -= c * pt.y;

      if (other.terms.size === 1) {
        queue.push(otherIdx);
      }
    }
  }

  // Stap 2: Gauss-Jordan (RREF) op overgebleven componenten
  const remainingEqs = eqs.filter((eq) => eq.terms.size > 1);
  if (remainingEqs.length > 0) {
    const adj = new Map<string, Set<number>>();
    remainingEqs.forEach((eq, i) => {
      for (const v of eq.terms.keys()) {
        if (!adj.has(v)) adj.set(v, new Set());
        adj.get(v)!.add(i);
      }
    });

    const visitedVars = new Set<string>();
    for (const startVar of adj.keys()) {
      if (visitedVars.has(startVar)) continue;

      const compVars: string[] = [];
      const compEqIndices = new Set<number>();
      const stack = [startVar];
      visitedVars.add(startVar);

      while (stack.length > 0) {
        const v = stack.pop()!;
        compVars.push(v);
        for (const eqIdx of adj.get(v) ?? []) {
          compEqIndices.add(eqIdx);
          for (const nextVar of remainingEqs[eqIdx].terms.keys()) {
            if (!visitedVars.has(nextVar)) {
              visitedVars.add(nextVar);
              stack.push(nextVar);
            }
          }
        }
      }

      const varIndex = new Map(compVars.map((v, i) => [v, i]));
      const m = compEqIndices.size;
      const n = compVars.length;
      const mat: number[][] = [];

      for (const eqIdx of compEqIndices) {
        const eq = remainingEqs[eqIdx];
        const row = new Array(n + 2).fill(0);
        for (const [v, c] of eq.terms.entries()) {
          row[varIndex.get(v)!] = c;
        }
        row[n] = eq.rhsX;
        row[n + 1] = eq.rhsY;
        mat.push(row);
      }

      let pivotRow = 0;
      for (let col = 0; col < n && pivotRow < m; col++) {
        let maxRow = pivotRow;
        for (let r = pivotRow + 1; r < m; r++) {
          if (Math.abs(mat[r][col]) > Math.abs(mat[maxRow][col])) maxRow = r;
        }
        if (Math.abs(mat[maxRow][col]) < 1e-9) continue;

        [mat[pivotRow], mat[maxRow]] = [mat[maxRow], mat[pivotRow]];
        const div = mat[pivotRow][col];
        for (let c = col; c < n + 2; c++) mat[pivotRow][c] /= div;

        for (let r = 0; r < m; r++) {
          if (r === pivotRow) continue;
          const factor = mat[r][col];
          if (Math.abs(factor) < 1e-12) continue;
          for (let c = col; c < n + 2; c++) {
            mat[r][c] -= factor * mat[pivotRow][c];
          }
        }
        pivotRow++;
      }

      for (let r = 0; r < m; r++) {
        let nonZeroCol = -1;
        let count = 0;
        for (let c = 0; c < n; c++) {
          if (Math.abs(mat[r][c]) > 1e-9) {
            nonZeroCol = c;
            count++;
            if (count > 1) break;
          }
        }
        if (count === 1 && nonZeroCol !== -1) {
          resolved.set(compVars[nonZeroCol], {
            x: Math.round((mat[r][n] / mat[r][nonZeroCol]) * 1e6) / 1e6,
            y: Math.round((mat[r][n + 1] / mat[r][nonZeroCol]) * 1e6) / 1e6,
          });
        }
      }
    }
  }

  return resolved;
}

function renderAsciiPlot(points: Point[], width = 80, height = 40): string {
  if (points.length === 0) return '(geen punten)';

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const grid = Array.from({ length: height }, () => Array(width).fill(' '));
  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;

  for (const p of points) {
    const col = Math.min(width - 1, Math.floor(((p.x - minX) / spanX) * (width - 1)));
    const row = Math.min(height - 1, Math.floor(((p.y - minY) / spanY) * (height - 1)));
    grid[row][col] = '#';
  }

  return (
    `Bounds: x=[${minX} .. ${maxX}], y=[${minY} .. ${maxY}]\n` +
    grid.map((r) => r.join('')).join('\n')
  );
}

function inspectRootsWithoutShovel(rawInput: string, resolved: Map<string, Point>): void {
  const lhsNames = new Set<string>();
  const rhsNames = new Set<string>();

  for (const rawLine of rawInput.trim().split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    let m = line.match(ABSOLUTE_REGEX);
    if (m) {
      lhsNames.add(m[1]);
      continue;
    }
    m = line.match(OFFSET_REGEX);
    if (m) {
      lhsNames.add(m[1]);
      rhsNames.add(m[4]);
      continue;
    }
    m = line.match(MIDPOINT_REGEX);
    if (m) {
      lhsNames.add(m[1]);
      rhsNames.add(m[2]);
      rhsNames.add(m[3]);
      continue;
    }
  }

  const rootPoints = Array.from(lhsNames)
    .filter((name) => !rhsNames.has(name) && name !== 'SHOVEL')
    .map((name) => resolved.get(name))
    .filter((p): p is Point => p !== undefined);

  console.log(`\n=== ROOTS zonder SHOVEL (${rootPoints.length} punten) ===`);
  console.log(renderAsciiPlot(rootPoints, 80, 40));

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let sumX = 0, sumY = 0;

  for (const p of rootPoints) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    sumX += p.x;
    sumY += p.y;
  }

  console.log(`Midden bounding box: ${Math.round((minX + maxX) / 2)},${Math.round((minY + maxY) / 2)}`);
  console.log(`Gemiddelde (centroid): ${Math.round(sumX / rootPoints.length)},${Math.round(sumY / rootPoints.length)}`);
}

function inspectClues(rawInput: string, resolved: Map<string, Point>): void {
  // 1. Verzamel ALLE namen uit de input (ook onopgeloste)
  const allNames = new Set<string>();
  for (const match of rawInput.matchAll(/\b[A-Z]+\b/g)) {
    allNames.add(match[0]);
  }

  const withX = Array.from(allNames).filter((n) => n.includes('X'));
  console.log(`\n1. Namen met een 'X' (${withX.length}):`, withX.slice(0, 30));

  const longOrShort = Array.from(allNames).filter((n) => n.length === 1 || n.length >= 6);
  console.log(`   Namen van lengte 1 of >= 6 (${longOrShort.length}):`, longOrShort.slice(0, 30));

  // 2. Dubbele coördinaten
  const coordCounts = new Map<string, string[]>();
  for (const [name, pt] of resolved.entries()) {
    const key = `${pt.x},${pt.y}`;
    if (!coordCounts.has(key)) coordCounts.set(key, []);
    coordCounts.get(key)!.push(name);
  }
  const duplicates = Array.from(coordCounts.entries())
    .filter(([, names]) => names.length > 1)
    .sort((a, b) => b[1].length - a[1].length);
  console.log(`\n2. Dubbele coördinaten (${duplicates.length}):`);
  for (const [coord, names] of duplicates.slice(0, 10)) {
    console.log(`   ${coord} -> ${names.length}x (${names.slice(0, 6).join(', ')})`);
  }

  // 3. Exacte 45-graden diagonalen (x+y en x-y)
  const sumMap = new Map<number, number>();
  const diffMap = new Map<number, number>();
  for (const pt of resolved.values()) {
    const s = Math.round(pt.x + pt.y);
    const d = Math.round(pt.x - pt.y);
    sumMap.set(s, (sumMap.get(s) ?? 0) + 1);
    diffMap.set(d, (diffMap.get(d) ?? 0) + 1);
  }
  const topSums = Array.from(sumMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const topDiffs = Array.from(diffMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
  console.log('\n3. Top diagonalen (x+y):', topSums);
  console.log('   Top diagonalen (x-y):', topDiffs);
}

function main(): void {
  const inputPath = path.resolve('./src/days/day07/input.txt');
  const rawInput = fs.readFileSync(inputPath, 'utf-8');
  const equations = parseEquations(rawInput);

  const resolved = solveLinearSystem(equations);

  const shovel = resolved.get('SHOVEL');
  if (!shovel) throw new Error('SHOVEL kon niet worden opgelost.');
  console.log(`Part 1 (SHOVEL): ${shovel.x},${shovel.y}`);

  // inspectRootsWithoutShovel(rawInput, resolved);
  inspectClues(rawInput, resolved);
  const xLoc = resolved.get('X');
  if (xLoc) {
    console.log(`Part 2 (X): ${xLoc.x},${xLoc.y}`);
  } else {
    console.log('X nog niet opgelost. Regels met X:');
    for (const line of rawInput.trim().split(/\r?\n/)) {
      if (/\bX\b/.test(line)) console.log(' ', line);
    }
  }
}

main();