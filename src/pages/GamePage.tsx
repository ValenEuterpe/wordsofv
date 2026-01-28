/**
 * GamePage - The main game view
 * Shows the crossword grid (top), letter wheel (bottom), scores, and timer
 * Responsive layout ensures no overlap on mobile
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { usePlayerId } from '@/hooks/usePlayerId';
import { useGameState } from '@/hooks/useGameState';
import { useLanguage } from '@/lib/LanguageContext';
import { gameRef, gameSelectionRef, update, set, onValue, off } from '@/lib/firebase';
import { isValidBonusWord, canMakeWord } from '@/services/dictionaryService';
import LetterWheel from '@/components/LetterWheel';
import GameBoard from '@/components/GameBoard';
import type { GridSlot, TurnState, SelectionState } from '@/lib/types';

type FeedbackType = 'none' | 'success' | 'error' | 'bonus';

/** Turn duration constant - 15 seconds per turn */
const TURN_DURATION_MS = 15000;

export default function GamePage() {
  const { gameId } = useParams<{ gameId: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const playerId = usePlayerId();
  const { loadingState, game, puzzle, turn, opponent, isSoloMode, error } = useGameState(gameId, playerId, language);
  
  // Timer state (counts down from turn duration)
  const [timeRemaining, setTimeRemaining] = useState<number>(15.0);
  // Current word being formed by swipe
  const [currentWord, setCurrentWord] = useState<string>('');
  // Feedback state for animations
  const [feedback, setFeedback] = useState<FeedbackType>('none');
  // Local puzzle state (for immediate UI updates before Firebase syncs)
  const [localSlots, setLocalSlots] = useState<GridSlot[] | null>(null);
  // Local grid size (cached to prevent undefined during re-renders)
  const [localGridSize, setLocalGridSize] = useState<{ rows: number; cols: number } | null>(null);
  // Track if we've already handled the current turn's timeout (prevent duplicate switches)
  const timeoutHandledRef = useRef<number>(0);
  // Track the local start time for each turn (to avoid clock skew issues between clients)
  const localTurnStartRef = useRef<number>(Date.now());
  // Track the last seen turn number to detect turn changes (start at -1 so first turn triggers reset)
  const lastTurnNumberRef = useRef<number>(-1);
  // Track opponent disconnect
  const [opponentLeft, setOpponentLeft] = useState<boolean>(false);
  
  // Local turn state for test mode (when no Firebase game exists)
  const [localTurn, setLocalTurn] = useState<TurnState | null>(null);
  
  
  // Track multiplayer scores locally to avoid stale closure issues
  // These are synced from Firebase but used for optimistic updates
  const [localPlayerScore, setLocalPlayerScore] = useState<number>(0);
  const [localOpponentScore, setLocalOpponentScore] = useState<number>(0);
  
  // Game over state for test mode
  const [localGameOver, setLocalGameOver] = useState<boolean>(false);
  
  // Track if we've already triggered game end (prevent duplicate updates)
  const gameEndHandledRef = useRef<boolean>(false);
  
  // Track bonus words already used (can't submit same bonus word twice) - synced from Firebase
  const [usedBonusWords, setUsedBonusWords] = useState<Set<string>>(new Set());
  
  // Track hints used this game (max 3 per player)
  const [hintsUsedCount, setHintsUsedCount] = useState<number>(0);
  
  // Track if bonus word was already used by opponent (for feedback)
  const [bonusWordAlreadyUsed, setBonusWordAlreadyUsed] = useState<boolean>(false);
  
  // Opponent's current letter wheel selection (for live preview)
  const [opponentSelection, setOpponentSelection] = useState<number[]>([]);
  
  // Use Firebase turn if available, otherwise use local turn for solo mode
  const activeTurn = turn ?? localTurn;

  // Determine if it's the local player's turn
  // In solo mode (isSoloMode), it's always the player's turn
  const isMyTurn = activeTurn?.currentPlayerId === playerId || (isSoloMode && localTurn !== null);

  // Get opponent's player ID for turn switching
  const opponentId = opponent?.tempId ?? null;

  // Sync local slots and gridSize with puzzle from Firebase
  // Use JSON.stringify to detect deep changes in slots (for opponent's updates)
  const puzzleSlotsJson = puzzle ? JSON.stringify(puzzle.slots) : null;
  
  useEffect(() => {
    if (puzzle) {
      setLocalSlots(puzzle.slots);
      setLocalGridSize(puzzle.gridSize);
    }
  }, [puzzleSlotsJson, puzzle]);

  // Sync multiplayer scores from Firebase to local state
  // This ensures we always have fresh scores for optimistic updates
  useEffect(() => {
    if (game) {
      const p1Score = game.players.player1?.score ?? 0;
      const p2Score = game.players.player2?.score ?? 0;
      const isLocalPlayer1 = game.players.player1?.tempId === playerId;
      
      setLocalPlayerScore(isLocalPlayer1 ? p1Score : p2Score);
      setLocalOpponentScore(isLocalPlayer1 ? p2Score : p1Score);
      
      // Sync used bonus words from Firebase (shared between both players)
      if (game.usedBonusWords) {
        setUsedBonusWords(new Set(game.usedBonusWords));
      }
      
      // Sync hints used count from Firebase
      if (game.hintsUsed) {
        const myHintsUsed = isLocalPlayer1 ? game.hintsUsed.player1 : game.hintsUsed.player2;
        setHintsUsedCount(myHintsUsed ?? 0);
      }
    }
  }, [game, playerId]);

  // Track if player is intentionally leaving (navigation) vs just effect cleanup
  const isLeavingRef = useRef<boolean>(false);
  
  // Cleanup: Mark game as finished when player leaves (refresh, close tab, navigate away)
  useEffect(() => {
    if (!game || !gameId || !playerId || game.status === 'finished') return;

    const handlePlayerLeave = () => {
      // Mark the game as finished when this player leaves
      const ref = gameRef(gameId);
      const opponentIdValue = game.players.player1?.tempId === playerId 
        ? game.players.player2?.tempId 
        : game.players.player1?.tempId;
      
      // Use sendBeacon for reliable delivery on page unload
      // Since we can't use sendBeacon with Firebase SDK, we'll do a quick update
      update(ref, {
        status: 'finished',
        endedAt: Date.now(),
        winnerId: opponentIdValue || null, // Opponent wins if they exist
      }).catch(() => {}); // Ignore errors on unload
    };

    // Listen for page unload (refresh, close tab)
    window.addEventListener('beforeunload', handlePlayerLeave);
    
    // Cleanup listener on unmount
    return () => {
      window.removeEventListener('beforeunload', handlePlayerLeave);
      // Only trigger leave if we're actually navigating away (isLeavingRef is set)
      // Don't trigger on effect re-runs due to dependency changes
    };
  }, [game, gameId, playerId]);

  // Handle intentional navigation away (clicking Exit link)
  const handleExitClick = useCallback(() => {
    if (!game || !gameId || !playerId || game.status === 'finished') return;
    
    isLeavingRef.current = true;
    const ref = gameRef(gameId);
    const opponentIdValue = game.players.player1?.tempId === playerId 
      ? game.players.player2?.tempId 
      : game.players.player1?.tempId;
    
    update(ref, {
      status: 'finished',
      endedAt: Date.now(),
      winnerId: opponentIdValue || null,
    }).catch(() => {});
  }, [game, gameId, playerId]);

  // Initialize local turn for solo mode (no Firebase game)
  useEffect(() => {
    if (isSoloMode && playerId && localTurn === null) {
      setLocalTurn({
        turnNumber: 1,
        startedAt: Date.now(),
        duration: TURN_DURATION_MS,
        currentPlayerId: playerId,
      });
    }
  }, [isSoloMode, playerId, localTurn]);

  /**
   * Switch to the next player's turn
   * Called after a correct word submission or timeout
   */
  const switchTurn = useCallback(async (nextPlayerId: string) => {
    if (!gameId || !game || !turn) return;

    const newTurn: TurnState = {
      turnNumber: turn.turnNumber + 1,
      startedAt: Date.now(),
      duration: TURN_DURATION_MS,
      currentPlayerId: nextPlayerId,
    };

    try {
      const ref = gameRef(gameId);
      await update(ref, { turn: newTurn });
    } catch (err) {
      console.error('Failed to switch turn:', err);
    }
  }, [gameId, game, turn]);

  // Detect turn changes and reset local timer
  // This avoids clock skew issues between clients by using local time for countdown
  useEffect(() => {
    if (!activeTurn) return;
    
    // If turn number changed, reset our local timer start
    if (activeTurn.turnNumber !== lastTurnNumberRef.current) {
      lastTurnNumberRef.current = activeTurn.turnNumber;
      localTurnStartRef.current = Date.now();
      setTimeRemaining(TURN_DURATION_MS / 1000);
    }
  }, [activeTurn?.turnNumber]);

  // Timer countdown effect with timeout handling
  useEffect(() => {
    if (!activeTurn) {
      setTimeRemaining(15.0);
      return;
    }

    const updateTimer = () => {
      // Use local turn start time to avoid clock skew between clients
      const elapsed = Date.now() - localTurnStartRef.current;
      const remaining = Math.max(0, (activeTurn.duration - elapsed) / 1000);
      setTimeRemaining(remaining);

      // Handle timeout - only the current player triggers the switch
      // to avoid race conditions between both players
      if (remaining === 0 && isMyTurn && opponentId && timeoutHandledRef.current !== activeTurn.turnNumber) {
        timeoutHandledRef.current = activeTurn.turnNumber;
        
        // Apply timeout penalty (-1 point) to current player
        if (game && playerId) {
          const isLocalPlayer1 = game.players.player1?.tempId === playerId;
          const scorePath = isLocalPlayer1 ? 'players/player1/score' : 'players/player2/score';
          // Use localPlayerScore for optimistic update to avoid stale closure issues
          const newScore = Math.max(0, localPlayerScore - 1);
          
          // Optimistically update local score immediately
          setLocalPlayerScore(newScore);
          
          const ref = gameRef(gameId!);
          update(ref, {
            [scorePath]: newScore, // -1 for timeout, minimum 0
          }).catch(err => console.error('Failed to apply timeout penalty:', err));
        }
        
        // Switch turn to opponent when time runs out
        switchTurn(opponentId);
      }
      
      // For solo mode: reset turn when timer expires (no opponent to switch to)
      // Note: In solo mode, timer is hidden and no penalty - just reset the turn
      if (remaining === 0 && isSoloMode && playerId && timeoutHandledRef.current !== activeTurn.turnNumber) {
        timeoutHandledRef.current = activeTurn.turnNumber;
        
        // Reset turn for solo mode (no score penalty)
        setLocalTurn({
          turnNumber: activeTurn.turnNumber + 1,
          startedAt: Date.now(),
          duration: TURN_DURATION_MS,
          currentPlayerId: playerId,
        });
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 100);

    return () => clearInterval(interval);
  }, [activeTurn, isMyTurn, opponentId, switchTurn, game, playerId, localPlayerScore, isSoloMode]);

  // Clear feedback after animation
  useEffect(() => {
    if (feedback !== 'none') {
      const timer = setTimeout(() => setFeedback('none'), 500);
      return () => clearTimeout(timer);
    }
  }, [feedback]);

  // Detect opponent disconnect by tracking their presence/activity
  // If opponent was in the game but is now missing (game exists but opponent data gone), they left
  useEffect(() => {
    if (!game || !gameId || !playerId || game.status === 'finished') return;
    
    // Check if opponent exists in the game
    const player1Id = game.players.player1?.tempId;
    const player2Id = game.players.player2?.tempId;
    const isPlayer1 = player1Id === playerId;
    const opponentExists = isPlayer1 ? !!player2Id : !!player1Id;
    
    // If both players were in the game (status is 'active') but now opponent is gone
    if (game.status === 'active' && !opponentExists && !opponentLeft) {
      setOpponentLeft(true);
      
      // Mark game as finished with current player as winner
      const ref = gameRef(gameId);
      update(ref, {
        status: 'finished',
        endedAt: Date.now(),
        winnerId: playerId,
      }).catch(err => console.error('Failed to end game after opponent left:', err));
    }
  }, [game, gameId, playerId, opponentLeft]);

  // Detect game end - when all words are solved
  useEffect(() => {
    if (!localSlots || localSlots.length === 0 || gameEndHandledRef.current) return;
    
    const allSolved = localSlots.every(slot => slot.solved);
    if (!allSolved) return;
    
    gameEndHandledRef.current = true;
    
    // Handle game end for Firebase games
    if (game && gameId && playerId) {
      const player1Score = game.players.player1?.score ?? 0;
      const player2Score = game.players.player2?.score ?? 0;
      
      // Determine winner
      let winnerId: string | null = null;
      if (player1Score > player2Score) {
        winnerId = game.players.player1?.tempId ?? null;
      } else if (player2Score > player1Score) {
        winnerId = game.players.player2?.tempId ?? null;
      }
      // If scores are equal, winnerId stays null (draw)
      
      // Only one player should update the game status (player1)
      const isLocalPlayer1 = game.players.player1?.tempId === playerId;
      if (isLocalPlayer1) {
        const ref = gameRef(gameId);
        update(ref, {
          status: 'finished',
          endedAt: Date.now(),
          winnerId: winnerId,
        }).catch(err => console.error('Failed to end game:', err));
      }
    } else {
      // Test mode: set local game over
      setLocalGameOver(true);
    }
  }, [localSlots, game, gameId, playerId]);

  // Handle word submission from wheel
  const handleWordSubmit = useCallback(async (word: string) => {
    if (word.length < 2 || !localSlots || !gameId || !playerId) return;
    
    // Check if it's the player's turn (skip check in solo mode)
    if (!isSoloMode && !isMyTurn) {
      setFeedback('error');
      setCurrentWord('');
      return;
    }
    
    const upperWord = word.toUpperCase();
    const letters = puzzle?.letters ?? [];
    
    // Log valid words for debugging
    const validWords = localSlots.filter(s => !s.solved).map(s => s.word);
    console.log(`[WordSubmit] Submitted: "${upperWord}" | Valid words: [${validWords.join(', ')}]`);
    
    // Find a matching unsolved slot
    const matchingSlotIndex = localSlots.findIndex(
      (slot) => slot.word.toUpperCase() === upperWord && !slot.solved
    );

    if (matchingSlotIndex !== -1) {
      // Word is a puzzle word! Update local state immediately for responsive UI
      const updatedSlots = localSlots.map((slot, index) => {
        if (index === matchingSlotIndex) {
          return {
            ...slot,
            solved: true,
            solvedBy: playerId,
            filledLetters: upperWord,
          };
        }
        return slot;
      });

      setLocalSlots(updatedSlots);
      setFeedback('success');
      setCurrentWord('');

      // Update Firebase (for multiplayer games) or local state (for solo mode)
      if (!isSoloMode && game) {
        try {
          const ref = gameRef(gameId);
          
          // Determine which player to update score for
          const isLocalPlayer1 = game.players.player1?.tempId === playerId;
          const scorePath = isLocalPlayer1 ? 'players/player1/score' : 'players/player2/score';
          // Use localPlayerScore for optimistic update to avoid stale closure issues
          const newScore = localPlayerScore + 1;
          
          // Optimistically update local score immediately
          setLocalPlayerScore(newScore);
          
          await update(ref, {
            [`puzzle/slots/${matchingSlotIndex}/solved`]: true,
            [`puzzle/slots/${matchingSlotIndex}/solvedBy`]: playerId,
            [`puzzle/slots/${matchingSlotIndex}/filledLetters`]: upperWord,
            [scorePath]: newScore, // +1 for correct word
          });
          
          // Switch turn to opponent after successful word
          if (opponentId) {
            await switchTurn(opponentId);
          }
        } catch (err) {
          console.error('Failed to update Firebase:', err);
        }
      }
      // Solo mode: no scoring, just visual feedback
      return;
    }
    
    // Word not in puzzle - check if it's a valid bonus word
    // Must be: valid dictionary word (2+ letters), can be made from letters, not already used as bonus
    // Also check if this word was a puzzle word (already solved) - don't give bonus for re-typing solved words
    const isPuzzleWord = localSlots.some(slot => slot.word.toUpperCase() === upperWord);
    if (isPuzzleWord) {
      // This is a puzzle word (already solved) - just highlight it on the grid, no bonus
      console.log(`[WordSubmit] "${upperWord}" is a puzzle word (already solved) - highlighting only`);
      // TODO: Could add visual highlight feedback here
      setFeedback('error');
      setCurrentWord('');
      return;
    }
    
    const isInDictionary = isValidBonusWord(upperWord, language);
    const canMakeFromLetters = canMakeWord(upperWord, letters);
    const alreadyUsed = usedBonusWords.has(upperWord);
    
    // Check if already used by either player (shared list from Firebase)
    if (isInDictionary && canMakeFromLetters && alreadyUsed) {
      // Show "already used" feedback
      console.log(`[WordSubmit] ALREADY USED - "${upperWord}" bonus word was already claimed`);
      setBonusWordAlreadyUsed(true);
      setFeedback('error');
      setCurrentWord('');
      // Clear the "already used" flag after a delay
      setTimeout(() => setBonusWordAlreadyUsed(false), 1500);
      return;
    }
    
    if (isInDictionary && canMakeFromLetters && !alreadyUsed) {
      // Bonus word! +0.5 points
      console.log(`[WordSubmit] BONUS - "${upperWord}" is a valid dictionary word (+0.5)`);
      
      setUsedBonusWords(prev => new Set(prev).add(upperWord));
      setFeedback('bonus');
      setCurrentWord('');
      
      // Update score and shared bonus words list
      if (!isSoloMode && game) {
        try {
          const ref = gameRef(gameId);
          const isLocalPlayer1 = game.players.player1?.tempId === playerId;
          const scorePath = isLocalPlayer1 ? 'players/player1/score' : 'players/player2/score';
          // Use localPlayerScore for optimistic update to avoid stale closure issues
          const newScore = localPlayerScore + 0.5;
          
          // Optimistically update local score immediately
          setLocalPlayerScore(newScore);
          
          // Update both score and shared usedBonusWords list
          const currentBonusWords = game.usedBonusWords ?? [];
          await update(ref, {
            [scorePath]: newScore, // +0.5 for bonus word
            usedBonusWords: [...currentBonusWords, upperWord], // Add to shared list
          });
          
          // Switch turn to opponent after bonus word
          if (opponentId) {
            await switchTurn(opponentId);
          }
        } catch (err) {
          console.error('Failed to update Firebase:', err);
        }
      }
      // Solo mode: no scoring for bonus words, just visual feedback
      return;
    }
    
    // Word not valid - show error feedback
    console.log(`[WordSubmit] REJECTED - "${upperWord}" not in puzzle and not a valid bonus word`);
    setFeedback('error');
    setCurrentWord('');
  }, [localSlots, gameId, playerId, game, isMyTurn, opponentId, switchTurn, puzzle?.letters, language, usedBonusWords, localPlayerScore, isSoloMode]);

  // Handle selection change (live preview)
  const handleSelectionChange = useCallback((word: string) => {
    setCurrentWord(word);
  }, []);

  // Handle hint button - reveals one random empty cell
  const handleHint = useCallback(async () => {
    if (!localSlots || !playerId) return;
    
    // Check if player can use hint (max 3 per game, must be their turn)
    // Solo mode: hints are free (no score cost)
    // Multiplayer: hints cost 0.5 points
    if (hintsUsedCount >= 3) return;
    if (!isSoloMode && !isMyTurn) return;
    if (!isSoloMode && localPlayerScore < 0.5) return;
    
    // Find all empty cells across all unsolved words
    const emptyCells: { slotIndex: number; letterIndex: number; letter: string }[] = [];
    
    localSlots.forEach((slot, slotIndex) => {
      if (slot.solved) return;
      
      const word = slot.word.toUpperCase();
      const filled = slot.filledLetters || '';
      
      for (let i = 0; i < word.length; i++) {
        // Check if this letter position is empty (not yet revealed)
        if (!filled[i] || filled[i] === ' ') {
          emptyCells.push({
            slotIndex,
            letterIndex: i,
            letter: word[i],
          });
        }
      }
    });
    
    if (emptyCells.length === 0) return; // No empty cells to reveal
    
    // Pick a random empty cell
    const randomCell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
    const slot = localSlots[randomCell.slotIndex];
    const word = slot.word.toUpperCase();
    
    // Build the new filledLetters string with the revealed letter
    let newFilledLetters = slot.filledLetters || ' '.repeat(word.length);
    // Ensure filledLetters is the right length
    while (newFilledLetters.length < word.length) {
      newFilledLetters += ' ';
    }
    // Replace the character at the revealed position
    newFilledLetters = 
      newFilledLetters.substring(0, randomCell.letterIndex) + 
      randomCell.letter + 
      newFilledLetters.substring(randomCell.letterIndex + 1);
    
    // Update local state immediately for responsive UI
    const updatedSlots = localSlots.map((s, index) => {
      if (index === randomCell.slotIndex) {
        return { ...s, filledLetters: newFilledLetters };
      }
      return s;
    });
    setLocalSlots(updatedSlots);
    setHintsUsedCount(prev => prev + 1);
    
    // Deduct 0.5 points
    if (!isSoloMode && game && gameId) {
      try {
        const ref = gameRef(gameId);
        const isLocalPlayer1 = game.players.player1?.tempId === playerId;
        const scorePath = isLocalPlayer1 ? 'players/player1/score' : 'players/player2/score';
        const hintsPath = isLocalPlayer1 ? 'hintsUsed/player1' : 'hintsUsed/player2';
        const newScore = Math.max(0, localPlayerScore - 0.5);
        const newHintsUsed = hintsUsedCount + 1;
        
        // Optimistically update local score
        setLocalPlayerScore(newScore);
        
        await update(ref, {
          [`puzzle/slots/${randomCell.slotIndex}/filledLetters`]: newFilledLetters,
          [scorePath]: newScore,
          [hintsPath]: newHintsUsed,
        });
      } catch (err) {
        console.error('Failed to update hint:', err);
      }
    }
    // Solo mode: hints are free, no score deduction
  }, [localSlots, playerId, game, gameId, isMyTurn, hintsUsedCount, localPlayerScore, isSoloMode]);

  // Broadcast selection indices to Firebase for opponent to see
  const handleSelectionIndicesChange = useCallback((indices: number[]) => {
    // Only broadcast in multiplayer mode when it's our turn
    if (!gameId || !playerId || !game) return;
    
    // Only broadcast when it's our turn (opponent should see what we're doing)
    if (!isMyTurn) return;
    
    const selectionRef = gameSelectionRef(gameId, playerId);
    const selectionState: SelectionState = {
      selectedIndices: indices,
      updatedAt: Date.now(),
    };
    
    // Use set for quick updates (overwrites previous selection)
    set(selectionRef, indices.length > 0 ? selectionState : null).catch(() => {
      // Ignore errors for selection sync - it's not critical
    });
  }, [gameId, playerId, game, isMyTurn]);

  // Subscribe to opponent's selection for live preview
  useEffect(() => {
    // Only subscribe in multiplayer mode
    if (!gameId || !opponentId || !game) {
      setOpponentSelection([]);
      return;
    }
    
    const selectionRef = gameSelectionRef(gameId, opponentId);
    
    onValue(selectionRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val() as SelectionState;
        // Only show opponent selection when it's THEIR turn (not ours)
        if (!isMyTurn) {
          setOpponentSelection(data.selectedIndices || []);
        }
      } else {
        setOpponentSelection([]);
      }
    });
    
    return () => {
      off(selectionRef);
    };
  }, [gameId, opponentId, game, isMyTurn]);

  // Clear opponent selection when it becomes our turn (they finished their move)
  useEffect(() => {
    if (isMyTurn) {
      setOpponentSelection([]);
    }
  }, [isMyTurn]);

  // If game is finished and we just loaded (not from playing), redirect to home
  // This handles the case where a player returns to an old finished game URL
  useEffect(() => {
    if (loadingState === 'ready' && game?.status === 'finished' && !localSlots) {
      // Game was already finished when we loaded - redirect to home
      navigate('/');
    }
  }, [loadingState, game?.status, localSlots, navigate]);

  // Loading state
  if (loadingState === 'loading') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-800 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 border-4 border-yellow-400/30 border-t-yellow-400 rounded-full animate-spin mx-auto"></div>
          <p className="text-white text-lg">{t('game.loadingGame')}</p>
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
          <p className="text-white text-xl">{error || t('game.gameNotFound')}</p>
          <Link
            to="/"
            className="inline-block px-6 py-3 bg-yellow-400 hover:bg-yellow-300 text-purple-900 font-bold rounded-full"
          >
            {t('common.backToHome')}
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
            <h1 className="text-3xl font-bold text-white">{t('game.settingUp')}</h1>
            <p className="text-purple-300">{t('game.settingUpSubtitle')}</p>
          </div>
          
          {/* Game Info */}
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6 max-w-sm mx-auto">
            <p className="text-sm text-purple-300 mb-2">{t('game.gameId')}</p>
            <p className="text-white font-mono text-sm bg-black/20 rounded px-3 py-2 break-all">
              {gameId ?? t('common.loading')}
            </p>
          </div>
          
          {/* Cancel Button */}
          <Link
            to="/"
            className="inline-block px-6 py-3 bg-white/10 hover:bg-white/20 text-white font-medium rounded-full transition-colors duration-200"
          >
            {t('common.cancel')}
          </Link>
        </div>
      </div>
    );
  }

  // Use local tracked scores for display (avoids stale closure issues)
  // For multiplayer: use localPlayerScore which is synced from Firebase and updated optimistically
  // Solo mode: no scoring
  const playerScore = localPlayerScore;
  const opponentScore = game ? localOpponentScore : 0;
  const letters = puzzle?.letters ?? [];
  const isWaitingForPuzzle = !localSlots || !localGridSize;
  
  // Check if game is finished
  const isGameOver = game?.status === 'finished' || localGameOver;
  const winnerId = game?.winnerId ?? null;
  const isWinner = winnerId === playerId;
  const isDraw = isGameOver && winnerId === null;

  // Game Over Screen
  if (isGameOver) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-800 flex flex-col items-center justify-center p-4">
        <div className="text-center space-y-8 max-w-md">
          {/* Trophy/Result Icon */}
          <div className="text-8xl">
            {isSoloMode ? '🎉' : isDraw ? '🤝' : isWinner ? '🏆' : '😔'}
          </div>
          
          {/* Result Text */}
          <div className="space-y-2">
            <h1 className="text-4xl font-bold text-white">
              {isSoloMode 
                ? t('gameOver.youWin')
                : isDraw ? t('gameOver.draw') : isWinner ? t('gameOver.youWin') : t('gameOver.youLose')}
            </h1>
            <p className="text-purple-300">
              {isSoloMode
                ? t('gameOver.winMessage')
                : opponentLeft
                  ? t('gameOver.opponentLeft')
                  : isDraw 
                    ? t('gameOver.drawMessage')
                    : isWinner 
                      ? t('gameOver.winMessage')
                      : t('gameOver.loseMessage')}
            </p>
          </div>
          
          {/* Final Scores - Only show in multiplayer */}
          {!isSoloMode && (
            <div className="flex justify-center gap-8">
              <div className="text-center">
                <p className="text-purple-300 text-sm mb-2">{t('game.you')}</p>
                <div className="rounded-xl px-6 py-4 bg-yellow-400/30 ring-2 ring-yellow-400">
                  <p className="text-4xl font-bold text-white">{Number.isInteger(playerScore) ? playerScore : playerScore.toFixed(1)}</p>
                </div>
              </div>
              <div className="text-center">
                <p className="text-purple-300 text-sm mb-2">{t('game.opponent')}</p>
                <div className={`rounded-xl px-6 py-4 ${
                  !isWinner && !isDraw ? 'bg-purple-400/30 ring-2 ring-purple-400' : 'bg-white/10'
                }`}>
                  <p className="text-4xl font-bold text-white">{Number.isInteger(opponentScore) ? opponentScore : opponentScore.toFixed(1)}</p>
                </div>
              </div>
            </div>
          )}
          
          {/* Actions */}
          <div className="flex flex-col gap-3">
            {isSoloMode ? (
              <Link
                to="/game/solo"
                onClick={() => window.location.reload()}
                className="px-8 py-4 bg-yellow-400 hover:bg-yellow-300 text-purple-900 font-bold text-xl rounded-full shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200"
              >
                {t('common.playAgain')}
              </Link>
            ) : (
              <Link
                to="/queue"
                className="px-8 py-4 bg-yellow-400 hover:bg-yellow-300 text-purple-900 font-bold text-xl rounded-full shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200"
              >
                {t('common.playAgain')}
              </Link>
            )}
            <Link
              to="/"
              className="px-6 py-3 bg-white/10 hover:bg-white/20 text-white font-medium rounded-full transition-colors duration-200"
            >
              {t('common.backToHome')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-800 flex flex-col overflow-hidden">
      {/* Header - Fixed height */}
      <header className="flex items-center justify-between px-4 py-2 shrink-0">
        <Link 
          to="/"
          onClick={handleExitClick}
          className="text-white/70 hover:text-white transition-colors text-sm"
        >
          ← {t('common.exit')}
        </Link>
        <h1 className="text-lg font-bold text-white">
          {t('home.title')} <span className="text-yellow-400">{t('home.titleHighlight')}</span>
        </h1>
        <div className="text-xs text-purple-300 capitalize">{isSoloMode ? t('singlePlayer.practice') : gameStatus}</div>
      </header>

      {/* Score Board - Fixed height */}
      <div className="flex justify-center items-center gap-4 px-4 py-2 shrink-0">
        {/* Solo mode: just show practice indicator, no scores */}
        {isSoloMode ? (
          <div className="text-center">
            <p className="text-purple-300 text-xs mb-1">{t('singlePlayer.practice')}</p>
            <div className="backdrop-blur-sm rounded-lg px-6 py-2 bg-white/10">
              <p className="text-xl text-purple-200">🎯 {t('singlePlayer.practice')}</p>
            </div>
          </div>
        ) : (
          <>
            {/* Local Player Score */}
            <div className="text-center">
              <p className="text-purple-300 text-xs mb-1">{t('game.you')}</p>
              <div className={`backdrop-blur-sm rounded-lg px-4 py-2 transition-all duration-300 ${
                isMyTurn ? 'bg-yellow-400/30 ring-2 ring-yellow-400' : 'bg-white/10'
              }`}>
                <p className="text-2xl font-bold text-white">{Number.isInteger(playerScore) ? playerScore : playerScore.toFixed(1)}</p>
              </div>
              {isMyTurn && <p className="text-yellow-400 text-xs mt-1 font-medium">{t('game.yourTurn')}</p>}
            </div>

            {/* Timer */}
            <div className="text-center">
              <div className={`rounded-full w-16 h-16 flex items-center justify-center border-4 transition-all duration-300 ${
                timeRemaining <= 2 ? 'border-red-400 bg-red-400/20' : 
                isMyTurn ? 'border-yellow-400 bg-yellow-400/20' : 'border-purple-400 bg-purple-400/20'
              }`}>
                <p className={`text-xl font-bold ${
                  timeRemaining <= 2 ? 'text-red-400' : 
                  isMyTurn ? 'text-yellow-400' : 'text-purple-400'
                }`}>
                  {timeRemaining.toFixed(1)}
                </p>
              </div>
            </div>

            {/* Opponent Score */}
            <div className="text-center">
              <p className="text-purple-300 text-xs mb-1">{t('game.opponent')}</p>
              <div className={`backdrop-blur-sm rounded-lg px-4 py-2 transition-all duration-300 ${
                !isMyTurn && game ? 'bg-purple-400/30 ring-2 ring-purple-400' : 'bg-white/10'
              }`}>
                <p className="text-2xl font-bold text-white">{Number.isInteger(opponentScore) ? opponentScore : opponentScore.toFixed(1)}</p>
              </div>
              {!isMyTurn && game && <p className="text-purple-400 text-xs mt-1 font-medium">{t('game.theirTurn')}</p>}
            </div>
          </>
        )}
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
                  <p className="text-white font-medium">{t('game.generatingPuzzle')}</p>
                  <p className="text-purple-300 text-xs mt-1">{t('game.generatingPuzzleSubtitle')}</p>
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
          } ${
            feedback === 'bonus' ? 'bg-yellow-500/50' : ''
          }`}>
            {currentWord ? (
              <p className="text-white text-xl font-bold tracking-widest">{currentWord}</p>
            ) : (
              <p className="text-white/40 text-sm">
                {feedback === 'success' ? t('game.correct') : 
                 feedback === 'error' ? (bonusWordAlreadyUsed ? t('game.alreadyUsed') : t('game.tryAgain')) : 
                 feedback === 'bonus' ? t('game.bonus') : 
                 t('game.swipeToSpell')}
              </p>
            )}
          </div>
        </div>

        {/* Bottom Half: Letter Wheel with Hint Button */}
        <div className="flex justify-center items-center py-2 shrink-0 gap-4">
          {letters.length > 0 && !isWaitingForPuzzle ? (
            <>
              {/* Hint Button - Left side */}
              <div className="flex flex-col items-center">
                <button
                  onClick={handleHint}
                  disabled={
                    hintsUsedCount >= 3 || 
                    (!isSoloMode && localPlayerScore < 0.5) ||
                    (!isSoloMode && !isMyTurn)
                  }
                  className={`w-14 h-14 rounded-full flex flex-col items-center justify-center transition-all duration-200 ${
                    hintsUsedCount >= 3 || (!isSoloMode && localPlayerScore < 0.5) || (!isSoloMode && !isMyTurn)
                      ? 'bg-white/10 text-white/30 cursor-not-allowed'
                      : 'bg-yellow-400/20 hover:bg-yellow-400/40 text-yellow-400 hover:scale-110 active:scale-95'
                  }`}
                  title={t('game.hint')}
                >
                  <span className="text-xl">💡</span>
                  <span className="text-xs font-bold">{3 - hintsUsedCount}</span>
                </button>
                {/* Only show cost in multiplayer mode */}
                {!isSoloMode && <span className="text-xs text-purple-300 mt-1">{t('game.hintCost')}</span>}
              </div>

              {/* Letter Wheel - Center */}
              <div className={`relative transition-all duration-300 ${!isMyTurn && game ? 'opacity-50' : ''}`}>
                <LetterWheel
                  letters={letters}
                  onWordSubmit={handleWordSubmit}
                  onSelectionChange={handleSelectionChange}
                  onSelectionIndicesChange={handleSelectionIndicesChange}
                  size={Math.min(180, window.innerWidth - 80)}
                  disabled={!isMyTurn && game !== null}
                  opponentSelection={opponentSelection}
                />
                {!isMyTurn && game && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <p className="text-white/80 text-sm font-medium bg-black/50 px-3 py-1 rounded-full">
                      {t('game.waitForTurn')}
                    </p>
                  </div>
                )}
              </div>

              {/* Empty spacer for symmetry */}
              <div className="w-14"></div>
            </>
          ) : (
            <div className="w-44 h-44 rounded-full bg-white/10 border-2 border-white/20 flex flex-col items-center justify-center gap-2">
              <div className="w-6 h-6 border-2 border-purple-300/30 border-t-purple-300 rounded-full animate-spin"></div>
              <p className="text-purple-300 text-xs">{t('game.loadingLetters')}</p>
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
