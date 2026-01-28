# Words of V

🎮 **Live at:** https://wordsofvserver.web.app

A real-time 1v1 multiplayer word puzzle game inspired by Words of Wonders. Players match from a queue, compete on a shared crossword grid, and swipe letters on a circular wheel to form words.

![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=flat&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?style=flat&logo=firebase&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38B2AC?style=flat&logo=tailwind-css&logoColor=white)

## Features

### 🌍 Multi-Language Support
- **English** and **Russian** languages for both UI and word dictionaries
- Language selector on the home page
- Dictionary-based puzzle generation (5000+ words per language)
- Bonus word validation supports 2-letter words

### 🎯 Game Modes
- **Multiplayer**: Real-time 1v1 battles with 7-second turns, full scoring system
- **Single Player**: Practice mode at `/game/solo` - no scoring, 3 free hints, no timer

### 🎮 Gameplay
- Swipe-based letter wheel for word input
- Crossword grid with intersecting words
- **Multiplayer scoring**: +1 point for puzzle words, +0.5 bonus points for dictionary words, -0.5 for hints, -1 for timeout
- **Hint system**: 💡 reveals random cell (costs 0.5 points in multiplayer, free in solo mode)
- **Live opponent preview**: See opponent's swipe path in real-time

### 🔒 Privacy First
- No authentication required
- Anonymous UUIDs stored in localStorage only
- No analytics or IP tracking

## Tech Stack

- **Frontend**: React 19 + Vite + TypeScript
- **Styling**: Tailwind CSS 4
- **Database**: Firebase Realtime Database
- **Routing**: React Router DOM v7
- **i18n**: react-i18next

## Quick Start

### Prerequisites
- Node.js 18+
- npm or yarn
- Firebase project (optional for local testing)

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd words-of-v

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your Firebase config

# Start development server
npm run dev
```

### Available Commands

```bash
npm run dev          # Start development server (localhost:5173)
npm run build        # Production build
npm run lint         # ESLint check
npm run preview      # Preview production build

# Deployment
npm run build && firebase deploy --only hosting

# Deploy database rules only
firebase deploy --only database
```

## Testing

### Single Player Mode
Visit `http://localhost:5173/game/solo` for practice mode:
- No scoring (purely for practice)
- 3 free hints
- No timer display
- Great for testing puzzle generation

### Multiplayer Mode
1. Open two browser tabs
2. Both navigate to `/queue`
3. Wait for match → both redirect to game
4. Take turns swiping words

## Project Structure

```
src/
├── components/          # Reusable UI components
│   ├── GameBoard.tsx    # Crossword grid renderer
│   └── LetterWheel.tsx  # Circular letter selector with swipe
├── hooks/               # Custom React hooks
│   ├── useGameState.ts  # Firebase game subscription + solo mode
│   └── usePlayerId.ts   # Anonymous UUID management
├── i18n/                # Internationalization
│   ├── index.ts         # i18n configuration
│   └── locales/         # Translation files (en.json, ru.json)
├── lib/                 # Core utilities
│   ├── firebase.ts      # Firebase init + database helpers
│   ├── LanguageContext.tsx  # Language state management
│   └── types.ts         # TypeScript interfaces
├── pages/               # Route views
│   ├── HomePage.tsx     # Landing page with language selector
│   ├── QueuePage.tsx    # Matchmaking queue
│   └── GamePage.tsx     # Main game logic
├── services/            # Business logic
│   ├── dictionaryService.ts  # Word loading & validation
│   └── puzzleService.ts      # Crossword generation
└── assets/languages/    # Word dictionaries
    ├── english/en5000.txt
    └── russian/ru5000.txt
```

## Configuration

### Firebase Setup

1. Create a Firebase project at https://console.firebase.google.com
2. Enable Realtime Database
3. Copy your config to `.env`:

```env
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_DATABASE_URL=https://your-project-default-rtdb.firebaseio.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abc123
```

### Database Rules

The database rules restrict access to only the `queue` and `games` paths with validation:

```json
{
  "rules": {
    "queue": {
      "$language": {
        ".read": true,
        "$playerId": {
          ".write": true,
          ".validate": "newData.hasChildren(['tempId', 'joinedAt']) || !newData.exists()"
        }
      }
    },
    "games": {
      ".read": true,
      "$gameId": {
        ".write": true,
        ".validate": "newData.hasChildren(['gameId', 'status', 'players']) || !newData.exists()"
      }
    }
  }
}
```

This ensures:
- Writes are only allowed to `queue/{language}/{playerId}` and `games/{gameId}` paths
- Queue entries must have `tempId` and `joinedAt` fields
- Game entries must have `gameId`, `status`, and `players` fields
- Deletions are allowed (for cleanup)

## Removing Console Logging (Production)

The game currently logs puzzle words to the browser console for debugging. To remove this for production:

### 1. Remove word logging in `handleWordSubmit` (GamePage.tsx)

Find and remove or comment out these lines around line 200:

```typescript
// Remove this line:
const validWords = localSlots.filter(s => !s.solved).map(s => s.word);
console.log(`[WordSubmit] Submitted: "${upperWord}" | Valid words: [${validWords.join(', ')}]`);
```

Also remove the bonus word logging:

```typescript
// Remove this line:
console.log(`[WordSubmit] BONUS - "${upperWord}" is a valid dictionary word (+0.5)`);

// Remove this line:
console.log(`[WordSubmit] REJECTED - "${upperWord}" not in puzzle and not a valid bonus word`);
```

### 2. Remove puzzle generation logging (puzzleService.ts)

Find and remove or comment out this line around line 280:

```typescript
// Remove this line:
console.log(`[PuzzleGen] Generated puzzle with words:`, words);
```

### 3. Remove dictionary logging (dictionaryService.ts)

Find and remove or comment out this line around line 70:

```typescript
// Remove this line:
console.log(`Dictionary initialized for ${language} with ${shuffled.length} puzzle words and ${bonusWords.length} total words`);
```

And around line 140:

```typescript
// Remove this line:
console.log(`[PuzzleGen] Selected seed word: ${selected} (from ${topCandidates.length} candidates, lang: ${language ?? currentLanguage})`);
```

### Alternative: Use Environment Variable

You can also wrap logs in a condition:

```typescript
if (import.meta.env.DEV) {
  console.log('Debug info...');
}
```

## Adding New Languages

1. Create a word file in `src/assets/languages/{lang}/{code}5000.txt`
   - First line: language code (e.g., `es`)
   - Following lines: one word per line

2. Update `src/i18n/index.ts`:
   - Add import for new word file
   - Add language to `SUPPORTED_LANGUAGES`

3. Create translation file `src/i18n/locales/{code}.json`

4. Update `src/services/dictionaryService.ts`:
   - Add import for word file
   - Add case in `initDictionary()` switch
   - Add pattern in `LANGUAGE_PATTERNS`

## Architecture Decisions

### "Lower ID Wins" Matchmaking
When two players see each other in the queue, only the player with the lexicographically lower UUID creates the game and generates the puzzle. This prevents race conditions and duplicate games.

### Language-Specific Queues
Players are matched only with others playing in the same language. Queue structure: `/queue/{language}/{playerId}`

### Client-Side Puzzle Generation
Due to Firebase Spark plan limitations, puzzles are generated on the client side. The `functions/` folder contains ready-to-deploy Cloud Functions for when upgrading to Blaze plan.

### Bonus Word System (Multiplayer)
- Puzzle words: 3+ letters, +1 point
- Bonus words: 2+ letters, valid dictionary word, +0.5 points
- Shared tracking - bonus word can only be claimed once per game
- Re-typing already-solved puzzle words shows error (no bonus)

## Known Issues

- Large bundle size (~1MB) due to dictionary files - can be optimized with lazy loading
- ESLint conflict in `functions/` folder (lint bypassed)
- Cloud Functions require Firebase Blaze plan

## License

MIT License - see LICENSE file for details.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run `npm run lint && npm run build`
5. Submit a pull request

---

Built with ❤️ using React + Firebase
