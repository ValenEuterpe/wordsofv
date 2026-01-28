# AGENTS.md - Words of V

This file provides guidance for AI agents and developers working on this codebase.

## Project Overview

**Words of V** is a real-time 1v1 multiplayer word puzzle game (inspired by Words of Wonders). Players match from a queue, compete on a shared crossword grid, and swipe letters on a circular wheel to form words.

**🎮 LIVE AT:** https://wordsofvserver.web.app

- **Language**: TypeScript
- **Frontend**: React 19 + Vite + Tailwind CSS 4
- **Backend**: Firebase Realtime Database (Cloud Functions ready but not deployed)
- **Routing**: React Router DOM v7
- **State**: React hooks + Firebase real-time listeners

## Key Directories

```
src/
├── components/      # Reusable UI (LetterWheel, GameBoard)
├── hooks/           # Custom hooks (useGameState, usePlayerId)
├── pages/           # Route views (HomePage, QueuePage, GamePage)
├── lib/             # Utilities (firebase.ts, types.ts)
├── services/        # Business logic (puzzleService.ts)
functions/           # Cloud Functions (not deployed - requires Blaze plan)
```

## Important Files

| File | Purpose |
|------|---------|
| `src/lib/types.ts` | All TypeScript interfaces (Player, GameRoom, Puzzle, GridSlot) |
| `src/lib/firebase.ts` | Firebase init + database helpers |
| `src/hooks/useGameState.ts` | Game subscription hook, contains TEST_PUZZLE fallback |
| `src/hooks/usePlayerId.ts` | Anonymous UUID generation/storage |
| `src/services/puzzleService.ts` | Client-side puzzle generation (10 word templates) |
| `src/pages/GamePage.tsx` | Main game logic, UI, word validation |
| `src/components/LetterWheel.tsx` | Circular letter selector with SVG swipe lines |
| `src/components/GameBoard.tsx` | Crossword grid renderer |

## Commands

```bash
npm install              # Install dependencies
npm run dev              # Start dev server (localhost:5173)
npm run build            # Production build
npm run lint             # ESLint check
firebase emulators:start # Start Firebase emulators (optional)

# Standard deployment workflow
npm run build && firebase deploy --only hosting

# Deploy database rules only
firebase deploy --only database
```

## Code Conventions

### TypeScript/React
- Functional components only with hooks
- Components: PascalCase (`GameBoard.tsx`)
- Variables/functions: camelCase
- Types defined in `src/lib/types.ts`
- Use `@/` path alias for imports (maps to `src/`)

### Tailwind CSS 4
- Use `@import "tailwindcss"` in `index.css`
- No `tailwind.config.js` needed
- Custom animations defined in `src/index.css`

### Firebase
- Environment variables: `VITE_FIREBASE_*` prefix
- Database paths: `/queue/{playerId}`, `/games/{gameId}`
- Real-time listeners via `onValue` from firebase.ts

### Commits
- Use Conventional Commits: `feat:`, `fix:`, `refactor:`
- Scopes: `client`, `functions`, `db`, `docs`

## Architecture Decisions

### Matchmaking ("Lower ID Wins")
When two players see each other in queue, only the one with the lexicographically lower UUID creates the game AND generates the puzzle. This prevents race conditions.

### Test Mode
Navigate to `/game/test123` to test without Firebase. When `game === null`, `useGameState` returns `TEST_PUZZLE`.

### No Cloud Functions (Spark Plan)
Cloud Functions require Firebase Blaze plan. Puzzle generation runs client-side in `src/services/puzzleService.ts`. The `functions/` folder has ready-to-deploy code for future upgrade.

### Privacy First
- No authentication or analytics
- Anonymous UUIDs stored in localStorage only
- No IP logging or user tracking

## Current State

**🚀 DEPLOYED & FULLY FUNCTIONAL:**
- Full game UI with responsive layout
- Letter wheel with swipe-to-select
- Crossword grid with word placement
- Matchmaking queue with "lower ID wins" race condition handling
- Dictionary-based puzzle generation (43,000+ words)
- Word validation with success/error animations
- 15-second turn system with automatic switching
- Score system (+1 correct word, +0.5 bonus word, -1 timeout) - multiplayer only
- Bonus word system (2+ letter dictionary words, shared tracking, +0.5 points)
- Hint button (💡) - reveals random cell, costs 0.5 points in multiplayer, 3 per game
- Live opponent wheel preview - see opponent's swipe path in purple on your wheel
- Game end logic with winner/loser/draw screens
- Opponent disconnect detection ("Your opponent left")
- Game cleanup on exit/refresh
- Solo/practice mode at `/game/solo` (no scoring, 3 free hints)

**Future Enhancements (Optional):**
1. Shuffle button for letter wheel
2. Sound effects
3. Difficulty levels
4. Cloud Functions (requires Firebase Blaze plan)

## Known Issues

- ESLint conflict in `functions/` folder (lint bypassed for that folder)
- Cloud Functions not deployable without Firebase Blaze plan
- Large bundle size (~928KB) due to dictionary files - can be optimized with code splitting if needed

## Testing Multiplayer

1. Run `npm run dev`
2. Open two browser tabs
3. Both navigate to `/queue`
4. Wait for match → both redirect to game
5. Swipe words to play

## Terminology

- **Letter Wheel**: Circular arrangement of 7 scrambled letters
- **Grid Slot**: A word position in the crossword (row, col, direction, length)
- **Temp ID**: Client-generated UUID for anonymous player identity
- **Game Room**: Firebase node at `/games/{gameId}`

---

## Migrated Content from CLAUDE.md

The following sections contain the full project blueprint originally in CLAUDE.md.

### Tech Stack Details

**Frontend:**
- React 19.x with Hooks and Context API
- Tailwind CSS 4.x (use `@import "tailwindcss"` syntax)
- React-Router-DOM for routing
- HTML5 Canvas/SVG for letter wheel interactions

**Backend/Serverless:**
- Firebase Realtime Database for real-time sync
- Firebase Cloud Functions (Node.js 20.x) - ready but requires Blaze plan
- No Firebase Authentication or Analytics

**Additional Libraries:**
- Firebase JavaScript SDK v10.x+ (core only)
- uuid for client-side temporary ID generation
- Lodash for utilities in Functions
- Testing: Jest + React Testing Library

### Database Schema

```
/queue/{language}/{tempId}
  - tempId: string
  - joinedAt: number

/games/{gameId}
  - gameId: string
  - status: 'waiting' | 'active' | 'finished'
  - players: { player1: Player, player2: Player }
  - puzzle: { letters: string[], slots: GridSlot[], gridSize: {rows, cols} }
  - turn: { turnNumber, startedAt, duration, currentPlayerId }
  - createdAt, startedAt, endedAt: number
  - winnerId: string | null
  - usedBonusWords: string[]           # Shared list of claimed bonus words
  - hintsUsed: { player1: number, player2: number }  # Hints used per player (max 3 each)
  - selections/{playerId}: { selectedIndices: number[], updatedAt: number }  # Live wheel selection
```

### Workflows

**Implementing a New Feature:**
1. Plan requirements (UI, state, DB schema)
2. Update DB rules if needed (`database.rules.json`)
3. Develop frontend in `/src/`
4. Add server logic in Cloud Functions (when available)
5. Test with emulators and two browser tabs
6. Lint and test: `npm run lint && npm run build`
7. Commit with Conventional Commits

**Handling Bugs:**
1. Reproduce in local emulators
2. Debug with minimal console logs (remove before commit)
3. Fix, test, commit as `fix: description`

### Code Style

**General:**
- Clear, concise code with self-documenting names
- Error handling with try-catch in async code
- Minimal logging (console.error for dev only, no user data)

**TypeScript/React:**
- Functional components only
- PascalCase for components, camelCase for variables
- Define types in `lib/types.ts`
- JSDoc for complex functions

**Node.js/Functions:**
- Async/await throughout
- Modular: one function per file if large
- No user/IP data in logs
