/**
 * QueuePage - Matchmaking waiting room
 * Players wait here until paired with an opponent
 */

import { Link } from 'react-router-dom';

export default function QueuePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-800 flex flex-col items-center justify-center p-4">
      <div className="text-center space-y-8">
        {/* Searching Animation */}
        <div className="relative">
          <div className="w-24 h-24 border-4 border-yellow-400/30 rounded-full mx-auto"></div>
          <div className="absolute inset-0 w-24 h-24 border-4 border-transparent border-t-yellow-400 rounded-full mx-auto animate-spin"></div>
        </div>
        
        {/* Status Text */}
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-white">Finding Opponent...</h1>
          <p className="text-purple-300">Waiting in the matchmaking queue</p>
        </div>
        
        {/* Player Info Placeholder */}
        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6 max-w-sm mx-auto">
          <p className="text-sm text-purple-300 mb-2">Your Player ID</p>
          <p className="text-white font-mono text-sm bg-black/20 rounded px-3 py-2">
            Loading...
          </p>
        </div>
        
        {/* Cancel Button */}
        <Link
          to="/"
          className="inline-block px-6 py-3 bg-white/10 hover:bg-white/20 text-white font-medium rounded-full transition-colors duration-200"
        >
          Cancel
        </Link>
      </div>
    </div>
  );
}
