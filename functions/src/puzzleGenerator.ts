/**
 * Puzzle Generator
 * Creates crossword-style grid layouts from word lists
 * Attempts to place words with intersections where possible
 */

import { getRandomPuzzle, shuffleArray } from "./puzzleLibrary";

/** Direction of a word in the grid */
type SlotDirection = "horizontal" | "vertical";

/** A word slot in the crossword grid */
interface GridSlot {
  id: string;
  row: number;
  col: number;
  direction: SlotDirection;
  length: number;
  word: string;
  filledLetters: string;
  solved: boolean;
  solvedBy: string | null;
}

/** The complete puzzle data structure */
interface Puzzle {
  letters: string[];
  slots: GridSlot[];
  gridSize: {
    rows: number;
    cols: number;
  };
}

/** Placement attempt result */
interface Placement {
  row: number;
  col: number;
  direction: SlotDirection;
  intersections: number;
}

/**
 * Find all positions where a character appears in a word
 */
function findCharPositions(word: string, char: string): number[] {
  const positions: number[] = [];
  for (let i = 0; i < word.length; i++) {
    if (word[i] === char) {
      positions.push(i);
    }
  }
  return positions;
}

/**
 * Check if a word can be placed at a position without conflicts
 */
function canPlace(
  grid: (string | null)[][],
  word: string,
  row: number,
  col: number,
  direction: SlotDirection
): boolean {
  const rows = grid.length;
  const cols = grid[0].length;

  for (let i = 0; i < word.length; i++) {
    const r = direction === "vertical" ? row + i : row;
    const c = direction === "horizontal" ? col + i : col;

    // Out of bounds
    if (r < 0 || r >= rows || c < 0 || c >= cols) {
      return false;
    }

    const cell = grid[r][c];
    // Cell occupied by different letter
    if (cell !== null && cell !== word[i]) {
      return false;
    }
  }

  return true;
}

/**
 * Place a word on the grid
 */
function placeWord(
  grid: (string | null)[][],
  word: string,
  row: number,
  col: number,
  direction: SlotDirection
): void {
  for (let i = 0; i < word.length; i++) {
    const r = direction === "vertical" ? row + i : row;
    const c = direction === "horizontal" ? col + i : col;
    grid[r][c] = word[i];
  }
}

/**
 * Count intersections if word is placed at position
 */
function countIntersections(
  grid: (string | null)[][],
  word: string,
  row: number,
  col: number,
  direction: SlotDirection
): number {
  let count = 0;
  for (let i = 0; i < word.length; i++) {
    const r = direction === "vertical" ? row + i : row;
    const c = direction === "horizontal" ? col + i : col;
    if (grid[r]?.[c] === word[i]) {
      count++;
    }
  }
  return count;
}

/**
 * Find the best placement for a word on an existing grid
 */
function findBestPlacement(
  grid: (string | null)[][],
  placedSlots: GridSlot[],
  word: string
): Placement | null {
  const candidates: Placement[] = [];

  // Try to intersect with existing words
  for (const slot of placedSlots) {
    const oppositeDir: SlotDirection =
      slot.direction === "horizontal" ? "vertical" : "horizontal";

    // Find common letters
    for (let i = 0; i < slot.word.length; i++) {
      const char = slot.word[i];
      const charPositions = findCharPositions(word, char);

      for (const pos of charPositions) {
        let row: number;
        let col: number;

        if (slot.direction === "horizontal") {
          // Place new word vertically, intersecting at this point
          row = slot.row - pos;
          col = slot.col + i;
        } else {
          // Place new word horizontally, intersecting at this point
          row = slot.row + i;
          col = slot.col - pos;
        }

        if (canPlace(grid, word, row, col, oppositeDir)) {
          const intersections = countIntersections(
            grid,
            word,
            row,
            col,
            oppositeDir
          );
          candidates.push({ row, col, direction: oppositeDir, intersections });
        }
      }
    }
  }

  // Return placement with most intersections
  if (candidates.length > 0) {
    candidates.sort((a, b) => b.intersections - a.intersections);
    return candidates[0];
  }

  return null;
}

/**
 * Generate a complete puzzle with crossword layout
 */
export function generatePuzzle(): Puzzle {
  const template = getRandomPuzzle();
  
  // Shuffle letters for display
  const letters = shuffleArray(template.letters);
  
  // Select 4-6 words for the puzzle (mix of lengths)
  const allWords = shuffleArray(template.words);
  
  // Sort by length descending - place longer words first
  const sortedWords = [...allWords].sort((a, b) => b.length - a.length);
  
  // Take top 5-6 words
  const selectedWords = sortedWords.slice(0, Math.min(6, sortedWords.length));
  
  // Create a large grid to work with
  const gridSize = 12;
  const grid: (string | null)[][] = Array(gridSize)
    .fill(null)
    .map(() => Array(gridSize).fill(null));
  
  const slots: GridSlot[] = [];
  
  // Place first word in the center horizontally
  const firstWord = selectedWords[0];
  const startRow = Math.floor(gridSize / 2);
  const startCol = Math.floor((gridSize - firstWord.length) / 2);
  
  placeWord(grid, firstWord, startRow, startCol, "horizontal");
  slots.push({
    id: `slot-0`,
    row: startRow,
    col: startCol,
    direction: "horizontal",
    length: firstWord.length,
    word: firstWord,
    filledLetters: "",
    solved: false,
    solvedBy: null,
  });
  
  // Try to place remaining words
  for (let i = 1; i < selectedWords.length; i++) {
    const word = selectedWords[i];
    const placement = findBestPlacement(grid, slots, word);
    
    if (placement) {
      placeWord(grid, word, placement.row, placement.col, placement.direction);
      slots.push({
        id: `slot-${i}`,
        row: placement.row,
        col: placement.col,
        direction: placement.direction,
        length: word.length,
        word: word,
        filledLetters: "",
        solved: false,
        solvedBy: null,
      });
    }
  }
  
  // Calculate actual grid bounds (trim empty space)
  let minRow = gridSize, maxRow = 0, minCol = gridSize, maxCol = 0;
  
  for (const slot of slots) {
    minRow = Math.min(minRow, slot.row);
    minCol = Math.min(minCol, slot.col);
    
    if (slot.direction === "horizontal") {
      maxRow = Math.max(maxRow, slot.row);
      maxCol = Math.max(maxCol, slot.col + slot.length - 1);
    } else {
      maxRow = Math.max(maxRow, slot.row + slot.length - 1);
      maxCol = Math.max(maxCol, slot.col);
    }
  }
  
  // Normalize slot positions to start from (0,0)
  const normalizedSlots = slots.map((slot) => ({
    ...slot,
    row: slot.row - minRow,
    col: slot.col - minCol,
  }));
  
  const finalRows = maxRow - minRow + 1;
  const finalCols = maxCol - minCol + 1;
  
  return {
    letters,
    slots: normalizedSlots,
    gridSize: {
      rows: finalRows,
      cols: finalCols,
    },
  };
}
