/**
 * Puzzle Library
 * Hardcoded high-quality 7-letter word sets with their valid sub-words
 * Each puzzle has letters that can form multiple intersecting words
 */

export interface PuzzleTemplate {
  /** The 7 letters available (can have duplicates) */
  letters: string[];
  /** All valid words that can be formed from these letters */
  words: string[];
}

/**
 * Curated puzzle templates
 * Each has 7 letters and 4-8 valid words of varying lengths (3-7 letters)
 */
export const PUZZLE_TEMPLATES: PuzzleTemplate[] = [
  {
    letters: ['K', 'I', 'T', 'C', 'H', 'E', 'N'],
    words: ['KITCHEN', 'THICKEN', 'THICK', 'THINK', 'KNIFE', 'INCH', 'ITCH', 'KITE', 'CITE', 'NICK', 'THEN', 'CHIN', 'TECH'],
  },
  {
    letters: ['G', 'A', 'R', 'D', 'E', 'N', 'S'],
    words: ['GARDENS', 'DANGER', 'GANDER', 'GRADES', 'GRANDS', 'RANGES', 'SANDER', 'GRANDE', 'SAND', 'RANG', 'DEAR', 'DENS', 'EARN', 'GEARS'],
  },
  {
    letters: ['W', 'I', 'N', 'T', 'E', 'R', 'S'],
    words: ['WINTERS', 'WRITES', 'TWINES', 'INERTS', 'TWINS', 'WRIST', 'RINSE', 'TIRES', 'WIRES', 'STEW', 'NEWS', 'WINS', 'RENT', 'NEST'],
  },
  {
    letters: ['P', 'L', 'A', 'N', 'E', 'T', 'S'],
    words: ['PLANETS', 'PLATES', 'PLANTS', 'STAPLE', 'SLANT', 'PLANE', 'PLANT', 'STEAL', 'TALES', 'PLATE', 'LANES', 'PASTE', 'PETAL', 'LAST'],
  },
  {
    letters: ['C', 'O', 'A', 'S', 'T', 'E', 'R'],
    words: ['COASTER', 'COATERS', 'REACTOR', 'CREATOR', 'COATS', 'COAST', 'ROAST', 'CARTS', 'TRACE', 'CRATE', 'STORE', 'TEARS', 'STARE', 'OARS'],
  },
  {
    letters: ['S', 'T', 'O', 'R', 'I', 'E', 'S'],
    words: ['STORIES', 'SORTIES', 'ROSIEST', 'TOSSIER', 'STORE', 'TIRES', 'RIOTS', 'TRIES', 'ROSES', 'SITES', 'SORTS', 'REST', 'TIES', 'SORE'],
  },
  {
    letters: ['M', 'A', 'S', 'T', 'E', 'R', 'S'],
    words: ['MASTERS', 'STREAMS', 'SMARTER', 'MASTER', 'STREAM', 'MASTS', 'SMART', 'STARS', 'STEAM', 'TEAMS', 'TRAMS', 'MATS', 'RATS', 'ARTS'],
  },
  {
    letters: ['L', 'E', 'A', 'D', 'E', 'R', 'S'],
    words: ['LEADERS', 'DEALERS', 'READERS', 'LEADER', 'DEALER', 'READER', 'SEALED', 'LEADS', 'READS', 'DEALS', 'DEAR', 'SEED', 'SLED', 'ERAS'],
  },
  {
    letters: ['T', 'R', 'A', 'I', 'N', 'E', 'R'],
    words: ['TRAINER', 'TERRAIN', 'RETRAIN', 'TRAIN', 'RATER', 'INTER', 'INERT', 'RAIN', 'TIRE', 'RENT', 'NEAR', 'RATE', 'TEAR', 'ANTI'],
  },
  {
    letters: ['B', 'R', 'I', 'D', 'G', 'E', 'S'],
    words: ['BRIDGES', 'BRIDES', 'DEBRIS', 'BRIDGE', 'RIDES', 'BIRDS', 'GRIDS', 'RIDGE', 'BRIDE', 'BIDES', 'GIBES', 'RIBS', 'DIGS', 'BEDS'],
  },
];

/**
 * Get a random puzzle template
 */
export function getRandomPuzzle(): PuzzleTemplate {
  const index = Math.floor(Math.random() * PUZZLE_TEMPLATES.length);
  return PUZZLE_TEMPLATES[index];
}

/**
 * Shuffle an array (Fisher-Yates)
 */
export function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}
