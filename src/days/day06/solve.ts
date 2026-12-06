/*
// Code vanuit Ornith

import { readFileSync } from 'fs';
import path from 'path';

interface Position {
  x: number;
  y: number;
}

function solveDay6(): void {
  const input = readFileSync(
    path.join(__dirname, 'input.txt'),
    'utf-8'
  ).trim();

  // Stap 1: Parseer de input tot adjacency list
  const adjList = parseInput(input);

  console.log(`Aantal nodes: ${adjList.size}`);
  
  // Stap 2: Bepaal grid-formaat
  const { width, height } = determineGridSize(adjList);
  console.log(`Grid-formaat: ${width}x${height}`);

  // Stap 3: Reconstructeer de grid-posities
  const positions = reconstructGridV2(adjList);

  // Stap 4: Print het grid
  printGrid(positions, width, height);

  // Stap 5: Vind het middelste punt
  const midX = Math.floor(width / 2);
  const midY = Math.floor(height / 2);

  console.log(`\nMiddelste punt gezocht: (x=${midX}, y=${midY})`);
  
  let middleNode: number | undefined;
  
  for (const [node, pos] of positions) {
    if (pos.x === midX && pos.y === midY) {
      middleNode = node;
      console.log(`Gevonden: Node ${node} op positie (${pos.x}, ${pos.y})`);
      break;
    }
  }

  if (!middleNode) {
    console.log('FOUT: Middelste punt niet gevonden!');
    
    // Debug: print alle posities
    console.log('\nAlle geplaatste posities:');
    const sortedNodes = Array.from(positions.entries()).sort((a, b) => a[0] - b[0]);
    for (const [node, pos] of sortedNodes.slice(0, 20)) {
      console.log(`  Node ${node}: (${pos.x}, ${pos.y})`);
    }
  }
}

// Parseert de input tot een adjacency list
function parseInput(input: string): Map<number, Set<number>> {
  const adjList = new Map<number, Set<number>>();

  for (const line of input.split('\n')) {
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;

    const dashIndex = trimmedLine.indexOf('-');
    if (dashIndex === -1) continue;

    const nodeStr = trimmedLine.substring(0, dashIndex);
    const neighborsStr = trimmedLine.substring(dashIndex + 1);

    const node = parseInt(nodeStr.trim());
    
    if (!adjList.has(node)) {
      adjList.set(node, new Set());
    }

    if (neighborsStr.trim()) {
      const neighbors = neighborsStr.split(',')
        .map(n => parseInt(n.trim()))
        .filter(n => !isNaN(n));

      for (const neighbor of neighbors) {
        adjList.get(node)!.add(neighbor);
        
        if (!adjList.has(neighbor)) {
          adjList.set(neighbor, new Set());
        }
        adjList.get(neighbor)!.add(node);
      }
    }
  }

  return adjList;
}

// Bepaalt het grid-formaat op basis van buur-aantallen
function determineGridSize(adjList: Map<number, Set<number>>): { width: number; height: number } {
  const countFrequency = new Map<number, number>();
  
  for (const neighbors of adjList.values()) {
    const count = neighbors.size;
    countFrequency.set(count, (countFrequency.get(count) || 0) + 1);
  }

  const corners = countFrequency.get(2) || 0;
  const edges = countFrequency.get(3) || 0;
  const interior = countFrequency.get(4) || 0;

  console.log(`Buur-frequenties: ${JSON.stringify(Object.fromEntries(countFrequency))}`);
  console.log(`Hoekpunten (2 buren): ${corners}, Randpunten (3 buren): ${edges}, Binnenste (4 buren): ${interior}`);

  const totalNodes = adjList.size;

  for (let w = 2; w <= Math.sqrt(totalNodes) + 1; w++) {
    for (let h = 2; h <= totalNodes / w + 1; h++) {
      if (w * h === totalNodes) {
        const expectedCorners = 4;
        const expectedEdges = 2 * (w - 2) + 2 * (h - 2);
        const expectedInterior = (w - 2) * (h - 2);

        if (expectedCorners === corners && 
            expectedEdges === edges && 
            expectedInterior === interior) {
          return { width: w, height: h };
        }
      }
    }
  }

  throw new Error(`Kan grid-formaat niet bepalen: ${totalNodes} nodes`);
}


// Reconstructeert de 2D-posities met een betere algoritme (V2)
function reconstructGridV2(adjList: Map<number, Set<number>>): Map<number, Position> {
  const positions = new Map<number, Position>();
  
  // Start vanaf een hoek (node met precies 2 buren)
  const startNode = findCorner(adjList);
  
  // BFS met richting-tracking
  interface QueueItem {
    node: number;
    x: number;
    y: number;
  }

  const queue: QueueItem[] = [{ node: startNode, x: 0, y: 0 }];
  
  positions.set(startNode, { x: 0, y: 0 });
  
  const visited = new Set<number>();
  visited.add(startNode);

  let iterations = 0;
  const maxIterations = adjList.size * 10; // Beperk iteraties om infinite loop te voorkomen

  while (queue.length > 0 && iterations < maxIterations) {
    iterations++;
    const { node, x, y } = queue.shift()!;
    
    for (const neighbor of adjList.get(node)!) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        
        const newPos = determineNeighborPositionV2(
          node, 
          { x, y }, 
          neighbor, 
          adjList, 
          positions
        );
        
        if (newPos) {
          positions.set(neighbor, newPos);
          queue.push({ node: neighbor, x: newPos.x, y: newPos.y });
        } else {
          console.log(`Waarschuwing: Kon positie niet bepalen voor node ${neighbor} (buren van ${node})`);
        }
      }
    }
  }

  if (positions.size !== adjList.size) {
    console.warn(`Niet alle nodes geplaatst: ${positions.size}/${adjList.size}`);
  }

  return positions;
}

// Vindt een hoek-node (node met precies 2 buren)
function findCorner(adjList: Map<number, Set<number>>): number {
  for (const [node, neighbors] of adjList) {
    if (neighbors.size === 2) {
      return node;
    }
  }
  
  return Math.min(...adjList.keys());
}

// Bepaalt de positie van een neighbor met betere logica (V2)
function determineNeighborPositionV2(
  current: number,
  currentPos: Position,
  neighbor: number,
  adjList: Map<number, Set<number>>,
  positions: Map<number, Position>
): Position | undefined {
  // Verzamel alle reeds geplaatste buren van de neighbor
  const placedNeighbors: Array<{ node: number; pos: Position }> = [];
  
  for (const n of adjList.get(neighbor)!) {
    if (positions.has(n)) {
      placedNeighbors.push({ node: n, pos: positions.get(n)! });
    }
  }

  // Als er geen geplaatste buren zijn, gebruik huidige positie als referentie
  if (placedNeighbors.length === 0) {
    // Probeer eerst 'right' (x+1), dan 'down' (y+1)
    const candidate = { x: currentPos.x + 1, y: currentPos.y };
    
    if (!isPositionOccupied(candidate, positions)) {
      return candidate;
    }
    
    return { x: currentPos.x, y: currentPos.y + 1 };
  }

  // Als er één geplaatste buur is, bepaal richting op basis daarvan
  if (placedNeighbors.length === 1) {
    const other = placedNeighbors[0];
    
    // Bepaal de richting van current naar other
    const dx = other.pos.x - currentPos.x;
    const dy = other.pos.y - currentPos.y;

    // In een grid zijn buren orthogonaal (niet diagonaal)
    // Dus of dx != 0 en dy == 0, OF dx == 0 en dy != 0
    
    if (Math.abs(dx) > 0 && dy === 0) {
      // Other is horizontaal van current, dus neighbor moet verticaal zijn
      const candidate = { x: currentPos.x, y: currentPos.y + 1 };
      if (!isPositionOccupied(candidate, positions)) {
        return candidate;
      }
      return { x: currentPos.x, y: currentPos.y - 1 };
    } else if (dx === 0 && Math.abs(dy) > 0) {
      // Other is verticaal van current, dus neighbor moet horizontaal zijn
      const candidate = { x: currentPos.x + 1, y: currentPos.y };
      if (!isPositionOccupied(candidate, positions)) {
        return candidate;
      }
      return { x: currentPos.x - 1, y: currentPos.y };
    }
  }

  // Als er twee of meer geplaatste buren zijn, gebruik het rechthoekige patroon
  if (placedNeighbors.length >= 2) {
    // Verzamel alle unieke x en y coördinaten van de geplaatste buren
    const xs = new Set(placedNeighbors.map(n => n.pos.x));
    const ys = new Set(placedNeighbors.map(n => n.pos.y));

    // In een grid moet de neighbor de ontbrekende hoek zijn
    // Probeer alle combinaties van de bestaande x en y waarden
    const candidates: Position[] = [];
    
    for (const x of xs) {
      for (const y of ys) {
        const candidate = { x, y };
        
        // Controleer of deze positie nog niet bezet is
        if (!isPositionOccupied(candidate, positions)) {
          // Controleer of deze positie logisch is (niet te ver weg)
          const maxDist = Math.max(...placedNeighbors.map(n => 
            Math.abs(n.pos.x - currentPos.x) + Math.abs(n.pos.y - currentPos.y)
          ));
          
          if (maxDist <= 2) { // Binnen redelijke afstand
            candidates.push(candidate);
          }
        }
      }
    }

    // Als we kandidaten hebben, neem de eerste (of de dichtstbijzijnde)
    if (candidates.length > 0) {
      // Sorteer op afstand tot currentPos
      candidates.sort((a, b) => {
        const distA = Math.abs(a.x - currentPos.x) + Math.abs(a.y - currentPos.y);
        const distB = Math.abs(b.x - currentPos.x) + Math.abs(b.y - currentPos.y);
        return distA - distB;
      });
      
      return candidates[0];
    }

    // Fallback: gebruik de huidige positie als referentie
    const candidate = { x: currentPos.x + 1, y: currentPos.y };
    if (!isPositionOccupied(candidate, positions)) {
      return candidate;
    }
  }

  // Absolute fallback
  const candidate = { x: currentPos.x + 1, y: currentPos.y };
  if (!isPositionOccupied(candidate, positions)) {
    return candidate;
  }
  
  return { x: currentPos.x, y: currentPos.y + 1 };
}

// Controleert of een positie al bezet is
function isPositionOccupied(pos: Position, positions: Map<number, Position>): boolean {
  for (const existingPos of positions.values()) {
    if (existingPos.x === pos.x && existingPos.y === pos.y) {
      return true;
    }
  }
  return false;
}

// Print het grid als ASCII-art
function printGrid(positions: Map<number, Position>, width: number, height: number): void {
  console.log(`\nGrid (${width}x${height}):`);
  
  // Maak een 2D array van het grid
  const grid: (number | null)[][] = Array(height).fill(null).map(() => Array(width).fill(null));
  
  for (const [node, pos] of positions) {
    if (pos.x >= 0 && pos.x < width && pos.y >= 0 && pos.y < height) {
      grid[pos.y][pos.x] = node;
    }
  }

  // Print het grid
  for (let y = 0; y < height; y++) {
    let row = '';
    for (let x = 0; x < width; x++) {
      const node = grid[y][x];
      if (node !== null) {
        row += `${String(node).padStart(3)} `;
      } else {
        row += '    ';
      }
    }
    console.log(row);
  }

  // Mark het middelste punt
  const midX = Math.floor(width / 2);
  const midY = Math.floor(height / 2);
  
  console.log(`\nMiddelste punt: (${midX}, ${midY})`);
  const midNode = grid[midY]?.[midX];
  if (midNode !== undefined && midNode !== null) {
    console.log(`Waarde op middelste punt: ${midNode}`);
  } else {
    console.log('Middelste punt is leeg!');
  }
}

// Voer de oplossing uit
solveDay6();
*/

// Code door Gemini
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

type Point = { x: number; y: number };
type Graph = Map<string, Set<string>>;

function parseGraph(input: string): Graph {
  const adj: Graph = new Map();

  const addEdge = (u: string, v: string) => {
    let setU = adj.get(u);
    if (!setU) {
      setU = new Set();
      adj.set(u, setU);
    }
    setU.add(v);
  };

  for (const rawLine of input.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const [node, neighborsStr] = line.split("-");
    const u = node.trim();

    for (const rawNeighbor of neighborsStr.split(",")) {
      const v = rawNeighbor.trim();
      if (!v) continue;
      addEdge(u, v);
      addEdge(v, u);
    }
  }

  return adj;
}

function bfsDistances(adj: Graph, start: string): Map<string, number> {
  const dist = new Map<string, number>([[start, 0]]);
  const queue: string[] = [start];
  let head = 0;

  while (head < queue.length) {
    const current = queue[head++];
    const nextDist = dist.get(current)! + 1;

    for (const neighbor of adj.get(current)!) {
      if (!dist.has(neighbor)) {
        dist.set(neighbor, nextDist);
        queue.push(neighbor);
      }
    }
  }

  return dist;
}

function solveDay06(input: string) {
  const adj = parseGraph(input);
  const n = Math.round(Math.sqrt(adj.size));
  const maxIdx = n - 1;

  // Zoek een eerste hoekpunt C0 (graad 2)
  let c0 = "";
  for (const [node, neighbors] of adj) {
    if (neighbors.size === 2) {
      c0 = node;
      break;
    }
  }

  const dist0 = bfsDistances(adj, c0);

  // Zoek een aanliggend hoekpunt C1 (graad 2 op afstand N - 1 van C0)
  let c1 = "";
  for (const [node, neighbors] of adj) {
    if (neighbors.size === 2 && dist0.get(node) === maxIdx) {
      c1 = node;
      break;
    }
  }

  const dist1 = bfsDistances(adj, c1);

  const getCanonical = (id: string): Point => {
    const d0 = dist0.get(id)!;
    const d1 = dist1.get(id)!;
    return {
      x: (d0 - d1 + maxIdx) / 2,
      y: (d0 + d1 - maxIdx) / 2,
    };
  };

  // --- Part 1: unieke knoop exact in het midden ---
  const mid = maxIdx / 2;
  let part1 = "";
  for (const node of adj.keys()) {
    const p = getCanonical(node);
    if (p.x === mid && p.y === mid) {
      part1 = node;
      break;
    }
  }

  // --- Part 2: affiene transformatie op basis van lichten 1, 2 en 3 ---
  const p1 = getCanonical("1");
  const p2 = getCanonical("2");
  const p3 = getCanonical("3");
  const pTarget = getCanonical("2026");

  const t1: Point = { x: 47, y: 30 };
  const t2: Point = { x: 29, y: 59 };
  const t3: Point = { x: 56, y: 35 };

  const du2 = p2.x - p1.x;
  const dw2 = p2.y - p1.y;
  const du3 = p3.x - p1.x;
  const dw3 = p3.y - p1.y;

  const det = du2 * dw3 - dw2 * du3;

  const dx2 = t2.x - t1.x;
  const dx3 = t3.x - t1.x;
  const dy2 = t2.y - t1.y;
  const dy3 = t3.y - t1.y;

  const a = (dx2 * dw3 - dx3 * dw2) / det;
  const b = (du2 * dx3 - du3 * dx2) / det;
  const c = (dy2 * dw3 - dy3 * dw2) / det;
  const d = (du2 * dy3 - du3 * dy2) / det;

  const duT = pTarget.x - p1.x;
  const dwT = pTarget.y - p1.y;

  const targetX = Math.round(t1.x + a * duT + b * dwT);
  const targetY = Math.round(t1.y + c * duT + d * dwT);

  return {
    part1,
    part2: `${targetX},${targetY}`,
  };
}

const inputPath = resolve("./src/days/day06/input.txt");
const input = readFileSync(inputPath, "utf-8");

const { part1, part2 } = solveDay06(input);
console.log("Part 1:", part1);
console.log("Part 2:", part2);