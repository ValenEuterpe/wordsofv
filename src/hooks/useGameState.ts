/**
 * useGameState Hook
 * Subscribes to real-time game data from Firebase
 * Provides local/opponent player identification and game state
 */

import { useState, useEffect, useMemo } from 'react';
import { gameRef, onValue, off } from '@/lib/firebase';
import type { GameRoom, Player, Puzzle, TurnState } from '@/lib/types';

/** Loading states for the game */
export type GameLoadingState = 'loading' | 'ready' | 'not_found' | 'error';

/** Return type for the useGameState hook */
export interface UseGameStateReturn {
  /** Current loading state */
  loadingState: GameLoadingState;
  /** The full game room data */
  game: GameRoom | null;
  /** The puzzle data (letters, slots, grid size) */
  puzzle: Puzzle | null;
  /** Current turn state */
  turn: TurnState | null;
  /** The local player (based on playerId) */
  localPlayer: Player | null;
  /** The opponent player */
  opponent: Player | null;
  /** Whether the local player is player1 */
  isPlayer1: boolean;
  /** Error message if any */
  error: string | null;
}

/** Test puzzle for development when no puzzle exists in DB */
const TEST_PUZZLE: Puzzle = {
  letters: ['W', 'O', 'R', 'D', 'S', 'V', 'E'],
  slots: [
    {
      id: 'slot-1',
      row: 0,
      col: 0,
      direction: 'horizontal',
      length: 5,
      word: 'WORDS',
      filledLetters: '',
      solved: false,
      solvedBy: null,
    },
    {
      id: 'slot-2',
      row: 0,
      col: 0,
      direction: 'vertical',
      length: 4,
      word: 'WORD',
      filledLetters: '',
      solved: false,
      solvedBy: null,
    },
    {
      id: 'slot-3',
      row: 2,
      col: 2,
      direction: 'horizontal',
      length: 4,
      word: 'REDO',
      filledLetters: '',
      solved: false,
      solvedBy: null,
    },
  ],
  gridSize: {
    rows: 6,
    cols: 6,
  },
};

/**
 * Hook to subscribe to game state from Firebase
 * @param gameId - The game ID to subscribe to
 * @param playerId - The local player's ID
 * @returns Game state and player information
 */
export function useGameState(
  gameId: string | undefined,
  playerId: string | null
): UseGameStateReturn {
  const [loadingState, setLoadingState] = useState<GameLoadingState>('loading');
  const [game, setGame] = useState<GameRoom | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!gameId) {
      setLoadingState('not_found');
      setError('No game ID provided');
      return;
    }

    setLoadingState('loading');
    setError(null);

    const ref = gameRef(gameId);

    onValue(
      ref,
      (snapshot) => {
        if (!snapshot.exists()) {
          // In development, allow testing without a real game
          // Set to 'ready' so we can use the test puzzle
          setLoadingState('ready');
          setGame(null);
          setError(null);
          return;
        }

        const gameData = snapshot.val() as GameRoom;
        setGame(gameData);
        setLoadingState('ready');
        setError(null);
      },
      (err) => {
        console.error('Error subscribing to game:', err);
        setLoadingState('error');
        setError('Failed to load game data');
      }
    );

    return () => {
      off(ref);
    };
  }, [gameId]);

  // Derive player information
  const { localPlayer, opponent, isPlayer1 } = useMemo(() => {
    if (!game || !playerId) {
      return { localPlayer: null, opponent: null, isPlayer1: false };
    }

    const { player1, player2 } = game.players;

    if (player1?.tempId === playerId) {
      return {
        localPlayer: player1,
        opponent: player2,
        isPlayer1: true,
      };
    } else if (player2?.tempId === playerId) {
      return {
        localPlayer: player2,
        opponent: player1,
        isPlayer1: false,
      };
    }

    // Player not found in game
    return { localPlayer: null, opponent: null, isPlayer1: false };
  }, [game, playerId]);

  // Use test puzzle if no puzzle exists (for development)
  const puzzle = useMemo(() => {
    if (game?.puzzle) {
      return game.puzzle;
    }
    // Return test puzzle for development
    return TEST_PUZZLE;
  }, [game?.puzzle]);

  const turn = game?.turn ?? null;

  return {
    loadingState,
    game,
    puzzle,
    turn,
    localPlayer,
    opponent,
    isPlayer1,
    error,
  };
}
