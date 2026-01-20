/**
 * usePlayerId Hook
 * Generates and persists an anonymous player ID using UUID v4
 * Stored in localStorage for session persistence (no server-side tracking)
 */

import { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';

const PLAYER_ID_KEY = 'wordsofv_player_id';

/**
 * Hook to get or create a persistent anonymous player ID
 * @returns The player's temporary ID (UUID v4)
 */
export function usePlayerId(): string | null {
  const [playerId, setPlayerId] = useState<string | null>(null);

  useEffect(() => {
    // Check if we already have a player ID in localStorage
    let storedId = localStorage.getItem(PLAYER_ID_KEY);

    if (!storedId) {
      // Generate a new UUID if none exists
      storedId = uuidv4();
      localStorage.setItem(PLAYER_ID_KEY, storedId);
    }

    setPlayerId(storedId);
  }, []);

  return playerId;
}

/**
 * Utility function to get player ID synchronously (for non-React contexts)
 * @returns The player's temporary ID, creating one if needed
 */
export function getPlayerId(): string {
  let storedId = localStorage.getItem(PLAYER_ID_KEY);

  if (!storedId) {
    storedId = uuidv4();
    localStorage.setItem(PLAYER_ID_KEY, storedId);
  }

  return storedId;
}

/**
 * Utility function to clear the player ID (for testing or reset)
 */
export function clearPlayerId(): void {
  localStorage.removeItem(PLAYER_ID_KEY);
}
