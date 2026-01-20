/**
 * Puzzle Service (Client-Side)
 * 
 * Generates puzzles for Words of V games.
 * This is a temporary client-side implementation.
 * TODO: Move to Cloud Function when upgrading to Blaze plan.
 */

import { gameRef, update } from '@/lib/firebase';
import type { Puzzle, GridSlot } from '@/lib/types';

// ============================================================================
// PUZZLE LIBRARY
// Curated 7-letter word sets with valid sub-words
// ============================================================================

interface PuzzleTemplate {
  letters: string[];
  words: string[];
}

const PUZZLE_TEMPLATES: PuzzleTemplate[] = [
  {
    letters: ['K', 'I', 'T', 'C', 'H', 'E', 'N'],
    words: ['KITCHEN', 'THICK', 'KITE', 'INCH', 'ITCH', 'NICK', 'THEN', 'CHIN', 'TECH'],
  },
  {
    letters: ['G', 'A', 'R', 'D', 'E', 'N', 'S'],
    words: ['GARDENS', 'DANGER', 'GRADES', 'RANGES', 'SAND', 'RANG', 'DEAR', 'DENS', 'EARN'],
  },
  {
    letters: ['W', 'I', 'N', 'T', 'E', 'R', 'S'],
    words: ['WINTERS', 'WRITES', 'TWINS', 'WRIST', 'TIRES', 'WIRES', 'STEW', 'NEWS', 'RENT'],
  },
  {
    letters: ['P', 'L', 'A', 'N', 'E', 'T', 'S'],
    words: ['PLANETS', 'PLATES', 'SLANT', 'PLANE', 'STEAL', 'TALES', 'PLATE', 'LANES', 'LAST'],
  },
  {
    letters: ['C', 'O', 'A', 'S', 'T', 'E', 'R'],
    words: ['COASTER', 'COATS', 'COAST', 'ROAST', 'CARTS', 'TRACE', 'CRATE', 'STORE', 'OARS'],
  },
  {
    letters: ['S', 'T', 'O', 'R', 'I', 'E', 'S'],
    words: ['STORIES', 'STORE', 'TIRES', 'RIOTS', 'TRIES', 'ROSES', 'SITES', 'SORTS', 'TIES'],
  },
  {
    letters: ['M', 'A', 'S', 'T', 'E', 'R', 'S'],
    words: ['MASTERS', 'MASTER', 'STREAM', 'SMART', 'STARS', 'STEAM', 'TEAMS', 'MATS', 'ARTS'],
  },
  {
    letters: ['L', 'E', 'A', 'D', 'E', 'R', 'S'],
    words: ['LEADERS', 'LEADER', 'SEALED', 'LEADS', 'READS', 'DEALS', 'DEAR', 'SEED', 'SLED'],
  },
  {
    letters: ['T', 'R', 'A', 'I', 'N', 'E', 'R'],
    words: ['TRAINER', 'TRAIN', 'INTER', 'INERT', 'RAIN', 'TIRE', 'RENT', 'NEAR', 'RATE'],
  },
  {
    letters: ['B', 'R', 'I', 'D', 'G', 'E', 'S'],
    words: ['BRIDGES', 'BRIDES', 'BRIDGE', 'RIDES', 'BIRDS', 'GRIDS', 'RIDGE', 'BRIDE', 'RIBS'],
  },
];

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function getRandomPuzzle(): PuzzleTemplate {
  const index = Math.floor(Math.random() * PUZZLE_TEMPLATES.length);
  return PUZZLE_TEMPLATES[index];
}

function findCharPositions(word: string, char: string): number[] {
  const positions: number[] = [];
  for (let i = 0; i < word.length; i++) {
    if (word[i] === char) {
      positions.push(i);
    }
  }
  return positions;
}

// ============================================================================
// CROSSWORD GRID GENERATOR
// ============================================================================

type SlotDirection = 'horizontal' | 'vertical';

interface Placement {
  row: number;
  col: number;
  direction: SlotDirection;
  intersections: number;
}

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
    const r = direction === 'vertical' ? row + i : row;
    const c = direction === 'horizontal' ? col + i : col;

    if (r < 0 || r >= rows || c < 0 || c >= cols) {
      return false;
    }

    const cell = grid[r][c];
    if (cell !== null && cell !== word[i]) {
      return false;
    }
  }

  return true;
}

function placeWord(
  grid: (string | null)[][],
  word: string,
  row: number,
  col: number,
  direction: SlotDirection
): void {
  for (let i = 0; i < word.length; i++) {
    const r = direction === 'vertical' ? row + i : row;
    const c = direction === 'horizontal' ? col + i : col;
    grid[r][c] = word[i];
  }
}

function countIntersections(
  grid: (string | null)[][],
  word: string,
  row: number,
  col: number,
  direction: SlotDirection
): number {
  let count = 0;
  for (let i = 0; i < word.length; i++) {
    const r = direction === 'vertical' ? row + i : row;
    const c = direction === 'horizontal' ? col + i : col;
    if (grid[r]?.[c] === word[i]) {
      count++;
    }
  }
  return count;
}

function findBestPlacement(
  grid: (string | null)[][],
  placedSlots: GridSlot[],
  word: string
): Placement | null {
  const candidates: Placement[] = [];

  for (const slot of placedSlots) {
    const oppositeDir: SlotDirection =
      slot.direction === 'horizontal' ? 'vertical' : 'horizontal';

    for (let i = 0; i < slot.word.length; i++) {
      const char = slot.word[i];
      const charPositions = findCharPositions(word, char);

      for (const pos of charPositions) {
        let row: number;
        let col: number;

        if (slot.direction === 'horizontal') {
          row = slot.row - pos;
          col = slot.col + i;
        } else {
          row = slot.row + i;
          col = slot.col - pos;
        }

        if (canPlace(grid, word, row, col, oppositeDir)) {
          const intersections = countIntersections(grid, word, row, col, oppositeDir);
          candidates.push({ row, col, direction: oppositeDir, intersections });
        }
      }
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.intersections - a.intersections);
    return candidates[0];
  }

  return null;
}

// ============================================================================
// MAIN PUZZLE GENERATION
// ============================================================================

/**
 * Generate a complete puzzle with crossword layout
 */
export function generatePuzzle(): Puzzle {
  const template = getRandomPuzzle();
  const letters = shuffleArray(template.letters);
  const allWords = shuffleArray(template.words);
  const sortedWords = [...allWords].sort((a, b) => b.length - a.length);
  const selectedWords = sortedWords.slice(0, Math.min(6, sortedWords.length));

  const gridSize = 12;
  const grid: (string | null)[][] = Array(gridSize)
    .fill(null)
    .map(() => Array(gridSize).fill(null));

  const slots: GridSlot[] = [];

  // Place first word in the center horizontally
  const firstWord = selectedWords[0];
  const startRow = Math.floor(gridSize / 2);
  const startCol = Math.floor((gridSize - firstWord.length) / 2);

  placeWord(grid, firstWord, startRow, startCol, 'horizontal');
  slots.push({
    id: 'slot-0',
    row: startRow,
    col: startCol,
    direction: 'horizontal',
    length: firstWord.length,
    word: firstWord,
    filledLetters: '',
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
        filledLetters: '',
        solved: false,
        solvedBy: null,
      });
    }
  }

  // Calculate actual grid bounds
  let minRow = gridSize,
    maxRow = 0,
    minCol = gridSize,
    maxCol = 0;

  for (const slot of slots) {
    minRow = Math.min(minRow, slot.row);
    minCol = Math.min(minCol, slot.col);

    if (slot.direction === 'horizontal') {
      maxRow = Math.max(maxRow, slot.row);
      maxCol = Math.max(maxCol, slot.col + slot.length - 1);
    } else {
      maxRow = Math.max(maxRow, slot.row + slot.length - 1);
      maxCol = Math.max(maxCol, slot.col);
    }
  }

  // Normalize slot positions
  const normalizedSlots = slots.map((slot) => ({
    ...slot,
    row: slot.row - minRow,
    col: slot.col - minCol,
  }));

  return {
    letters,
    slots: normalizedSlots,
    gridSize: {
      rows: maxRow - minRow + 1,
      cols: maxCol - minCol + 1,
    },
  };
}

/**
 * Generate puzzle and save to Firebase game room
 * Called by the "lower ID" player after match is created
 */
export async function generateAndSavePuzzle(gameId: string): Promise<void> {
  const puzzle = generatePuzzle();

  const ref = gameRef(gameId);
  await update(ref, {
    puzzle: puzzle,
    status: 'active',
    startedAt: Date.now(),
    turn: {
      turnNumber: 1,
      startedAt: Date.now(),
      duration: 7000, // 7 seconds per turn
    },
  });
}
