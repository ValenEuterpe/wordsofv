/**
 * useGameState Hook
 * Subscribes to real-time game data from Firebase
 * Provides local/opponent player identification and game state
 */

import { useState, useEffect, useMemo, useRef } from 'react';
import { gameRef, onValue, off } from '@/lib/firebase';
import { generatePuzzle } from '@/services/puzzleService';
import type { GameRoom, Player, Puzzle, TurnState } from '@/lib/types';
import type { SupportedLanguage } from '@/i18n';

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
  /** Whether this is a solo/practice mode game (no Firebase game) */
  isSoloMode: boolean;
  /** Error message if any */
  error: string | null;
}

/**
 * Hook to subscribe to game state from Firebase
 * @param gameId - The game ID to subscribe to
 * @param playerId - The local player's ID
 * @param language - The language for puzzle generation (solo mode)
 * @returns Game state and player information
 */
export function useGameState(
  gameId: string | undefined,
  playerId: string | null,
  language: SupportedLanguage = 'en'
): UseGameStateReturn {
  const [loadingState, setLoadingState] = useState<GameLoadingState>('loading');
  const [game, setGame] = useState<GameRoom | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Store generated puzzle for solo/offline mode (persists across re-renders)
  const [soloPuzzle, setSoloPuzzle] = useState<Puzzle | null>(null);
  // Track the language used for the generated puzzle
  const generatedLanguageRef = useRef<SupportedLanguage | null>(null);
  // Use a ref to track if puzzle was already generated (avoids stale closure issues)
  const puzzleGeneratedRef = useRef<boolean>(false);
  
  // Explicitly detect solo mode by gameId (not by Firebase game existence)
  const isSoloGameId = gameId === 'solo';

  useEffect(() => {
    if (!gameId) {
      setLoadingState('not_found');
      setError('No game ID provided');
      return;
    }

    // Reset puzzle generated flag when language changes
    if (generatedLanguageRef.current !== language) {
      puzzleGeneratedRef.current = false;
    }
    
    // Solo mode: generate puzzle locally, don't connect to Firebase
    if (isSoloGameId) {
      // Only set loading if we need to generate a new puzzle
      if (!puzzleGeneratedRef.current || generatedLanguageRef.current !== language) {
        setLoadingState('loading');
        try {
          const newPuzzle = generatePuzzle(language);
          setSoloPuzzle(newPuzzle);
          generatedLanguageRef.current = language;
          puzzleGeneratedRef.current = true;
        } catch (err) {
          console.error('Failed to generate puzzle:', err);
          setLoadingState('error');
          setError('Failed to generate puzzle');
          return;
        }
      }
      setLoadingState('ready');
      setGame(null);
      setError(null);
      return; // Don't subscribe to Firebase for solo mode
    }
    
    // Multiplayer mode: set loading before Firebase subscription
    setLoadingState('loading');
    setError(null);

    const ref = gameRef(gameId);

    onValue(
      ref,
      (snapshot) => {
        if (!snapshot.exists()) {
          // No game in Firebase - generate a puzzle for offline play
          // Only regenerate if language changed or no puzzle exists yet
          // Use ref to avoid stale closure issues
          if (!puzzleGeneratedRef.current || generatedLanguageRef.current !== language) {
            try {
              const newPuzzle = generatePuzzle(language);
              setSoloPuzzle(newPuzzle);
              generatedLanguageRef.current = language;
              puzzleGeneratedRef.current = true;
            } catch (err) {
              console.error('Failed to generate puzzle:', err);
              setLoadingState('error');
              setError('Failed to generate puzzle');
              return;
            }
          }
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
  }, [gameId, language, isSoloGameId]);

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

  // Use Firebase puzzle if available, otherwise use generated puzzle for solo mode
  const puzzle = useMemo(() => {
    if (game?.puzzle) {
      return game.puzzle;
    }
    // Return dynamically generated puzzle for solo/offline play
    return soloPuzzle;
  }, [game?.puzzle, soloPuzzle]);

  const turn = game?.turn ?? null;
  
  // Solo mode is explicitly when gameId is 'solo' (not just when game is null)
  // This ensures solo mode works correctly even if /games/solo exists in Firebase
  const isSoloMode = gameId === 'solo' && loadingState === 'ready';

  return {
    loadingState,
    game,
    puzzle,
    turn,
    localPlayer,
    opponent,
    isPlayer1,
    isSoloMode,
    error,
  };
}
