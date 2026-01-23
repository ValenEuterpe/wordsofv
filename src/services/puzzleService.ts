/**
 * Puzzle Service (Client-Side)
 * 
 * Generates puzzles for Words of V games using dictionary-based word selection
 * and crossword grid building algorithm.
 * 
 * Uses word lists from: src/assets/languages/english/
 * - topenglishnouns20000.txt
 * - topenglishverbs20000.txt  
 * - topenglishadjs20000.txt
 */

import { gameRef, update } from '@/lib/firebase';
import type { Puzzle, GridSlot } from '@/lib/types';
import type { SupportedLanguage } from '@/i18n';
import {
  initDictionary,
  selectSeedWord,
  findSubwords,
  shuffleArray,
} from './dictionaryService';

// ============================================================================
// CONFIGURATION
// ============================================================================

const CONFIG = {
  MIN_WORD_LENGTH: 3,
  MAX_RETRY_ATTEMPTS: 15,
  PREFERRED_MIN_WORDS: 4,  // Aim for at least 4 words
  FALLBACK_MIN_WORDS: 3,   // Accept 3 if we can't get 4 after many attempts
  TARGET_WORD_COUNT: 8,    // Try to find more words to increase chances
  
  // Difficulty settings based on level (can be expanded later)
  DIFFICULTIES: [
    { minLen: 5, maxLen: 6, wordCount: 6, name: 'Beginner' },
    { minLen: 6, maxLen: 7, wordCount: 7, name: 'Easy' },
    { minLen: 6, maxLen: 8, wordCount: 8, name: 'Medium' },
    { minLen: 7, maxLen: 8, wordCount: 9, name: 'Hard' },
  ],
};

// ============================================================================
// CROSSWORD BUILDER CLASS
// Uses coordinate-based Map for flexible grid positioning
// ============================================================================

interface PlacedWord {
  word: string;
  x: number;
  y: number;
  direction: 'h' | 'v';
}

class CrosswordBuilder {
  private grid: Map<string, string>;
  private placedWords: PlacedWord[];

  constructor() {
    this.grid = new Map();
    this.placedWords = [];
  }

  private getCell(x: number, y: number): string | undefined {
    return this.grid.get(`${x},${y}`);
  }

  private setCell(x: number, y: number, char: string): void {
    this.grid.set(`${x},${y}`, char);
  }

  /**
   * Check if a word can be placed at the given position
   * Validates boundaries, intersections, and adjacent cells
   */
  private isValidPlacement(word: string, x: number, y: number, direction: 'h' | 'v'): boolean {
    const dx = direction === 'h' ? 1 : 0;
    const dy = direction === 'v' ? 1 : 0;

    // Check cell before word start (should be empty)
    if (this.getCell(x - dx, y - dy)) return false;
    
    // Check cell after word end (should be empty)
    if (this.getCell(x + word.length * dx, y + word.length * dy)) return false;

    let hasIntersection = this.placedWords.length === 0;

    for (let i = 0; i < word.length; i++) {
      const curX = x + i * dx;
      const curY = y + i * dy;
      const char = word[i];
      const existing = this.getCell(curX, curY);

      if (existing) {
        // Cell is occupied - must match our letter
        if (existing !== char) return false;
        hasIntersection = true;
      } else {
        // Cell is empty - check perpendicular neighbors
        const perpDx = direction === 'h' ? 0 : 1;
        const perpDy = direction === 'v' ? 0 : 1;

        if (this.getCell(curX + perpDx, curY + perpDy) ||
            this.getCell(curX - perpDx, curY - perpDy)) {
          return false;
        }
      }
    }

    return hasIntersection;
  }

  /**
   * Calculate placement score based on number of intersections
   */
  private calculateScore(word: string, x: number, y: number, direction: 'h' | 'v'): number {
    const dx = direction === 'h' ? 1 : 0;
    const dy = direction === 'v' ? 1 : 0;
    let intersections = 0;

    for (let i = 0; i < word.length; i++) {
      if (this.getCell(x + i * dx, y + i * dy)) {
        intersections++;
      }
    }
    return intersections;
  }

  /**
   * Place a word on the grid
   */
  private placeWord(word: string, x: number, y: number, direction: 'h' | 'v'): void {
    const dx = direction === 'h' ? 1 : 0;
    const dy = direction === 'v' ? 1 : 0;

    for (let i = 0; i < word.length; i++) {
      this.setCell(x + i * dx, y + i * dy, word[i]);
    }
    this.placedWords.push({ word, x, y, direction });
  }

  /**
   * Find the best placement for a new word by checking all intersections
   * with already placed words
   */
  private findBestPlacement(word: string): { x: number; y: number; direction: 'h' | 'v' } | null {
    let best: { x: number; y: number; direction: 'h' | 'v' } | null = null;
    let bestScore = -1;

    for (const placed of this.placedWords) {
      const newDir: 'h' | 'v' = placed.direction === 'h' ? 'v' : 'h';

      for (let i = 0; i < placed.word.length; i++) {
        for (let j = 0; j < word.length; j++) {
          if (placed.word[i] !== word[j]) continue;

          let x: number, y: number;
          if (newDir === 'h') {
            x = placed.x + (placed.direction === 'h' ? i : 0) - j;
            y = placed.y + (placed.direction === 'v' ? i : 0);
          } else {
            x = placed.x + (placed.direction === 'h' ? i : 0);
            y = placed.y + (placed.direction === 'v' ? i : 0) - j;
          }

          if (this.isValidPlacement(word, x, y, newDir)) {
            const score = this.calculateScore(word, x, y, newDir);
            if (score > bestScore) {
              bestScore = score;
              best = { x, y, direction: newDir };
            }
          }
        }
      }
    }

    return best;
  }

  /**
   * Build a crossword from the given words
   * Returns grid data and placed word information
   */
  build(words: string[]): { grid: Map<string, string>; placedWords: PlacedWord[] } {
    if (words.length > 0) {
      // Place first word horizontally at origin
      this.placeWord(words[0], 0, 0, 'h');
    }

    for (let i = 1; i < words.length; i++) {
      const placement = this.findBestPlacement(words[i]);
      if (placement) {
        this.placeWord(words[i], placement.x, placement.y, placement.direction);
      }
    }

    return {
      grid: this.grid,
      placedWords: this.placedWords,
    };
  }
}

// ============================================================================
// LEVEL GENERATION
// ============================================================================

interface LevelResult {
  seed: string;
  letters: string[];
  crossword: { grid: Map<string, string>; placedWords: PlacedWord[] };
  selectedWords: string[];
}

/**
 * Generate a level with seed word and crossword grid
 */
function generateLevel(difficultyIndex: number = 1, language: SupportedLanguage = 'en'): LevelResult {
  const difficulty = CONFIG.DIFFICULTIES[Math.min(difficultyIndex, CONFIG.DIFFICULTIES.length - 1)];
  
  // Select a seed word in the specified language
  const seed = selectSeedWord(difficulty.minLen, difficulty.maxLen, language);
  
  // Find all subwords that can be made from seed letters
  const subwords = findSubwords(seed, language);
  
  // Select words for the puzzle
  const selectedWords = [seed];
  const shuffled = shuffleArray(subwords.filter(w => w !== seed).slice(0, 50));
  
  for (const word of shuffled) {
    if (selectedWords.length >= difficulty.wordCount) break;
    if (!selectedWords.includes(word)) {
      selectedWords.push(word);
    }
  }
  
  // Build crossword
  const builder = new CrosswordBuilder();
  const crossword = builder.build(selectedWords);
  
  return {
    seed,
    letters: seed.split(''),
    crossword,
    selectedWords,
  };
}

// ============================================================================
// MAIN PUZZLE GENERATION
// ============================================================================

/**
 * Generate a complete puzzle with crossword layout
 * Uses dictionary-based word selection and CrosswordBuilder algorithm
 * @param language - The language to generate the puzzle in (default: 'en')
 */
export function generatePuzzle(language: SupportedLanguage = 'en'): Puzzle {
  // Initialize dictionary for the specified language
  initDictionary(language);
  
  let bestLevel: LevelResult | null = null;
  let bestWordCount = 0;
  let attempts = 0;
  
  // Try to generate a valid level with at least PREFERRED_MIN_WORDS (4+)
  // Keep track of the best result in case we need to fallback
  while (attempts < CONFIG.MAX_RETRY_ATTEMPTS) {
    attempts++;
    try {
      const level = generateLevel(1, language); // Using "Easy" difficulty
      const wordCount = level.crossword.placedWords.length;
      
      // Keep track of best result
      if (wordCount > bestWordCount) {
        bestLevel = level;
        bestWordCount = wordCount;
      }
      
      // If we got 4+ words, we're done
      if (wordCount >= CONFIG.PREFERRED_MIN_WORDS) {
        break;
      }
    } catch (error) {
      console.warn(`Puzzle generation attempt ${attempts} failed:`, error);
    }
  }
  
  // Use best result if it meets at least the fallback minimum (3)
  if (!bestLevel || bestWordCount < CONFIG.FALLBACK_MIN_WORDS) {
    throw new Error(`Could not generate a valid puzzle after multiple attempts (language: ${language})`);
  }
  
  const level = bestLevel;
  
  // Convert crossword data to GridSlots
  const { placedWords } = level.crossword;
  
  // Log the puzzle words for debugging
  console.log('[PuzzleGen] Generated puzzle with words:', placedWords.map(pw => pw.word));
  
  // Calculate grid bounds
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  
  for (const pw of placedWords) {
    const endX = pw.direction === 'h' ? pw.x + pw.word.length - 1 : pw.x;
    const endY = pw.direction === 'v' ? pw.y + pw.word.length - 1 : pw.y;
    
    minX = Math.min(minX, pw.x);
    maxX = Math.max(maxX, endX);
    minY = Math.min(minY, pw.y);
    maxY = Math.max(maxY, endY);
  }
  
  // Create normalized slots (translate coordinates to start at 0,0)
  const slots: GridSlot[] = placedWords.map((pw, index) => ({
    id: `slot-${index}`,
    row: pw.y - minY,  // y maps to row
    col: pw.x - minX,  // x maps to col
    direction: pw.direction === 'h' ? 'horizontal' : 'vertical',
    length: pw.word.length,
    word: pw.word,
    filledLetters: '',
    solved: false,
    solvedBy: null,
  }));
  
  // Shuffle letters for display
  const letters = shuffleArray(level.letters);
  
  return {
    letters,
    slots,
    gridSize: {
      rows: maxY - minY + 1,
      cols: maxX - minX + 1,
    },
  };
}

/**
 * Generate puzzle and save to Firebase game room
 * Called by the "lower ID" player after match is created
 * 
 * @param gameId - The game ID to save the puzzle to
 * @param player1Id - The tempId of player1 (who starts first)
 * @param language - The language for the puzzle (default: 'en')
 */
export async function generateAndSavePuzzle(gameId: string, player1Id: string, language: SupportedLanguage = 'en'): Promise<void> {
  const puzzle = generatePuzzle(language);

  const ref = gameRef(gameId);
  await update(ref, {
    puzzle: puzzle,
    status: 'active',
    startedAt: Date.now(),
    language: language, // Store language in game room
    turn: {
      turnNumber: 1,
      startedAt: Date.now(),
      duration: 7000, // 7 seconds per turn
      currentPlayerId: player1Id, // Player1 always starts first
    },
  });
}
