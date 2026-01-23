/**
 * QueuePage - Matchmaking waiting room
 * Players wait here until paired with an opponent
 * 
 * Race condition handling: "Lower ID wins" strategy
 * - When two players see each other, only the one with the lexicographically
 *   lower ID creates the game. This is deterministic and prevents duplicates.
 */

import { useEffect, useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { v4 as uuidv4 } from 'uuid';
import { usePlayerId } from '@/hooks/usePlayerId';
import { useLanguage } from '@/lib/LanguageContext';
import {
  queueByLanguageRef,
  queueEntryRef,
  gameRef,
  gamesRef,
  set,
  remove,
  onValue,
  off,
} from '@/lib/firebase';
import { generateAndSavePuzzle } from '@/services/puzzleService';
import type { QueueEntry, GameRoom, Player } from '@/lib/types';

type MatchStatus = 'joining' | 'waiting' | 'matched' | 'error';

export default function QueuePage() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const playerId = usePlayerId();
  const navigate = useNavigate();
  const [status, setStatus] = useState<MatchStatus>('joining');
  const [error, setError] = useState<string | null>(null);
  
  // Track if we've already found a match to prevent duplicate processing
  const matchedRef = useRef(false);
  // Track if component is mounted for cleanup
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!playerId) return;

    let queueUnsubscribe: (() => void) | null = null;
    let gamesUnsubscribe: (() => void) | null = null;

    const joinQueue = async () => {
      try {
        // Add ourselves to the language-specific queue
        const entry: QueueEntry = {
          tempId: playerId,
          joinedAt: Date.now(),
        };
        await set(queueEntryRef(playerId, language), entry);
        
        if (!mountedRef.current) return;
        setStatus('waiting');

        // Listen for changes to the language-specific queue
        queueUnsubscribe = onValue(queueByLanguageRef(language), async (snapshot) => {
          if (!mountedRef.current || matchedRef.current) return;

          const queueData = snapshot.val() as Record<string, QueueEntry> | null;
          if (!queueData) return;

          // Verify we are still in the queue (we might have been removed)
          if (!queueData[playerId]) return;

          // Get all players in queue except ourselves
          const otherPlayers = Object.values(queueData).filter(
            (entry) => entry.tempId !== playerId
          );

          if (otherPlayers.length === 0) return;

          // Sort by joinedAt to get the earliest player (FIFO)
          otherPlayers.sort((a, b) => a.joinedAt - b.joinedAt);
          const opponent = otherPlayers[0];

          // Double-check opponent is still in the queue data (not stale)
          if (!queueData[opponent.tempId]) return;

          // Race condition prevention: Only the player with the lower ID creates the game
          // This is deterministic - given two IDs, the same one always "wins"
          const shouldCreateGame = playerId < opponent.tempId;

          if (shouldCreateGame) {
            // We are responsible for creating the game
            matchedRef.current = true;
            
            try {
              const gameId = uuidv4();
              const now = Date.now();

              const player1: Player = {
                tempId: playerId,
                score: 0,
                joinedAt: now,
              };

              const player2: Player = {
                tempId: opponent.tempId,
                score: 0,
                joinedAt: now,
              };

              const newGame: GameRoom = {
                gameId,
                status: 'waiting', // Will become 'active' when puzzle is set
                players: {
                  player1,
                  player2,
                },
                puzzle: null,
                turn: null,
                createdAt: now,
                startedAt: null,
                endedAt: null,
                winnerId: null,
              };

              // Create the game
              await set(gameRef(gameId), newGame);

              // Generate and save the puzzle (since we're the game creator)
              // Player1 (us, the lower ID) starts first
              // Pass language for correct dictionary
              await generateAndSavePuzzle(gameId, playerId, language);

              // Remove both players from queue
              await Promise.all([
                remove(queueEntryRef(playerId, language)),
                remove(queueEntryRef(opponent.tempId, language)),
              ]);

              if (!mountedRef.current) return;
              setStatus('matched');
              
              // Navigate to game
              navigate(`/game/${gameId}`);
            } catch (err) {
              console.error('Error creating game:', err);
              matchedRef.current = false;
              if (mountedRef.current) {
                setError(t('queue.failedToCreate'));
                setStatus('error');
              }
            }
          }
          // If we're not responsible for creating the game, we wait for it to appear
        });

        // Also listen for games where we're a player (in case opponent creates it)
        gamesUnsubscribe = onValue(gamesRef(), (snapshot) => {
          if (!mountedRef.current || matchedRef.current) return;

          const gamesData = snapshot.val() as Record<string, GameRoom> | null;
          if (!gamesData) return;

          // Find an ACTIVE game where we're player1 or player2
          // Only navigate when status is 'active' (puzzle is ready)
          // Ignore 'waiting' games (puzzle still being generated) and 'finished' games
          const ourGame = Object.values(gamesData).find(
            (game) =>
              game.status === 'active' &&
              (game.players.player1?.tempId === playerId ||
               game.players.player2?.tempId === playerId)
          );

          if (ourGame) {
            matchedRef.current = true;
            setStatus('matched');
            
            // Remove ourselves from queue (in case we're still there)
            remove(queueEntryRef(playerId, language)).catch(() => {});
            
            // Navigate to game
            navigate(`/game/${ourGame.gameId}`);
          }
        });

      } catch (err) {
        console.error('Error joining queue:', err);
        if (mountedRef.current) {
          setError(t('queue.failedToJoin'));
          setStatus('error');
        }
      }
    };

    joinQueue();

    // Cleanup: Remove from queue when leaving the page
    return () => {
      if (queueUnsubscribe) {
        off(queueByLanguageRef(language));
      }
      if (gamesUnsubscribe) {
        off(gamesRef());
      }
      // Only remove from queue if we haven't matched
      if (!matchedRef.current) {
        remove(queueEntryRef(playerId, language)).catch(() => {});
      }
    };
  }, [playerId, navigate, language, t]);

  const statusMessages: Record<MatchStatus, { title: string; subtitle: string }> = {
    joining: { title: t('queue.joining'), subtitle: t('queue.joiningSubtitle') },
    waiting: { title: t('queue.waiting'), subtitle: t('queue.waitingSubtitle') },
    matched: { title: t('queue.matched'), subtitle: t('queue.matchedSubtitle') },
    error: { title: t('queue.error'), subtitle: error || t('queue.errorSubtitle') },
  };

  const { title, subtitle } = statusMessages[status];

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-800 flex flex-col items-center justify-center p-4">
      <div className="text-center space-y-8">
        {/* Searching Animation */}
        <div className="relative">
          <div className="w-24 h-24 border-4 border-yellow-400/30 rounded-full mx-auto"></div>
          {status !== 'error' && (
            <div className="absolute inset-0 w-24 h-24 border-4 border-transparent border-t-yellow-400 rounded-full mx-auto animate-spin"></div>
          )}
          {status === 'matched' && (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-4xl">✓</span>
            </div>
          )}
          {status === 'error' && (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-4xl text-red-400">✗</span>
            </div>
          )}
        </div>
        
        {/* Status Text */}
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-white">{title}</h1>
          <p className="text-purple-300">{subtitle}</p>
        </div>
        
        {/* Player Info */}
        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6 max-w-sm mx-auto">
          <p className="text-sm text-purple-300 mb-2">{t('queue.yourPlayerId')}</p>
          <p className="text-white font-mono text-sm bg-black/20 rounded px-3 py-2 break-all">
            {playerId ?? t('queue.generating')}
          </p>
        </div>
        
        {/* Cancel Button */}
        <Link
          to="/"
          className="inline-block px-6 py-3 bg-white/10 hover:bg-white/20 text-white font-medium rounded-full transition-colors duration-200"
        >
          {status === 'error' ? t('common.goBack') : t('common.cancel')}
        </Link>
      </div>
    </div>
  );
}
