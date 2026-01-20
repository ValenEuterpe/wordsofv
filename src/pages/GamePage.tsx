/**
 * GamePage - The main game view
 * Shows the crossword grid, letter wheel, scores, and timer
 */

import { useParams, Link } from 'react-router-dom';

export default function GamePage() {
  const { gameId } = useParams<{ gameId: string }>();

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-800 flex flex-col p-4">
      {/* Header */}
      <header className="flex items-center justify-between mb-4">
        <Link 
          to="/"
          className="text-white/70 hover:text-white transition-colors"
        >
          ← Exit
        </Link>
        <h1 className="text-xl font-bold text-white">
          Words of <span className="text-yellow-400">V</span>
        </h1>
        <div className="w-12"></div> {/* Spacer for alignment */}
      </header>

      {/* Score Board */}
      <div className="flex justify-center gap-8 mb-6">
        <div className="text-center">
          <p className="text-purple-300 text-sm">You</p>
          <p className="text-3xl font-bold text-white">0</p>
        </div>
        <div className="text-center">
          <p className="text-purple-300 text-sm">Timer</p>
          <p className="text-3xl font-bold text-yellow-400">5.0</p>
        </div>
        <div className="text-center">
          <p className="text-purple-300 text-sm">Opponent</p>
          <p className="text-3xl font-bold text-white">0</p>
        </div>
      </div>

      {/* Game Grid Placeholder */}
      <div className="flex-1 flex flex-col items-center justify-center gap-8">
        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6 w-full max-w-md aspect-square flex items-center justify-center">
          <div className="text-center text-purple-300">
            <p className="text-lg mb-2">🧩 Crossword Grid</p>
            <p className="text-sm">Grid component will be here</p>
          </div>
        </div>

        {/* Letter Wheel Placeholder */}
        <div className="bg-white/10 backdrop-blur-sm rounded-full w-48 h-48 flex items-center justify-center">
          <div className="text-center text-purple-300">
            <p className="text-lg mb-1">🔤 Letter Wheel</p>
            <p className="text-xs">Swipe to form words</p>
          </div>
        </div>
      </div>

      {/* Game ID Footer */}
      <footer className="mt-4 text-center">
        <p className="text-xs text-purple-400">
          Game ID: <span className="font-mono">{gameId || 'unknown'}</span>
        </p>
      </footer>
    </div>
  );
}
