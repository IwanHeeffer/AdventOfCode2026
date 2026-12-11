import * as fs from 'fs';
import * as path from 'path';

type Operation = 'add' | 'sub_from';
type Comparator = '<' | '>';

interface Condition {
  comparator: Comparator;
  threshold: bigint;
}

interface Instruction {
  op: Operation;
  value: bigint;
  condition?: Condition;
}

interface Interval {
  start: bigint;
  end: bigint;
}

const INSTRUCTION_REGEX =
  /^acc = (?:acc \+ (-?\d+)|(-?\d+) - acc)(?: if acc (<|>) (-?\d+))?$/;

function parseInstructions(rawInput: string): Instruction[] {
  return rawInput
    .trim()
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line, index) => {
      const match = line.trim().match(INSTRUCTION_REGEX);
      if (!match) {
        throw new Error(`Ongeldige instructie op regel ${index + 1}: "${line}"`);
      }

      const [, addVal, subVal, comparator, threshold] = match;

      const instruction: Instruction =
        addVal !== undefined
          ? { op: 'add', value: BigInt(addVal) }
          : { op: 'sub_from', value: BigInt(subVal) };

      if (comparator && threshold !== undefined) {
        instruction.condition = {
          comparator: comparator as Comparator,
          threshold: BigInt(threshold),
        };
      }

      return instruction;
    });
}

// --- DEEL 1: Voorwaartse uitvoering ---

function shouldExecute(acc: bigint, condition?: Condition): boolean {
  if (!condition) return true;
  return condition.comparator === '<'
    ? acc < condition.threshold
    : acc > condition.threshold;
}

function solvePart1(instructions: Instruction[], initialAcc: bigint): bigint {
  let acc = initialAcc;

  for (const instr of instructions) {
    if (!shouldExecute(acc, instr.condition)) continue;
    acc = instr.op === 'add' ? acc + instr.value : instr.value - acc;
  }

  return acc;
}

// --- DEEL 2: Achterwaartse interval-propagatie ---

function invertOp(interval: Interval, op: Operation, value: bigint): Interval {
  if (op === 'add') {
    return { start: interval.start - value, end: interval.end - value };
  }
  // value - x in [start, end]  <=>  x in [value - end, value - start]
  return { start: value - interval.end, end: value - interval.start };
}

function intersectLessThanOrEqual(interval: Interval, maxVal: bigint): Interval | null {
  if (interval.start > maxVal) return null;
  return { start: interval.start, end: interval.end < maxVal ? interval.end : maxVal };
}

function intersectGreaterThanOrEqual(interval: Interval, minVal: bigint): Interval | null {
  if (interval.end < minVal) return null;
  return { start: interval.start > minVal ? interval.start : minVal, end: interval.end };
}

function mergeIntervals(intervals: Interval[]): Interval[] {
  if (intervals.length <= 1) return intervals;

  intervals.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));

  const merged: Interval[] = [intervals[0]];
  for (let i = 1; i < intervals.length; i++) {
    const current = intervals[i];
    const last = merged[merged.length - 1];

    // Voeg samen als ze overlappen of direct aan elkaar grenzen (gehele getallen)
    if (current.start <= last.end + 1n) {
      if (current.end > last.end) {
        last.end = current.end;
      }
    } else {
      merged.push(current);
    }
  }

  return merged;
}

function solvePart2(instructions: Instruction[], targetOutput: bigint): bigint {
  let intervals: Interval[] = [{ start: targetOutput, end: targetOutput }];

  for (let i = instructions.length - 1; i >= 0; i--) {
    const instr = instructions[i];
    const nextIntervals: Interval[] = [];

    if (!instr.condition) {
      for (const iv of intervals) {
        nextIntervals.push(invertOp(iv, instr.op, instr.value));
      }
    } else {
      const { comparator, threshold } = instr.condition;

      for (const iv of intervals) {
        const inverted = invertOp(iv, instr.op, instr.value);

        if (comparator === '<') {
          // Conditie WAAR: x <= threshold - 1
          const trueBranch = intersectLessThanOrEqual(inverted, threshold - 1n);
          if (trueBranch) nextIntervals.push(trueBranch);

          // Conditie ONWAAR: x >= threshold
          const falseBranch = intersectGreaterThanOrEqual(iv, threshold);
          if (falseBranch) nextIntervals.push(falseBranch);
        } else {
          // Conditie WAAR: x >= threshold + 1
          const trueBranch = intersectGreaterThanOrEqual(inverted, threshold + 1n);
          if (trueBranch) nextIntervals.push(trueBranch);

          // Conditie ONWAAR: x <= threshold
          const falseBranch = intersectLessThanOrEqual(iv, threshold);
          if (falseBranch) nextIntervals.push(falseBranch);
        }
      }
    }

    intervals = mergeIntervals(nextIntervals);
  }

  return intervals.reduce((total, iv) => total + (iv.end - iv.start + 1n), 0n);
}

function main(): void {
  const inputPath = path.resolve('./src/days/day11/input.txt');
  const rawInput = fs.readFileSync(inputPath, 'utf-8');
  const instructions = parseInstructions(rawInput);

  const TARGET_ITEM = 2026n;

  const part1 = solvePart1(instructions, TARGET_ITEM);
  const part2 = solvePart2(instructions, TARGET_ITEM);

  console.log(`Part 1 (Locatie-ID voor 2026): ${part1.toString()}`);
  console.log(`Part 2 (Aantal locatie-ID's voor 2026): ${part2.toString()}`);
}

main();