# SESSION HANDOFF - Words of V

## 1. Project Goal
**Words of V** is a real-time 1v1 multiplayer word puzzle game (like Words of Wonders). Two players match from a queue, compete on a shared crossword grid, swipe letters on a wheel to form words. First to submit a valid word gets +1 point.

**Tech Stack:** React 19 + Vite + Tailwind 4 + Firebase Realtime Database + TypeScript

## 2. Current State (What Works)
- ✅ Full game UI: HomePage, QueuePage, GamePage
- ✅ Letter Wheel component with SVG swipe lines
- ✅ Crossword Grid component with word placement
- ✅ Anonymous player IDs (UUID in localStorage)
- ✅ Matchmaking queue with "lower ID wins" race condition handling
- ✅ Client-side puzzle generation (10 word templates)
- ✅ Client-side word validation with success/error animations
- ✅ Firebase integration for games and queue
- ✅ Test mode: `/game/test123` loads test puzzle without Firebase

## 3. What's Partially Done
- **Cloud Functions** (`functions/` folder): Puzzle generation code exists but NOT deployed. User is on Firebase Spark plan (free) which doesn't support Cloud Functions. Code is ready for when they upgrade to Blaze.
- **Turn System**: Timer UI exists but doesn't enforce turns or alternate players
- **Score System**: Score displays exist but don't update on correct words
- **Real-time sync**: Words solved update locally but Firebase sync for opponent view needs testing

## 4. Exact Next Steps
1. **Implement Turn System** - Enforce 5-7 second turns, alternate between players
2. **Implement Score System** - +1 for correct word, -1 for timeout, sync to Firebase
3. **Game End Logic** - Detect when all words solved, show winner screen
4. **Real-time Opponent Updates** - Ensure both players see each other's solved words
5. **Polish** - Shuffle button, sound effects, mobile optimization

## 5. Key Files to Open
```
src/pages/GamePage.tsx        # Main game logic, needs turn/score integration
src/hooks/useGameState.ts     # Firebase subscription, has TEST_PUZZLE
src/services/puzzleService.ts # Client-side puzzle generation
src/components/LetterWheel.tsx
src/components/GameBoard.tsx
src/lib/types.ts              # TypeScript interfaces
CLAUDE.md                     # Full project blueprint
```

## 6. Commands to Continue
```bash
# Start development
npm run dev

# Test the game
# Browser 1: http://localhost:5173/game/test123 (test puzzle)
# OR for multiplayer: open two tabs to /queue

# Build check
npm run build

# Firebase emulators (optional, for real multiplayer)
firebase emulators:start
```

## 7. Important Decisions & Constraints
- **No Blaze Plan**: Cloud Functions won't deploy. Using `src/services/puzzleService.ts` for client-side puzzle generation instead.
- **"Lower ID Wins"**: In matchmaking, the player with lexicographically lower UUID creates the game AND generates the puzzle. This prevents race conditions.
- **Test Puzzle Fallback**: When `game === null` (no Firebase data), `useGameState` returns `TEST_PUZZLE` so `/game/test123` works offline.
- **Privacy First**: No auth, no analytics, no IP logging. Anonymous UUIDs only.
- **Tailwind 4**: Uses `@import "tailwindcss"` syntax, no `tailwind.config.js`
- **Path Alias**: `@/` maps to `src/` (configured in `tsconfig.app.json` and `vite.config.ts`)

## 8. Known Issues
- ESLint conflict in `functions/` folder (lint command bypassed for now)
- Turn timer displays but doesn't enforce gameplay

---
*Last updated: Session ended with all core gameplay working. Next session should focus on turn system and scoring.*
