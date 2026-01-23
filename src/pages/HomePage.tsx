/**
 * HomePage - Landing page for Words of V
 * Entry point where players can join the matchmaking queue or play solo
 */

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { queueRef, queueByLanguageRef, onValue, off } from '@/lib/firebase';
import { useLanguage } from '@/lib/LanguageContext';
import { SUPPORTED_LANGUAGES } from '@/i18n';

export default function HomePage() {
  const { t } = useTranslation();
  const { language, setLanguage } = useLanguage();
  const [playersOnlineTotal, setPlayersOnlineTotal] = useState<number>(0);
  const [playersOnlineLanguage, setPlayersOnlineLanguage] = useState<number>(0);

  // Subscribe to queue to count all players online
  useEffect(() => {
    const ref = queueRef();
    
    onValue(ref, (snapshot) => {
      if (snapshot.exists()) {
        const queueData = snapshot.val();
        // Count all players across all languages
        let total = 0;
        for (const lang of Object.keys(queueData)) {
          if (typeof queueData[lang] === 'object' && queueData[lang] !== null) {
            total += Object.keys(queueData[lang]).length;
          }
        }
        setPlayersOnlineTotal(total);
      } else {
        setPlayersOnlineTotal(0);
      }
    }, (error) => {
      console.error('Error fetching queue:', error);
      setPlayersOnlineTotal(0);
    });

    return () => {
      off(ref);
    };
  }, []);

  // Subscribe to language-specific queue count
  useEffect(() => {
    const ref = queueByLanguageRef(language);
    
    onValue(ref, (snapshot) => {
      if (snapshot.exists()) {
        const queueData = snapshot.val();
        const count = Object.keys(queueData).length;
        setPlayersOnlineLanguage(count);
      } else {
        setPlayersOnlineLanguage(0);
      }
    }, (error) => {
      console.error('Error fetching language queue:', error);
      setPlayersOnlineLanguage(0);
    });

    return () => {
      off(ref);
    };
  }, [language]);

  const currentLangInfo = SUPPORTED_LANGUAGES.find(l => l.code === language);

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-800 flex flex-col items-center justify-center p-4">
      <div className="text-center space-y-6">
        {/* Language Selector */}
        <div className="flex justify-center gap-2">
          {SUPPORTED_LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              onClick={() => setLanguage(lang.code)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                language === lang.code
                  ? 'bg-yellow-400 text-purple-900'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {lang.flag} {lang.nativeName}
            </button>
          ))}
        </div>

        {/* Title */}
        <h1 className="text-6xl font-bold text-white tracking-tight">
          {t('home.title')} <span className="text-yellow-400">{t('home.titleHighlight')}</span>
        </h1>
        
        {/* Tagline */}
        <p className="text-xl text-purple-200 max-w-md mx-auto">
          {t('home.tagline')}
        </p>

        {/* Players Online Counters */}
        <div className="flex flex-col items-center gap-1">
          {/* Language-specific count */}
          <div className="flex items-center justify-center gap-2">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
            </span>
            <p className="text-green-400 font-medium">
              {playersOnlineLanguage} {playersOnlineLanguage === 1 ? 'player' : 'players'} ({currentLangInfo?.nativeName})
            </p>
          </div>
          {/* Total count */}
          <p className="text-purple-300 text-sm">
            {playersOnlineTotal} {t('home.playersOnline', { count: playersOnlineTotal }).replace(/^\d+\s*/, '')} {t('common.total', { defaultValue: 'total' })}
          </p>
        </div>
        
        {/* Play Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          {/* Play Online Button */}
          <Link
            to="/queue"
            className="inline-block px-8 py-4 bg-yellow-400 hover:bg-yellow-300 text-purple-900 font-bold text-xl rounded-full shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200"
          >
            {t('home.playOnline')}
          </Link>
          
          {/* Single Player Button */}
          <Link
            to="/game/solo"
            className="inline-block px-8 py-4 bg-white/20 hover:bg-white/30 text-white font-bold text-xl rounded-full shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200 border-2 border-white/30"
          >
            {t('home.singlePlayer')}
          </Link>
        </div>
        
        {/* Features */}
        <div className="flex flex-wrap justify-center gap-4 mt-4 text-sm text-purple-300">
          <span className="px-3 py-1 bg-white/10 rounded-full">🎯 {t('home.features.turnTime')}</span>
          <span className="px-3 py-1 bg-white/10 rounded-full">🔒 {t('home.features.noLogin')}</span>
          <span className="px-3 py-1 bg-white/10 rounded-full">⚡ {t('home.features.realtime')}</span>
        </div>
      </div>
    </div>
  );
}
