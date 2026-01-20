# CLAUDE.md
This file guides when working with code in this repository. It provides context on the project, tech stack, commands, workflows, architecture, code style, terminology, and any relevant tools. Always refer to this file to ensure generated code aligns with project standards. Do not assume details not specified here—ask for clarification if needed. Do not generate any deployment-related code or scripts; deployment is handled manually by the user outside of this process.

## Project Overview
"Words of V" is a browser-based, real-time 1v1 multiplayer word puzzle game inspired by Words of Wonders. Two players are randomly matched from a queue and compete on a shared crossword-style grid with a circle of scrambled letters. Each turn lasts 5-7 seconds: players swipe letters to form valid words that fill grid slots. Successfully submitting a word first earns +1 point; failing (invalid word or timeout) deducts -1 point. The grid is shared, so filled slots update for both players. The game ends when the grid is fully filled or a score threshold is reached (e.g., first to 10 points). It's built for fast-paced, competitive play with no solo mode.

Key features:
- Random matchmaking queue using temporary, client-generated IDs.
- Real-time synchronization of grid, turns, timers, and scores.
- Word validation against a dictionary (server-side only).
- Puzzle generation: Random letter sets and crossword grids (server-side).
- Responsive UI for desktop and mobile browsers.
- Fully anonymous: No user authentication, accounts, or persistent data. Privacy-first—no IP logging, no analytics tracking users.

The project emphasizes low-latency real-time updates, security against cheating, and scalability for online players while prioritizing user privacy. The user will provide an empty React project structure (created manually via tools like npx create-vite or similar), and code generation should fill in files within that structure without assuming any pre-existing code beyond basic setup.

## Tech Stack
Frontend: React 19.x (with Hooks and Context API), HTML5 Canvas (for letter wheel and swipes via native Canvas API—avoid heavy libs for lighter bundle), Tailwind CSS 4.x for styling (Note: Use @theme and @import "tailwindcss" in index.css; no tailwind.config.js needed unless adding custom theme values)., React-Router-DOM for routing.

Backend/Serverless: Firebase Realtime Database (for real-time sync of game states, queues, and puzzles—with public access rules but server-validated), Firebase Cloud Functions (Node.js 20.x) for server-side logic (e.g., word validation, puzzle generation, matchmaking). No Firebase Authentication or Analytics.

Additional Libraries:
- Firebase JavaScript SDK v10.x+ (core only—no auth or analytics modules).
- uuid (for client-side temporary ID generation).
- Lodash for utilities in Functions.
- Dictionary library: npm word-list or similar for validation (server-side only).
- Testing: Jest for unit tests, React Testing Library for components.

Privacy Notes: No client-side logging of user data/IPs. Use ephemeral DB nodes (e.g., auto-expire game rooms after 1 hour via Functions cron). Security rules allow unauth access but limit writes to validated paths.

Version Control: Git, with Conventional Commits.

## Common Commands
All commands assume you're in the project root unless specified. Use npm as the package manager. These are for local development and testing only; do not include deployment commands.

### General Setup
npm install                  # Install all dependencies
firebase emulators:start     # Start local emulators for DB and Functions (no Auth or Analytics)
### Frontend (in root or /src/)
npm run dev                  # Start development server (Vite or CRA on localhost:3000/5173)
npm run build                # Build for production (user-handled deployment)
npm run lint                 # Run ESLint checks
npm run lint -- --fix        # Auto-fix linting issues
npm run test                 # Run Jest tests
npm run test -- --watch      # Run tests in watch mode

### Backend/Functions (in /functions/)
npm run serve                # Serve Functions locally (with emulators)
npm run test-functions       # Run tests for Functions
Run all commands from the root directory unless noted.

## Workflows
Follow these step-by-step processes for consistency. Always commit changes with descriptive messages and test locally. Deployment is user-handled and not part of these workflows. Emphasize privacy: Avoid any code that could log user data.

### Initial Setup (User-Handled)
1. User creates empty React app manually (e.g., via npx create-vite@latest words-of-v --template react-ts).
2. User adds Tailwind 4 via Vite plugin.
3. User installs dependencies: npm install.
4. User sets up Firebase with Hosting, Functions, and Realtime Database.
5. User adds environment variables: Create .env for local dev (e.g., Firebase config keys—do not commit; no auth keys needed).
6. Start local dev: firebase emulators:start and npm run dev.

### Implementing a New Feature
1. Plan: Define requirements (UI changes, state updates, DB schema if needed).
2. Update DB schema in Realtime Database rules if necessary (security rules in database.rules.json—allow unauth but validate via Functions).
3. Develop front-end: Add components/hooks in /src/, handle real-time listeners. Use temporary UUIDs for player IDs.
4. Add server logic: Write Cloud Functions for validation/generation.
5. Test: Use emulators for real-time testing; simulate multiplayer with two browser tabs. Check for no IP/user leaks.
6. Lint and test: Run npm run lint and npm run test.
7. Commit: Use Conventional Commits (e.g., feat: add hint button).

### Handling Bugs
1. Reproduce in local emulators.
2. Debug with minimal console logs (remove before commit).
3. Fix, test, and commit as fix: resolve timer sync issue.

### Puzzle Generation Workflow
1. In Cloud Functions: Use a function to generate letters and valid word sets.
2. Validate against dictionary.
3. Store in DB under a game room node (ephemeral—set TTL).

## Architecture
Assume a user-provided empty React project structure (e.g., from Vite or CRA). Code generation should create/add files to match this monorepo structure for simplicity.

### Folder Structure
words-of-v/
├── public/                  # Static assets (index.html, favicon—user-provided)
├── src/
│   ├── components/          # Reusable UI (e.g., LetterWheel.tsx, GridSlot.tsx)
│   ├── hooks/               # Custom hooks (e.g., useGameState.ts, useSwipe.ts)
│   ├── pages/               # Views (e.g., QueuePage.tsx, GamePage.tsx)
│   ├── lib/                 # Utils (e.g., firebase.ts—DB wrappers, no auth), types.ts
│   ├── App.tsx              # Main entry with Router
│   ├── main.tsx             # React root
│   ├── index.css            # Tailwind directives
│   └── vite-env.d.ts        # Env types (if using Vite)
├── functions/               # Cloud Functions (Node.js)
│   ├── src/
│   │   ├── index.ts         # Entry point, exports functions
│   │   ├── matchmaking.ts   # Queue and pairing logic (using temp IDs)
│   │   ├── puzzle.ts        # Generation and validation
│   │   └── utils/           # Helpers (e.g., dictionary, no logging)
│   └── tests/               # Function tests
├── firebase.json            # Firebase config (disable analytics—user-provided)
├── database.rules.json      # Realtime DB security rules (unauth access with limits)
├── .env                     # Local env vars (git-ignored)
├── .eslintrc.js             # ESLint config
├── CLAUDE.md      			# contains your instructions 
├── postcss.config.js        # PostCSS config
├── initialCommands.txt      # contains the initial commands i ran to set up the empty project
├── tsconfig.json            # TypeScript config
└── README.md                # General docs


- Data Flow: Frontend listens to DB paths (e.g., /games/{gameId}) for real-time updates. Submissions go through Functions for validation to prevent cheating. Player IDs are client-generated UUIDs stored in localStorage (anonymous, no persistence).
- State Management: React Context for local state; Firebase DB for shared/multiplayer state.
- Security/Privacy: DB rules: { "rules": { ".read": true, ".write": false } }—writes only via Functions. No IP/user tracking in code. Ephemeral data only.

## Code Style
Adhere to these for consistency. Use ESLint and Prettier for enforcement.

### General
- Clear, concise code; avoid over-commenting—use self-documenting names.
- Semi-colons optional but consistent.
- Error handling: Use try-catch in async code; minimal logging (console.error only for dev, no user data).

### TypeScript/React
- Functional components only; prefer hooks.
- Naming: Components PascalCase, variables/functions camelCase.
- Types: Define in lib/types.ts; use generics.
- JSDoc: For complex functions.
- Imports: Relative; group by type.

### Node.js/Functions
- Async/await.
- Modular: One function per file if large.
- Logging: Minimal; no user/IP data.

### Commits
Conventional Commits with scopes: feat, fix, refactor. Scopes: client, functions, db, docs.

## Terminology
- Letter Wheel: Circular arrangement of 3-7 scrambled letters.
- Grid Slot: Blank word space in crossword.
- Turn: 5-7 second period for submission.
- Game Room: DB node for match (ephemeral).
- Queue: DB node for waiting players (temp IDs).
- Submission: Proposed word; server-validated.
- Timeout Penalty: -1 point on fail.
- Temp ID: Client-generated UUID for anonymity.

## Model Context Protocol (MCP) Servers
Not used; rely on npm for dictionaries.

