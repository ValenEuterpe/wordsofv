/**
 * Firebase Cloud Functions for Words of V
 * Handles puzzle generation and game logic
 */

import {setGlobalOptions} from "firebase-functions";
import * as logger from "firebase-functions/logger";
import {onValueCreated} from "firebase-functions/v2/database";
import {initializeApp} from "firebase-admin/app";
import {getDatabase} from "firebase-admin/database";
import {generatePuzzle} from "./puzzleGenerator";

// Initialize Firebase Admin
initializeApp();

// For cost control, you can set the maximum number of containers that can be
// running at the same time. This helps mitigate the impact of unexpected
// traffic spikes by instead downgrading performance. This limit is a
// per-function limit. You can override the limit for each function using the
// `maxInstances` option in the function's options, e.g.
// `onRequest({ maxInstances: 5 }, (req, res) => { ... })`.
// NOTE: setGlobalOptions does not apply to functions using the v1 API. V1
// functions should each use functions.runWith({ maxInstances: 10 }) instead.
// In the v1 API, each function can only serve one request per container, so
// this will be the maximum concurrent request count.
setGlobalOptions({maxInstances: 10});

/**
 * Triggered when a new game is created in the database
 * Generates a puzzle and updates the game to 'active' status
 */
export const onGameCreated = onValueCreated(
  {
    ref: "/games/{gameId}",
    region: "us-central1",
  },
  async (event) => {
    const gameId = event.params.gameId;
    const gameData = event.data.val();

    logger.info(`New game created: ${gameId}`, {gameId});

    // Check if puzzle already exists (shouldn't happen, but safety check)
    if (gameData.puzzle) {
      logger.info(`Game ${gameId} already has a puzzle, skipping`);
      return;
    }

    // Check if both players are present
    if (!gameData.players?.player1 || !gameData.players?.player2) {
      logger.info(`Game ${gameId} doesn't have both players yet`);
      return;
    }

    try {
      // Generate the puzzle
      const puzzle = generatePuzzle();

      logger.info(`Generated puzzle for game ${gameId}`, {
        letters: puzzle.letters.join(""),
        wordCount: puzzle.slots.length,
        gridSize: puzzle.gridSize,
      });

      // Update the game with puzzle and set status to active
      const db = getDatabase();
      const gameRef = db.ref(`games/${gameId}`);

      await gameRef.update({
        puzzle: puzzle,
        status: "active",
        startedAt: Date.now(),
        turn: {
          turnNumber: 1,
          startedAt: Date.now(),
          duration: 7000, // 7 seconds per turn
        },
      });

      logger.info(`Game ${gameId} is now active with puzzle`);
    } catch (error) {
      logger.error(`Failed to generate puzzle for game ${gameId}:`, error);
      throw error;
    }
  }
);
