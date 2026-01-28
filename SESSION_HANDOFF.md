# SESSION HANDOFF - Words of V

## 1. Project Goal
**Words of V** is a real-time 1v1 multiplayer word puzzle game (like Words of Wonders). Two players match from a queue, compete on a shared crossword grid, swipe letters on a wheel to form words. Players earn points for correct words and bonus points for valid dictionary words.

**Tech Stack:** React 19 + Vite + Tailwind 4 + Firebase Realtime Database + TypeScript + react-i18next

**🎮 LIVE AT:** https://wordsofvserver.web.app

## 2. Current State (DEPLOYED & LIVE ✅)

### Core Features - All Complete
- ✅ Full game UI: HomePage, QueuePage, GamePage
- ✅ Letter Wheel component with SVG swipe lines (enlarged for better touch)
- ✅ Crossword Grid component with word placement
- ✅ Anonymous player IDs (UUID in localStorage)
- ✅ Matchmaking queue with "lower ID wins" race condition handling
- ✅ Word validation with success/error/bonus animations

### Multi-Language Support - Complete
- ✅ **i18n integration** with react-i18next
- ✅ **English & Russian** UI translations
- ✅ **Language selector** on HomePage (🇬🇧/🇷🇺 buttons)
- ✅ **Language-specific dictionaries** (en5000.txt, ru5000.txt)
- ✅ **Language-specific queues** in Firebase (`/queue/{language}/{playerId}`)
- ✅ **Dual online counters**: players in selected language + total players
- ✅ Language persists in localStorage

### Game Modes - Complete
- ✅ **Multiplayer Mode**: Real-time 1v1 with 7-second turns, full scoring
- ✅ **Single Player Mode**: Practice mode at `/game/solo`
  - No scoring (purely for practice)
  - 3 free hints (no point cost)
  - No timer display
  - Shows "🎯 Practice" indicator

### Scoring System - Complete (Multiplayer Only)
- ✅ **+1 point** for puzzle words (words in the crossword)
- ✅ **+0.5 bonus points** for valid dictionary words not in puzzle
- ✅ Puzzle words: 3+ letters, Bonus words: 2+ letters
- ✅ **Shared bonus word tracking** - both players share the same list via Firebase
- ✅ "Already used!" feedback when trying a bonus word claimed by opponent
- ✅ Score display supports decimals (e.g., "2.5")
- ✅ **-1 point** for timeout (minimum 0)
- ✅ **-0.5 points** for using a hint
- ✅ Local score tracking prevents stale closure issues
- ✅ **Solo mode has no scoring** - practice only

### Hint System - Complete
- ✅ **Hint button (💡)** next to the letter wheel
- ✅ **3 hints per game** per player (displayed as remaining count)
- ✅ Reveals a **random empty cell** in an unsolved word
- ✅ Hinted letters shown in **purple with pulse animation**
- ✅ **Multiplayer**: Costs 0.5 points, only on your turn, disabled when score < 0.5
- ✅ **Solo mode**: Hints are FREE (no point cost)
- ✅ Hints synced via Firebase in multiplayer (both players see revealed letters)

### Live Opponent Wheel Preview - Complete
- ✅ **Real-time swipe path** - see opponent's finger movement on your wheel
- ✅ **Purple dashed line** traces opponent's selection path
- ✅ **Purple highlighted letters** show which letters opponent has selected
- ✅ Selection broadcast via Firebase `/games/{gameId}/selections/{playerId}`
- ✅ Only shows when it's **opponent's turn** (not yours)

### Turn & Timer System - Complete
- ✅ 7-second turn timer with visual countdown
- ✅ Turn enforcement - players can only submit during their turn
- ✅ Automatic turn switching after correct word, bonus word, or timeout
- ✅ Timer hidden in single player mode

### Game End Logic - Complete
- ✅ Detects when all words are solved
- ✅ Determines winner by score comparison (multiplayer)
- ✅ Game Over screen with trophy 🏆 / sad face 😔 / handshake 🤝 (draw)
- ✅ Solo mode shows celebration 🎉 (no scores displayed)
- ✅ "Play Again" and "Back to Home" buttons
- ✅ Opponent disconnect detection

### UI/UX Improvements - Complete
- ✅ **Larger letter wheel nodes** (22% size, 25% larger touch targets)
- ✅ **Feedback animations**: green (correct), yellow (bonus), red shake (error)
- ✅ All text fully translated (EN/RU)

## 3. Architecture

### Key Files
```
src/
├── i18n/
│   ├── index.ts                 # i18n config, language helpers
│   └── locales/
│       ├── en.json              # English translations
│       └── ru.json              # Russian translations
├── lib/
│   ├── firebase.ts              # Firebase init + refs (queueByLanguageRef)
│   ├── LanguageContext.tsx      # Language state provider
│   └── types.ts                 # TypeScript interfaces
├── services/
│   ├── dictionaryService.ts     # Multi-language dictionaries, bonus word validation
│   └── puzzleService.ts         # CrosswordBuilder, puzzle generation
├── hooks/
│   ├── useGameState.ts          # Firebase subscription + solo puzzle generation
│   └── usePlayerId.ts           # Anonymous UUID
├── pages/
│   ├── HomePage.tsx             # Language selector, dual counters, play buttons
│   ├── QueuePage.tsx            # Language-specific matchmaking
│   └── GamePage.tsx             # Game logic, scoring, bonus words
├── components/
│   ├── LetterWheel.tsx          # Enlarged circular letter selector
│   └── GameBoard.tsx            # Crossword grid renderer
└── assets/languages/
    ├── english/en5000.txt       # English word list
    └── russian/ru5000.txt       # Russian word list
```

### Firebase Database Structure
```
/queue/{language}/{playerId}
  - tempId: string
  - joinedAt: number

/games/{gameId}
  - gameId: string
  - status: 'waiting' | 'active' | 'finished'
  - language: string
  - players: { player1: Player, player2: Player }
  - puzzle: { letters: string[], slots: GridSlot[], gridSize: {rows, cols} }
  - turn: { turnNumber, startedAt, duration, currentPlayerId }
  - createdAt, startedAt, endedAt: number
  - winnerId: string | null
  - usedBonusWords: string[]           # Shared list of claimed bonus words
  - hintsUsed: { player1: number, player2: number }  # Hints used (max 3 each)
  - selections/{playerId}: { selectedIndices: number[], updatedAt: number }  # Live wheel sync
```

### Puzzle Generation Flow
1. `initDictionary(language)` - Loads word lists (3+ letters for puzzles, 2+ for bonus)
2. `selectSeedWord()` - Picks a 5-8 letter word with high letter diversity (never 3-letter)
3. `findSubwords()` - Finds all 3+ letter dictionary words makeable from seed
4. `CrosswordBuilder.build()` - Places words on grid with intersections
5. Returns `Puzzle` with letters, slots, and grid dimensions

### Bonus Word Flow
1. User submits word not in puzzle slots
2. `isValidBonusWord()` checks against 2+ letter dictionary
3. `canMakeWord()` verifies letters are available
4. Check if word already in shared `usedBonusWords` list (Firebase)
5. If already used: show "Already used!" feedback, no points
6. If valid and not used: +0.5 points, yellow "★ Bonus" feedback, add to shared list
7. Turn switches to opponent (multiplayer only)

### Hint Flow
1. Player clicks hint button (💡) during their turn
2. Check: hints < 3, score >= 0.5, is player's turn
3. Find all empty cells across unsolved words
4. Randomly select one cell and reveal its letter
5. Deduct 0.5 points, increment hints used count
6. Update Firebase with revealed letter and hint count
7. Both players see the revealed letter (purple highlight with pulse)

## 4. Commands

```bash
# Development
npm run dev                    # Start dev server (localhost:5173)

# Build & Deploy
npm run build                  # Production build
npm run build && firebase deploy --only hosting  # Deploy

# Testing
# Solo mode: http://localhost:5173/game/solo
# Multiplayer: Open two tabs to /queue

# Database rules
firebase deploy --only database
```

## 5. Important Decisions & Constraints

- **No Blaze Plan**: Cloud Functions not deployed. Puzzle generation runs client-side.
- **"Lower ID Wins"**: Lexicographically lower UUID creates game + puzzle in matchmaking.
- **Language-Specific Queues**: Players only match within same language.
- **Privacy First**: No auth, no analytics, no IP logging. Anonymous UUIDs only.
- **Tailwind 4**: Uses `@import "tailwindcss"` syntax, no config file needed.
- **Path Alias**: `@/` maps to `src/`
- **Min Word Length**: 3 letters for puzzle words, 2 letters for bonus words (seed remains 5-8 letters)

## 6. Console Logging (Development)

Currently, puzzle words and debug info are logged to browser console:
- Puzzle words logged in `handleWordSubmit` (GamePage.tsx)
- Seed word selection logged in `dictionaryService.ts`
- Puzzle generation logged in `puzzleService.ts`

**See README.md for instructions on removing these for production.**

## 7. Future Enhancements (Optional)

- [ ] Shuffle button for letter wheel
- [ ] Sound effects
- [ ] Difficulty levels (CONFIG.DIFFICULTIES in puzzleService.ts)
- [ ] More languages (infrastructure ready)
- [ ] Cloud Functions (requires Firebase Blaze plan)
- [ ] Lazy loading dictionaries to reduce bundle size
- [ ] Player statistics / leaderboards
- [ ] WebRTC for even lower latency wheel sync (currently Firebase ~100-200ms)

## 8. Adding a New Language

1. **Word file**: Create `src/assets/languages/{lang}/{code}5000.txt`
   - Line 1: language code
   - Lines 2+: one word per line

2. **Dictionary service** (`src/services/dictionaryService.ts`):
   ```typescript
   import newLangRaw from '@/assets/languages/{lang}/{code}5000.txt?raw';
   
   // Add to LANGUAGE_PATTERNS
   const LANGUAGE_PATTERNS = {
     en: /^[A-Z]+$/,
     ru: /^[А-ЯЁ]+$/,
     // Add new pattern
   };
   
   // Add case in initDictionary()
   ```

3. **Translations**: Create `src/i18n/locales/{code}.json`

4. **i18n config** (`src/i18n/index.ts`):
   ```typescript
   import newLang from './locales/{code}.json';
   
   // Add to resources and SUPPORTED_LANGUAGES
   ```

## 9. Recent Bug Fixes

### Score Reset Bug (Fixed)
**Problem:** Scores would reset to 0 during gameplay in both solo and multiplayer modes.

**Root Causes:**
1. **Solo mode**: Firebase `onValue` listener had stale closure referencing `soloPuzzle` as `null`, causing puzzle regeneration
2. **Multiplayer**: `handleWordSubmit` read `currentScore` from stale `game` object closure

**Solution:**
- Added `puzzleGeneratedRef` in `useGameState.ts` to prevent puzzle regeneration
- Added `localPlayerScore`/`localOpponentScore` state in `GamePage.tsx` for optimistic updates
- Scores now sync from Firebase but update locally first to avoid stale closures

### 3-Letter Words in Crossword (Fixed)
**Problem:** Crossword only accepted 4+ letter words while bonus words accepted 3+.

**Solution:** Changed `MIN_WORD_LENGTH` from 4 to 3 in both `dictionaryService.ts` and `puzzleService.ts`. Seed word remains 5-8 letters (controlled by difficulty settings).

### Solo Mode Simplified (January 2026)
**Previous Issue:** Solo mode scoring had persistent bugs due to React state closure issues causing scores to reset after multiple word submissions.

**Solution:** Removed scoring entirely from solo mode to simplify the experience:
- **No scoring** - Solo mode is now purely for practice
- **3 free hints** - Hints don't cost points in solo mode
- **No timer display** - Timer runs in background but isn't shown
- **Practice indicator** - Shows "🎯 Practice" instead of score display
- **Clean game over** - Shows puzzle completion without score comparison

**Already-solved words:** Fixed bug where re-typing a solved puzzle word would give bonus points. Now shows error feedback instead.

---

*Last updated: January 24, 2026 - Simplified solo mode by removing scoring. 3 free hints, no score tracking, practice-focused experience.*
