import { readFileSync } from "fs";

function solvePart1(program: string): number {
  const colorIndex: Record<string, number> = { r: 0, o: 1, y: 2, g: 3, b: 4, v: 5 };
  
  let pos = 0;
  let totalDistance = 0;

  for (const char of program) {
    const targetIdx = colorIndex[char];
    if (targetIdx === undefined) throw new Error(`Ongeldige kleur: ${char}`);

    const currentMod = pos % 6;
    const dist = (targetIdx - currentMod + 5) % 6 + 1;

    totalDistance += dist;
    pos += dist;
  }

  return totalDistance;
}

function solvePart2(program: string): number {
  const colorIndex: Record<string, number> = { r: 0, o: 1, y: 2, g: 3, b: 4, v: 5 };
  
  // Tel hoeveel van elke kleur er beschikbaar zijn
  const counts: Record<string, number> = { r: 0, o: 0, y: 0, g: 0, b: 0, v: 0 };
  for (const char of program) {
    if (!(char in counts)) throw new Error(`Ongeldige kleur: ${char}`);
    counts[char]++;
  }

  let pos = 0;
  let totalDistance = 0;

  while (Object.values(counts).some(c => c > 0)) {
    let bestDist = -1;
    let bestColor: string | null = null;

    // Vind de kleur met de maximale afstand
    for (const [color, count] of Object.entries(counts)) {
      if (count === 0) continue;
      
      const targetIdx = colorIndex[color];
      const currentMod = pos % 6;
      const dist = (targetIdx - currentMod + 5) % 6 + 1;

      if (dist > bestDist) {
        bestDist = dist;
        bestColor = color;
      }
    }

    if (bestColor === null) break; // Geen geldige kleur meer

    totalDistance += bestDist;
    pos += bestDist;
    counts[bestColor]--;
  }

  return totalDistance;
}

// --- Entry point ---
try {
  const input = readFileSync("./src/days/day02/input.txt", "utf8").trim();
  
  if (!input) {
    console.error("Fout: input.txt is leeg of bestaat niet.");
    process.exit(1);
  }

  const part1 = solvePart1(input);
  console.log(`Day 2 Part 1: ${part1}`);

  const part2 = solvePart2(input);
  console.log(`Day 2 Part 2: ${part2}`);
} catch (err) {
  console.error("Fout bij het uitvoeren:", err);
  process.exit(1);
}
