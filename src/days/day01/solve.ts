import * as fs from 'fs';

function solve(input: string): number[] {
  const ids = input.trim().split('\n').map(Number);
  
  // Tel frequenties
  const frequency = new Map<number, number>();
  for (const id of ids) {
    frequency.set(id, (frequency.get(id) || 0) + 1);
  }
  
  // Sorteer op frequentie (oplopend voor minst vaak, aflopend voor meest vaak)
  const sorted = Array.from(frequency.entries())
    .sort((a, b) => a[1] - b[1]); // oplopend = minst vaak eerst
  
  const leastThree = sorted.slice(0, 3).map(([id]) => id);
  const mostThree = sorted.slice(-3).reverse().map(([id]) => id); // omkeren voor consistentie
  
  const part1 = mostThree.reduce((a, b) => a * b, 1);
  const part2 = leastThree.reduce((a, b) => a * b, 1);
  
  return [part1, part2];
}

const filePath = process.argv[2] ?? './src/days/day01/input.txt';
const input = fs.readFileSync(filePath, 'utf-8');
const [part1, part2] = solve(input);

console.log('Puzzle 1 (meest voorkomende):', part1);
console.log('Puzzle 2 (minst voorkomende):', part2);
