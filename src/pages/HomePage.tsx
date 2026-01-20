/**
 * HomePage - Landing page for Words of V
 * Entry point where players can join the matchmaking queue
 */

import { Link } from 'react-router-dom';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-800 flex flex-col items-center justify-center p-4">
      <div className="text-center space-y-8">
        {/* Title */}
        <h1 className="text-6xl font-bold text-white tracking-tight">
          Words of <span className="text-yellow-400">V</span>
        </h1>
        
        {/* Tagline */}
        <p className="text-xl text-purple-200 max-w-md mx-auto">
          Real-time 1v1 word puzzle battles. Swipe letters, fill the grid, outscore your opponent!
        </p>
        
        {/* Play Button */}
        <Link
          to="/queue"
          className="inline-block px-8 py-4 bg-yellow-400 hover:bg-yellow-300 text-purple-900 font-bold text-xl rounded-full shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200"
        >
          Play Now
        </Link>
        
        {/* Features */}
        <div className="flex flex-wrap justify-center gap-4 mt-8 text-sm text-purple-300">
          <span className="px-3 py-1 bg-white/10 rounded-full">🎯 5-7 Second Turns</span>
          <span className="px-3 py-1 bg-white/10 rounded-full">🔒 No Login Required</span>
          <span className="px-3 py-1 bg-white/10 rounded-full">⚡ Real-time Sync</span>
        </div>
      </div>
    </div>
  );
}
