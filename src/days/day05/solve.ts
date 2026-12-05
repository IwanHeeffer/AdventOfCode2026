type ButtonOp = (val: number) => number;

function parseButton(content: string): ButtonOp {
  if (content === 'bksp') return v => Math.floor(v / 10);
  if (content === 'oct') return v => parseInt(v.toString(8), 10);
  
  if (content.startsWith('*')) {
    const a = parseInt(content.slice(1), 10);
    return v => v * a;
  }
  
  if (content.startsWith('/')) {
    const a = parseInt(content.slice(1), 10);
    return v => Math.floor(v / a);
  }
  
  if (content.includes('->')) {
    const [a, b] = content.split('->').map(Number);
    return v => {
      const str = v.toString().split(String(a)).join(String(b));
      return parseInt(str, 10) || 0;
    };
  }
  
  // Simpele cijfer-aanhang: [A]
  const a = parseInt(content, 10);
  return v => (v === 0 ? a : v * 10 + a);
}

function solvePart1(buttons: ButtonOp[]): { sum: number; values: Set<number> } {
  const reachable = new Set<number>();

  function dfs(val: number, depth: number): void {
    reachable.add(val);
    if (depth >= 3) return;

    for (const btn of buttons) {
      dfs(btn(val), depth + 1);
    }
  }

  dfs(0, 0);

  let sum = 0;
  for (const n of reachable) {
    sum += n;
  }
  return { sum, values: reachable };
}

function solvePart2(buttons: ButtonOp[]): { sum: number; values: Set<number> } {
  const reachable = new Set<number>();
  const MAX_VALUE = 9999;

  function dfs(val: number): void {
    reachable.add(val);

    for (const btn of buttons) {
      const newVal = btn(val);
      
      if (newVal > MAX_VALUE || newVal < 0) continue;
      
      if (!reachable.has(newVal)) {
        dfs(newVal);
      }
    }
  }

  dfs(0);

  let sum = 0;
  for (const n of reachable) {
    sum += n;
  }
  
  return { sum, values: reachable };
}

function main(): void {
  const rawInput = '[1] [*6] [8] [0->5] [/3] [oct] [bksp] [1->9] [*7]';
  
  const buttonStrings = rawInput.match(/\[[^\]]+\]/g) || [];
  const buttons: ButtonOp[] = buttonStrings.map(s => parseButton(s.slice(1, -1)));

  console.log('Knoppen gevonden:', buttonStrings.length);
  
  const part1 = solvePart1(buttons);
  console.log(`\n=== PART 1 ===`);
  console.log(`Aantal bereikbare waarden: ${part1.values.size}`);
  console.log(`Som: ${part1.sum}`);
  
  const part2 = solvePart2(buttons);
  console.log(`\n=== PART 2 ===`);
  console.log(`Aantal bereikbare waarden: ${part2.values.size}`);
  console.log(`Som: ${part2.sum}`);
}

main();
