
// Day 8: Word Pass - TypeScript Solution (Corrected)
// Seed: cdnbhrvq, Password start: 1290, Password length: 16

function getCharacterAtPosition(seed: string, position: number): string {
    // Base case: if position is within the seed, return directly
    if (position < seed.length) {
        return seed[position];
    }

    // Find which step generated this position
    let n = 1;
    while (true) {
        const lengthAfterStep = seed.length + n * (n + 1) / 2;
        const lengthBeforeStep = seed.length + (n - 1) * n / 2;
        
        if (position < lengthAfterStep) {
            // This position was generated in step n
            const offsetInNewSegment = position - lengthBeforeStep;
            // The new segment is the reverse of seed[n-1..2n-2] from previous step
            // Position in new segment: offsetInNewSegment (0-indexed)
            // Corresponds to position in previous string: (2n-2) - offsetInNewSegment
            const sourcePosition = (2 * n - 2) - offsetInNewSegment;
            
            // Recursively get the character from the previous step's string
            return getCharacterAtPosition(seed, sourcePosition);
        }
        
        n++;
    }
}

function solve(seed: string, passwordStart: number, passwordLength: number): string {
    let password = '';
    // Password start is 1-indexed, so we subtract 1 to convert to 0-indexed
    for (let i = 0; i < passwordLength; i++) {
        password += getCharacterAtPosition(seed, passwordStart - 1 + i);
    }
    return password;
}

// Input
const seed = "cdnbhrvq";
const passwordStart = 1290;
const passwordLength = 16;

// Solve and output
const result1 = solve(seed, passwordStart, passwordLength);
const result2 = solve(seed, passwordStart+100000000000000, passwordLength);
console.log(`Password1 ${result1}`);
console.log(`Password2 ${result2}`);




