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
