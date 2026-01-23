/**
 * Core TypeScript interfaces for Words of V
 * Defines data structures for players, puzzles, game state, and matchmaking
 */

/** Game status states */
export type GameStatus = 'waiting' | 'active' | 'finished';

/** Direction of a word in the crossword grid */
export type SlotDirection = 'horizontal' | 'vertical';

/**
 * A player in the game
 * Uses temporary client-generated UUID for anonymity
 */
export interface Player {
  /** Client-generated UUID stored in localStorage */
  tempId: string;
  /** Current score in the match */
  score: number;
  /** Timestamp when player joined (for ordering/timeout) */
  joinedAt: number;
}

/**
 * A single word slot in the crossword grid
 * Represents a blank space where a valid word can be placed
 */
export interface GridSlot {
  /** Unique identifier for this slot */
  id: string;
  /** Starting row position (0-indexed) */
  row: number;
  /** Starting column position (0-indexed) */
  col: number;
  /** Direction the word extends */
  direction: SlotDirection;
  /** Number of letters in this word */
  length: number;
  /** The correct word for this slot (hidden from client, used for validation) */
  word: string;
  /** Letters that have been filled in (empty string if unsolved) */
  filledLetters: string;
  /** Whether this slot has been solved */
  solved: boolean;
  /** tempId of the player who solved it (null if unsolved) */
  solvedBy: string | null;
}

/**
 * The puzzle configuration for a game
 * Generated server-side by Cloud Functions
 */
export interface Puzzle {
  /** The scrambled letters available to form words (3-7 letters) */
  letters: string[];
  /** All word slots in the crossword grid */
  slots: GridSlot[];
  /** Grid dimensions */
  gridSize: {
    rows: number;
    cols: number;
  };
}

/**
 * Represents the current turn state
 */
export interface TurnState {
  /** Turn number (starts at 1) */
  turnNumber: number;
  /** Timestamp when the current turn started */
  startedAt: number;
  /** Turn duration in milliseconds (5000-7000ms) */
  duration: number;
  /** tempId of the player whose turn it currently is */
  currentPlayerId: string;
}

/**
 * A game room - the main DB node for a match
 * Stored at /games/{gameId} in Firebase Realtime Database
 */
export interface GameRoom {
  /** Unique game identifier */
  gameId: string;
  /** Current game status */
  status: GameStatus;
  /** Players in the game (max 2) */
  players: {
    player1: Player | null;
    player2: Player | null;
  };
  /** The puzzle for this game */
  puzzle: Puzzle | null;
  /** Current turn state */
  turn: TurnState | null;
  /** Timestamp when the game room was created */
  createdAt: number;
  /** Timestamp when the game started (both players joined) */
  startedAt: number | null;
  /** Timestamp when the game ended */
  endedAt: number | null;
  /** Winner's tempId (null if draw or ongoing) */
  winnerId: string | null;
  /** Bonus words already claimed by either player (shared list) */
  usedBonusWords?: string[];
  /** Hints used by each player in this game (max 3 each) */
  hintsUsed?: {
    player1: number;
    player2: number;
  };
}

/**
 * A player waiting in the matchmaking queue
 * Stored at /queue/{tempId} in Firebase Realtime Database
 */
export interface QueueEntry {
  /** Client-generated UUID */
  tempId: string;
  /** Timestamp when player joined the queue */
  joinedAt: number;
}

/**
 * Word submission from a player
 * Sent to Cloud Functions for validation
 */
export interface WordSubmission {
  /** The game this submission belongs to */
  gameId: string;
  /** Player making the submission */
  tempId: string;
  /** The slot being attempted */
  slotId: string;
  /** The word being submitted */
  word: string;
  /** Timestamp of submission */
  submittedAt: number;
}

/**
 * Result of a word submission validation
 * Returned from Cloud Functions
 */
export interface SubmissionResult {
  /** Whether the submission was valid and accepted */
  success: boolean;
  /** Error message if failed */
  error?: string;
  /** Points awarded/deducted */
  pointsDelta: number;
}

/**
 * Real-time selection state for live opponent wheel preview
 * Stored at /games/{gameId}/selections/{playerId}
 */
export interface SelectionState {
  /** Indices of currently selected letters (order matters for path drawing) */
  selectedIndices: number[];
  /** Timestamp of last update (for ordering/staleness detection) */
  updatedAt: number;
}
