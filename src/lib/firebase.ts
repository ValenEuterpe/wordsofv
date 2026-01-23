/**
 * Firebase Frontend SDK Initialization
 * Configures Firebase app and Realtime Database for Words of V
 * No Auth or Analytics per privacy-first design
 */

import { initializeApp } from 'firebase/app';
import type { FirebaseApp } from 'firebase/app';
import {
  getDatabase,
  ref,
  set,
  get,
  push,
  update,
  remove,
  onValue,
  onChildAdded,
  onChildChanged,
  onChildRemoved,
  off,
  query,
  orderByChild,
  limitToFirst,
} from 'firebase/database';
import type { Database, DatabaseReference } from 'firebase/database';

/**
 * Firebase configuration from environment variables
 * Values must be set in .env file with VITE_FIREBASE_ prefix
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Validate required config
if (!firebaseConfig.databaseURL) {
  console.error('Firebase: Missing VITE_FIREBASE_DATABASE_URL in environment variables');
}

/** Initialize Firebase App */
const app: FirebaseApp = initializeApp(firebaseConfig);

/** Realtime Database instance */
const db: Database = getDatabase(app);

/**
 * Database reference helpers for common paths
 */

/** Reference to the matchmaking queue: /queue (all languages) */
const queueRef = (): DatabaseReference => ref(db, 'queue');

/** Reference to a language-specific queue: /queue/{language} */
const queueByLanguageRef = (language: string): DatabaseReference => ref(db, `queue/${language}`);

/** Reference to a specific queue entry: /queue/{language}/{tempId} */
const queueEntryRef = (tempId: string, language: string = 'en'): DatabaseReference => ref(db, `queue/${language}/${tempId}`);

/** Reference to all games: /games */
const gamesRef = (): DatabaseReference => ref(db, 'games');

/** Reference to a specific game room: /games/{gameId} */
const gameRef = (gameId: string): DatabaseReference => ref(db, `games/${gameId}`);

/** Reference to a game's players: /games/{gameId}/players */
const gamePlayersRef = (gameId: string): DatabaseReference => ref(db, `games/${gameId}/players`);

/** Reference to a game's puzzle: /games/{gameId}/puzzle */
const gamePuzzleRef = (gameId: string): DatabaseReference => ref(db, `games/${gameId}/puzzle`);

/** Reference to a game's turn state: /games/{gameId}/turn */
const gameTurnRef = (gameId: string): DatabaseReference => ref(db, `games/${gameId}/turn`);

/** Reference to a player's selection state: /games/{gameId}/selections/{playerId} */
const gameSelectionRef = (gameId: string, playerId: string): DatabaseReference => ref(db, `games/${gameId}/selections/${playerId}`);

// Export Firebase instances
export { app, db };

// Export database reference helpers
export {
  queueRef,
  queueByLanguageRef,
  queueEntryRef,
  gamesRef,
  gameRef,
  gamePlayersRef,
  gamePuzzleRef,
  gameTurnRef,
  gameSelectionRef,
};

// Re-export commonly used Firebase database functions
// This allows importing from one place: import { ref, set, onValue } from '@/lib/firebase'
export {
  ref,
  set,
  get,
  push,
  update,
  remove,
  onValue,
  onChildAdded,
  onChildChanged,
  onChildRemoved,
  off,
  query,
  orderByChild,
  limitToFirst,
};

// Re-export types for convenience
export type { Database, DatabaseReference };
