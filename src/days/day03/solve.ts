import * as fs from 'fs';

function parseInput(raw: string): string[] {
  return raw.split('\n').filter(line => line.length > 0).map(line => 
    line.replace(/[\r\t ]+$/, '')
  );
}

function countSquaresPart1(grid: string[]): number {
  const rows = grid.length;
  if (rows === 0) return 0;
  const cols = grid[0].length;
  
  let count = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] !== '#') continue;
      
      for (let s = 1; r + s < rows && c + s < cols; s++) {
        if (grid[r+s][c] === '#' && 
            grid[r][c+s] === '#' && 
            grid[r+s][c+s] === '#') {
          count++;
        }
      }
    }
  }
  return count;
}

function countSquaresPart2(grid: string[]): number {
  const rows = grid.length;
  if (rows === 0) return 0;
  const cols = grid[0].length;
  
  // Verzamel alle boom-posities voor O(1) lookup
  const trees = new Set<string>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === '#') {
        trees.add(`${r},${c}`);
      }
    }
  }
  
  const squareSet = new Set<string>();
  const treeArray = Array.from(trees);
  
  // Voor elk paar bomen, bereken de andere 2 hoeken van het vierkant
  for (let i = 0; i < treeArray.length; i++) {
    const [r1, c1] = treeArray[i].split(',').map(Number);
    
    for (let j = i + 1; j < treeArray.length; j++) {
      const [r2, c2] = treeArray[j].split(',').map(Number);
      
      // Vector van A naar B
      const dr = r2 - r1;
      const dc = c2 - c1;
      
      // Twee mogelijke vierkanten (draai 90° links of rechts)
      // Links: perpendiculaire vector = (-dc, dr)
      const r3a = r2 - dc;
      const c3a = c2 + dr;
      const r4a = r1 - dc;
      const c4a = c1 + dr;
      
      // Rechts: perpendiculaire vector = (dc, -dr)
      const r3b = r2 + dc;
      const c3b = c2 - dr;
      const r4b = r1 + dc;
      const c4b = c1 - dr;
      
      // Check richting 1 (links)
      if (r3a >= 0 && r3a < rows && c3a >= 0 && c3a < cols &&
          r4a >= 0 && r4a < rows && c4a >= 0 && c4a < cols &&
          trees.has(`${r3a},${c3a}`) && trees.has(`${r4a},${c4a}`)) {
        const square = [`${r1},${c1}`, `${r2},${c2}`, `${r3a},${c3a}`, `${r4a},${c4a}`].sort().join('|');
        squareSet.add(square);
      }
      
      // Check richting 2 (rechts)
      if (r3b >= 0 && r3b < rows && c3b >= 0 && c3b < cols &&
          r4b >= 0 && r4b < rows && c4b >= 0 && c4b < cols &&
          trees.has(`${r3b},${c3b}`) && trees.has(`${r4b},${c4b}`)) {
        const square = [`${r1},${c1}`, `${r2},${c2}`, `${r3b},${c3b}`, `${r4b},${c4b}`].sort().join('|');
        squareSet.add(square);
      }
    }
  }
  
  return squareSet.size;
}

// Main entry point
const inputPath = process.argv[2] || './src/days/day03/input.txt';
if (!fs.existsSync(inputPath)) {
  console.error(`Bestand "${inputPath}" niet gevonden.`);
  process.exit(1);
}

const rawInput = fs.readFileSync(inputPath, 'utf-8');
const grid = parseInput(rawInput);

console.log('=== Advent of Code Day 3 ===');
console.log(`Grid: ${grid.length} rijen × ${grid[0]?.length || 0} kolommen`);
console.log(`Aantal bomen: ${grid.flat().filter(c => c === '#').length}`);
console.log('');
console.log(`Deel 1 (rechthoekig): ${countSquaresPart1(grid)}`);
console.log(`Deel 2 (met rotatie): ${countSquaresPart2(grid)}`);
