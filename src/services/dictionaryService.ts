/**
 * Dictionary Service
 * 
 * Loads and manages word dictionaries from bundled text files.
 * Supports multiple languages (English, Russian).
 */

import type { SupportedLanguage } from '@/i18n';

// Import word lists as raw text (Vite handles this with ?raw suffix)
import enWordsRaw from '@/assets/languages/english/en5000.txt?raw';
import ruWordsRaw from '@/assets/languages/russian/ru5000.txt?raw';

/** Minimum word length for puzzle words (3-letter words allowed in crossword) */
const MIN_WORD_LENGTH = 3;

/** Minimum word length for bonus words (2-letter words allowed) */
const MIN_BONUS_WORD_LENGTH = 2;

/** Maximum word length for seed words */
const MAX_SEED_LENGTH = 8;

/** Language-specific regex patterns for valid characters */
const LANGUAGE_PATTERNS: Record<SupportedLanguage, RegExp> = {
  en: /^[A-Z]+$/,
  ru: /^[А-ЯЁ]+$/,
};

/**
 * Parse raw text into array of valid words
 * Filters to only alphabetic words of minimum length
 * The first line of the file contains the language code, skip it
 */
function parseWords(text: string, language: SupportedLanguage, minLength: number = MIN_WORD_LENGTH): string[] {
  const pattern = LANGUAGE_PATTERNS[language];
  return text
    .split(/\r?\n/)
    .slice(1) // Skip the first line (language code)
    .map(w => w.trim().toUpperCase())
    .filter(w => w.length >= minLength && pattern.test(w) && !w.includes(' '));
}

/** Cached dictionary state per language */
const dictionaries: Map<SupportedLanguage, string[]> = new Map();
const wordSets: Map<SupportedLanguage, Set<string>> = new Map();

/** Cached bonus word sets (includes 3-letter words) */
const bonusWordSets: Map<SupportedLanguage, Set<string>> = new Map();

/** Current active language */
let currentLanguage: SupportedLanguage = 'en';

/**
 * Initialize the dictionary for a specific language
 * Results are cached per language
 */
export function initDictionary(language: SupportedLanguage = 'en'): void {
  currentLanguage = language;
  
  if (dictionaries.has(language)) return; // Already initialized for this language

  let wordsRaw: string;
  switch (language) {
    case 'ru':
      wordsRaw = ruWordsRaw;
      break;
    case 'en':
    default:
      wordsRaw = enWordsRaw;
      break;
  }

  // Parse words for puzzles (4+ letters)
  const words = parseWords(wordsRaw, language, MIN_WORD_LENGTH);
  
  // Parse words for bonus validation (3+ letters)
  const bonusWords = parseWords(wordsRaw, language, MIN_BONUS_WORD_LENGTH);
  
  // Shuffle for randomness
  const shuffled = shuffleArray(words);
  dictionaries.set(language, shuffled);
  wordSets.set(language, new Set(shuffled));
  bonusWordSets.set(language, new Set(bonusWords));

  console.log(`Dictionary initialized for ${language} with ${shuffled.length} puzzle words and ${bonusWords.length} total words`);
}

/**
 * Set the current language for dictionary operations
 */
export function setDictionaryLanguage(language: SupportedLanguage): void {
  currentLanguage = language;
  initDictionary(language);
}

/**
 * Get the full dictionary array for the current language
 */
export function getDictionary(language?: SupportedLanguage): string[] {
  const lang = language ?? currentLanguage;
  if (!dictionaries.has(lang)) {
    initDictionary(lang);
  }
  return dictionaries.get(lang)!;
}

/**
 * Get the word set for fast lookups
 */
export function getWordSet(language?: SupportedLanguage): Set<string> {
  const lang = language ?? currentLanguage;
  if (!wordSets.has(lang)) {
    initDictionary(lang);
  }
  return wordSets.get(lang)!;
}

/**
 * Check if a word exists in the dictionary (4+ letters for puzzles)
 */
export function isValidWord(word: string, language?: SupportedLanguage): boolean {
  return getWordSet(language).has(word.toUpperCase());
}

/**
 * Get the bonus word set for fast lookups (includes 3-letter words)
 */
export function getBonusWordSet(language?: SupportedLanguage): Set<string> {
  const lang = language ?? currentLanguage;
  if (!bonusWordSets.has(lang)) {
    initDictionary(lang);
  }
  return bonusWordSets.get(lang)!;
}

/**
 * Check if a word is valid for bonus points (3+ letters)
 */
export function isValidBonusWord(word: string, language?: SupportedLanguage): boolean {
  return getBonusWordSet(language).has(word.toUpperCase());
}

/**
 * Get words filtered by length range
 */
export function getWordsByLength(minLen: number, maxLen: number, language?: SupportedLanguage): string[] {
  return getDictionary(language).filter(w => w.length >= minLen && w.length <= maxLen);
}

/**
 * Check if a word can be made from the given letters
 */
export function canMakeWord(word: string, letters: string[]): boolean {
  const letterCount = new Map<string, number>();
  for (const char of letters) {
    letterCount.set(char, (letterCount.get(char) || 0) + 1);
  }
  for (const char of word) {
    const count = letterCount.get(char) || 0;
    if (count === 0) return false;
    letterCount.set(char, count - 1);
  }
  return true;
}

/**
 * Find all valid subwords that can be made from the seed letters
 */
export function findSubwords(seed: string, language?: SupportedLanguage): string[] {
  const letters = seed.split('');
  const dict = getDictionary(language);
  const subwords: string[] = [];

  for (const word of dict) {
    if (word.length >= MIN_WORD_LENGTH && 
        word.length <= seed.length &&
        canMakeWord(word, letters)) {
      subwords.push(word);
    }
  }

  // Sort by length (descending) then alphabetically
  return subwords.sort((a, b) => b.length - a.length || a.localeCompare(b));
}

/**
 * Calculate a score for how "good" a seed word is
 * Prefers words with diverse, less common letters
 * Language-aware: uses appropriate letter frequency for each language
 */
export function getLetterScore(word: string, language?: SupportedLanguage): number {
  const lang = language ?? currentLanguage;
  
  // Letter frequency order (most common to least common)
  const commonLetters: Record<SupportedLanguage, string> = {
    en: 'ETAOINSHRDLCUMWFGYPBVKJXQZ',
    ru: 'ОЕАИНТСРВЛКМДПУЯЫЬГЗБЧЙХЖШЦЩЭЮФ',
  };
  
  const letters = commonLetters[lang];
  let score = 0;
  const seen = new Set<string>();

  for (const char of word) {
    if (!seen.has(char)) {
      const index = letters.indexOf(char);
      score += index >= 0 ? (letters.length - index) : letters.length;
      seen.add(char);
    }
  }
  // Bonus for unique letters
  score += seen.size * 5;
  return score;
}

/**
 * Select a good seed word for puzzle generation
 * Picks randomly from top-scored words within the length range
 */
export function selectSeedWord(minLen: number = 6, maxLen: number = MAX_SEED_LENGTH, language?: SupportedLanguage): string {
  const candidates = getWordsByLength(minLen, maxLen, language);

  if (candidates.length === 0) {
    throw new Error(`No valid seed words found for language: ${language ?? currentLanguage}`);
  }

  // Score all candidates
  const scored = candidates.map(word => ({ word, score: getLetterScore(word, language) }));
  scored.sort((a, b) => b.score - a.score);

  // Pick randomly from top 20% using crypto for better randomness
  const topCount = Math.max(1, Math.floor(scored.length * 0.2));
  const topCandidates = scored.slice(0, topCount);
  const randomIndex = Math.floor(Math.random() * topCandidates.length);
  const selected = topCandidates[randomIndex].word;
  
  console.log(`[PuzzleGen] Selected seed word: ${selected} (from ${topCandidates.length} candidates, lang: ${language ?? currentLanguage})`);
  return selected;
}

/**
 * Shuffle an array using Fisher-Yates algorithm
 */
export function shuffleArray<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
