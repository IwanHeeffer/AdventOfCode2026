/*
import { readFileSync } from 'fs';

function minInstructions(barcode: string): number {
  const L = barcode.length;
  
  for (let p = 1; p <= L; p++) {
    let valid = true;
    
    for (let r = 0; r < p; r++) {
      let expected: string | null = null;
      
      for (let i = r; i < L; i += p) {
        const c = barcode[i];
        if (c !== '?') {
          if (expected === null) expected = c;
          else if (expected !== c) { valid = false; break; }
        }
      }
      
      if (!valid) break;
    }
    
    if (valid) return p;
  }
  
  return L; // fallback, treedt in de praktijk niet op
}

const input = readFileSync('./src/days/day04/input.txt', 'utf-8')
  .split('\n')
  .map(line => line.trim())
  .filter(Boolean);

const total = input.reduce((sum, line) => sum + minInstructions(line), 0);
console.log(total);
*/

import { readFileSync } from 'fs';

function minInstructions(barcode: string): number {
  const L = barcode.length;
  
  for (let p = 1; p <= L; p++) {
    let valid = true;
    
    for (let r = 0; r < p; r++) {
      let expected: string | null = null;
      
      for (let i = r; i < L; i += p) {
        const c = barcode[i];
        if (c !== '?') {
          if (expected === null) expected = c;
          else if (expected !== c) { valid = false; break; }
        }
      }
      
      if (!valid) break;
    }
    
    if (valid) return p;
  }
  
  return L;
}

const rawInput = readFileSync('./src/days/day04/input.txt', 'utf-8');

// Part 1: verwerk elke regel apart en tel op
const lines = rawInput.split('\n').filter(line => line.length > 0);
let part1Total = 0;
for (const line of lines) {
  part1Total += minInstructions(line);
}

// Part 2: verwijder alle newlines tot één lange barcode
const combinedBarcode = rawInput.replace(/\n/g, '').trim();
const part2Result = minInstructions(combinedBarcode);

console.log(`Part 1: ${part1Total}`);
console.log(`Part 2: ${part2Result}`);
