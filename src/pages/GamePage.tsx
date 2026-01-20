/**
 * GamePage - The main game view
 * Shows the crossword grid (top), letter wheel (bottom), scores, and timer
 * Responsive layout ensures no overlap on mobile
 */

import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { usePlayerId } from '@/hooks/usePlayerId';
import { useGameState } from '@/hooks/useGameState';
import { gameRef, update } from '@/lib/firebase';
import LetterWheel from '@/components/LetterWheel';
import GameBoard from '@/components/GameBoard';
import type { GridSlot } from '@/lib/types';

type FeedbackType = 'none' | 'success' | 'error';

export default function GamePage() {
  const { gameId } = useParams<{ gameId: string }>();
  const playerId = usePlayerId();
  const { loadingState, game, puzzle, turn, localPlayer, opponent, error } = useGameState(gameId, playerId);
  
  // Timer state (counts down from turn duration)
  const [timeRemaining, setTimeRemaining] = useState<number>(5.0);
  // Current word being formed by swipe
  const [currentWord, setCurrentWord] = useState<string>('');
  // Feedback state for animations
  const [feedback, setFeedback] = useState<FeedbackType>('none');
  // Local puzzle state (for immediate UI updates before Firebase syncs)
  const [localSlots, setLocalSlots] = useState<GridSlot[] | null>(null);
  // Local grid size (cached to prevent undefined during re-renders)
  const [localGridSize, setLocalGridSize] = useState<{ rows: number; cols: number } | null>(null);

  // Sync local slots and gridSize with puzzle from Firebase
  useEffect(() => {
    if (puzzle) {
      setLocalSlots(puzzle.slots);
      setLocalGridSize(puzzle.gridSize);
    }
  }, [puzzle]);

  // Timer countdown effect
  useEffect(() => {
    if (!turn) {
      setTimeRemaining(5.0);
      return;
    }

    const updateTimer = () => {
      const elapsed = Date.now() - turn.startedAt;
      const remaining = Math.max(0, (turn.duration - elapsed) / 1000);
      setTimeRemaining(remaining);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 100);

    return () => clearInterval(interval);
  }, [turn]);

  // Clear feedback after animation
  useEffect(() => {
    if (feedback !== 'none') {
      const timer = setTimeout(() => setFeedback('none'), 500);
      return () => clearTimeout(timer);
    }
  }, [feedback]);

  // Handle word submission from wheel
  const handleWordSubmit = useCallback(async (word: string) => {
    if (word.length < 2 || !localSlots || !gameId || !playerId) return;
    
    // Find a matching unsolved slot
    const matchingSlotIndex = localSlots.findIndex(
      (slot) => slot.word.toUpperCase() === word.toUpperCase() && !slot.solved
    );

    if (matchingSlotIndex === -1) {
      // Word not found or already solved - show error feedback
      setFeedback('error');
      setCurrentWord('');
      return;
    }

    // Word is correct! Update local state immediately for responsive UI
    const updatedSlots = localSlots.map((slot, index) => {
      if (index === matchingSlotIndex) {
        return {
          ...slot,
          solved: true,
          solvedBy: playerId,
          filledLetters: word.toUpperCase(),
        };
      }
      return slot;
    });

    setLocalSlots(updatedSlots);
    setFeedback('success');
    setCurrentWord('');

    // Update Firebase (for real games)
    if (game) {
      try {
        const ref = gameRef(gameId);
        await update(ref, {
          [`puzzle/slots/${matchingSlotIndex}/solved`]: true,
          [`puzzle/slots/${matchingSlotIndex}/solvedBy`]: playerId,
          [`puzzle/slots/${matchingSlotIndex}/filledLetters`]: word.toUpperCase(),
        });
      } catch (err) {
        console.error('Failed to update Firebase:', err);
      }
    }
  }, [localSlots, gameId, playerId, game]);

  // Handle selection change (live preview)
  const handleSelectionChange = useCallback((word: string) => {
    setCurrentWord(word);
  }, []);

  // Loading state
  if (loadingState === 'loading') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-800 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 border-4 border-yellow-400/30 border-t-yellow-400 rounded-full animate-spin mx-auto"></div>
          <p className="text-white text-lg">Loading game...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (loadingState === 'not_found' || loadingState === 'error') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-800 flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-6xl">😕</p>
          <p className="text-white text-xl">{error || 'Game not found'}</p>
          <Link
            to="/"
            className="inline-block px-6 py-3 bg-yellow-400 hover:bg-yellow-300 text-purple-900 font-bold rounded-full"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  // Waiting for opponent / puzzle state
  // Only show waiting screen if there's a real game that's waiting for puzzle
  // If game is null (test mode), skip to game screen with test puzzle
  const gameStatus = game?.status ?? 'waiting';
  const isWaitingForGame = game !== null && gameStatus === 'waiting' && !game?.puzzle;
  
  if (isWaitingForGame) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-800 flex items-center justify-center p-4">
        <div className="text-center space-y-8">
          {/* Waiting Animation */}
          <div className="relative">
            <div className="w-24 h-24 border-4 border-yellow-400/30 rounded-full mx-auto"></div>
            <div className="absolute inset-0 w-24 h-24 border-4 border-transparent border-t-yellow-400 rounded-full mx-auto animate-spin"></div>
          </div>
          
          {/* Status Text */}
          <div className="space-y-2">
            <h1 className="text-3xl font-bold text-white">Setting Up Game...</h1>
            <p className="text-purple-300">Generating puzzle and preparing the board</p>
          </div>
          
          {/* Game Info */}
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6 max-w-sm mx-auto">
            <p className="text-sm text-purple-300 mb-2">Game ID</p>
            <p className="text-white font-mono text-sm bg-black/20 rounded px-3 py-2 break-all">
              {gameId ?? 'Loading...'}
            </p>
          </div>
          
          {/* Cancel Button */}
          <Link
            to="/"
            className="inline-block px-6 py-3 bg-white/10 hover:bg-white/20 text-white font-medium rounded-full transition-colors duration-200"
          >
            Cancel
          </Link>
        </div>
      </div>
    );
  }

  const localScore = localPlayer?.score ?? 0;
  const opponentScore = opponent?.score ?? 0;
  const letters = puzzle?.letters ?? [];
  const isWaitingForPuzzle = !localSlots || !localGridSize;

  return (
    <div className="h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-800 flex flex-col overflow-hidden">
      {/* Header - Fixed height */}
      <header className="flex items-center justify-between px-4 py-2 shrink-0">
        <Link 
          to="/"
          className="text-white/70 hover:text-white transition-colors text-sm"
        >
          ← Exit
        </Link>
        <h1 className="text-lg font-bold text-white">
          Words of <span className="text-yellow-400">V</span>
        </h1>
        <div className="text-xs text-purple-300 capitalize">{gameStatus}</div>
      </header>

      {/* Score Board - Fixed height */}
      <div className="flex justify-center items-center gap-4 px-4 py-2 shrink-0">
        {/* Local Player Score */}
        <div className="text-center">
          <p className="text-purple-300 text-xs mb-1">You</p>
          <div className="bg-white/10 backdrop-blur-sm rounded-lg px-4 py-2">
            <p className="text-2xl font-bold text-white">{localScore}</p>
          </div>
        </div>

        {/* Timer */}
        <div className="text-center">
          <div className={`rounded-full w-16 h-16 flex items-center justify-center border-4 ${
            timeRemaining <= 2 ? 'border-red-400 bg-red-400/20' : 'border-yellow-400 bg-yellow-400/20'
          }`}>
            <p className={`text-xl font-bold ${timeRemaining <= 2 ? 'text-red-400' : 'text-yellow-400'}`}>
              {timeRemaining.toFixed(1)}
            </p>
          </div>
        </div>

        {/* Opponent Score */}
        <div className="text-center">
          <p className="text-purple-300 text-xs mb-1">Opponent</p>
          <div className="bg-white/10 backdrop-blur-sm rounded-lg px-4 py-2">
            <p className="text-2xl font-bold text-white">{opponentScore}</p>
          </div>
        </div>
      </div>

      {/* Main Game Area - Flex grow with grid on top, wheel on bottom */}
      <div className="flex-1 flex flex-col min-h-0 px-4 pb-2">
        
        {/* Top Half: Word Grid */}
        <div className="flex-1 flex items-center justify-center min-h-0">
          <div className={`bg-white/10 backdrop-blur-sm rounded-xl p-2 w-full max-w-xs aspect-square transition-all duration-200 ${
            feedback === 'success' ? 'animate-flash-success' : ''
          }`}>
            {localSlots && localGridSize ? (
              <GameBoard
                slots={localSlots}
                gridSize={localGridSize}
                localPlayerId={playerId ?? undefined}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-4">
                <div className="w-10 h-10 border-4 border-yellow-400/30 border-t-yellow-400 rounded-full animate-spin"></div>
                <div className="text-center">
                  <p className="text-white font-medium">Generating Puzzle...</p>
                  <p className="text-purple-300 text-xs mt-1">This may take a moment</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Current Word Display */}
        <div className="flex justify-center py-2 shrink-0">
          <div className={`bg-black/30 backdrop-blur-sm rounded-full px-6 py-2 min-w-32 text-center transition-all duration-200 ${
            feedback === 'error' ? 'animate-shake bg-red-500/50' : ''
          } ${
            feedback === 'success' ? 'bg-green-500/50' : ''
          }`}>
            {currentWord ? (
              <p className="text-white text-xl font-bold tracking-widest">{currentWord}</p>
            ) : (
              <p className="text-white/40 text-sm">
                {feedback === 'success' ? '✓ Correct!' : feedback === 'error' ? '✗ Try again' : 'Swipe to spell'}
              </p>
            )}
          </div>
        </div>

        {/* Bottom Half: Letter Wheel */}
        <div className="flex justify-center items-center py-2 shrink-0">
          {letters.length > 0 && !isWaitingForPuzzle ? (
            <LetterWheel
              letters={letters}
              onWordSubmit={handleWordSubmit}
              onSelectionChange={handleSelectionChange}
              size={Math.min(180, window.innerWidth - 80)}
            />
          ) : (
            <div className="w-44 h-44 rounded-full bg-white/10 border-2 border-white/20 flex flex-col items-center justify-center gap-2">
              <div className="w-6 h-6 border-2 border-purple-300/30 border-t-purple-300 rounded-full animate-spin"></div>
              <p className="text-purple-300 text-xs">Loading letters...</p>
            </div>
          )}
        </div>
      </div>

      {/* Footer - Fixed height */}
      <footer className="px-4 py-1 text-center shrink-0">
        <p className="text-xs text-purple-400/70">
          Game: <span className="font-mono">{gameId?.slice(0, 8) || 'unknown'}</span>
        </p>
      </footer>
    </div>
  );
}
