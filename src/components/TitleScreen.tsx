import { useState } from 'react';
import { BookOpen, Play, Users, Bot, Volume2, VolumeX } from 'lucide-react';
import type { GameMode, GameSettings } from '../game/types';

interface TitleScreenProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onStartGame: (playerNames: Record<number, string>) => void;
  onOpenEncyclopedia: () => void;
}

export function TitleScreen({
  settings,
  onUpdateSettings,
  onStartGame,
  onOpenEncyclopedia,
}: TitleScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [playerNames, setPlayerNames] = useState<Record<number, string>>({
    0: 'Player 1',
    1: 'Player 2',
    2: 'Player 3',
    3: 'Player 4',
  });

  const handleModeChange = (mode: GameMode) => {
    onUpdateSettings({ mode });
  };

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[#0b1120] text-slate-100 flex flex-col justify-between">
      {/* Illustrated Tabletop Key-Art Backdrop with Resilient Fallback */}
      <div className="absolute inset-0 z-0">
        {!imgFailed ? (
          <img
            src="/src/assets/images/ludopoly_table_backdrop_1796906437836.jpg"
            alt="Ludopoly tabletop with wooden tokens and brass dice"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#0b1120] via-[#131d33] to-[#261611]" />
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(11,17,32,0.97) 0%, rgba(11,17,32,0.90) 48%, rgba(11,17,32,0.45) 100%)',
          }}
        />
      </div>

      {/* Top Subtle Utility Row */}
      <div className="relative z-10 flex items-center justify-end px-6 pt-5 gap-3">
        <button
          type="button"
          onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
          aria-label={settings.soundEnabled ? 'Mute sound' : 'Unmute sound'}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900/80 border border-slate-700/80 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          {settings.soundEnabled ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          <span>{settings.soundEnabled ? 'Sound On [M]' : 'Muted [M]'}</span>
        </button>
        <button
          type="button"
          onClick={onOpenEncyclopedia}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900/80 border border-slate-700/80 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <BookOpen className="w-4 h-4 text-cyan-400" />
          <span>১৯টি Power-Up ও Rules</span>
        </button>
      </div>

      {/* Main Content Anchored in Left Calm Negative Space */}
      <div className="relative z-10 w-full max-w-[1280px] mx-auto px-6 md:px-10 py-6 flex-1 flex items-center">
        <div className="w-full max-w-xl space-y-6">
          {/* Custom Inline SVG Emblem & Title Lockup */}
          <div className="space-y-3">
            <svg
              viewBox="0 0 360 44"
              className="w-64 h-8"
              aria-hidden="true"
            >
              <rect x="2" y="6" width="32" height="32" rx="7" fill="#ef4444" />
              <circle cx="11" cy="15" r="2.5" fill="#fef2f2" />
              <circle cx="25" cy="15" r="2.5" fill="#fef2f2" />
              <circle cx="18" cy="22" r="2.5" fill="#fef2f2" />
              <circle cx="11" cy="29" r="2.5" fill="#fef2f2" />
              <circle cx="25" cy="29" r="2.5" fill="#fef2f2" />
              <rect x="40" y="6" width="32" height="32" rx="7" fill="#eab308" />
              <path
                d="M56 13 L63 29 L49 29 Z"
                fill="#0b1120"
              />
              <text
                x="84"
                y="27"
                fill="#94a3b8"
                fontSize="13"
                fontWeight="700"
                letterSpacing="1.5"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                CONSTELLATE BOYS EDITION
              </text>
            </svg>

            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
              লুডোপলি ফিট কনস্টিলেট বয়েজ
            </h1>
            <p className="text-base text-slate-300 leading-relaxed max-w-lg">
              Ludo-র সাথে Monopoly-র টক্কর — ১২টি ক্যাম্পাস ভবন, ৪টি স্টেশন, ১৯ বন্ধুর Savage Power-Up আর ৩ ডাক্তারের সারপ্রাইজ অ্যাসেসমেন্ট!
            </p>
          </div>

          {/* Match Setup Panel */}
          <div className="bg-slate-900/90 border border-slate-700/80 rounded-xl p-5 space-y-4">
            {/* Game Mode */}
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-400">গেম মোড (Game Mode)</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleModeChange('SOLO_AI')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-semibold border transition-colors whitespace-nowrap ${
                    settings.mode === 'SOLO_AI'
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <Bot className="w-4 h-4" />
                  <span>Solo vs AI Bots</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleModeChange('PASS_AND_PLAY')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-semibold border transition-colors whitespace-nowrap ${
                    settings.mode === 'PASS_AND_PLAY'
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span>Pass & Play (একই ফোন)</span>
                </button>
              </div>
            </div>

            {/* Player Count & Token Count */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-400">প্লেয়ার সংখ্যা</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {([2, 3, 4] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => onUpdateSettings({ playerCount: cnt })}
                      className={`py-2 px-2 rounded-lg text-sm font-semibold border transition-colors font-mono-num ${
                        settings.playerCount === cnt
                          ? 'bg-slate-100 text-slate-950 border-white'
                          : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {cnt}P
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-400">গুটি সংখ্যা (Tokens)</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ tokensPerPlayer: 4 })}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                      settings.tokensPerPlayer === 4
                        ? 'bg-slate-100 text-slate-950 border-white'
                        : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    ৪ গুটি (Fast)
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ tokensPerPlayer: 10 })}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                      settings.tokensPerPlayer === 10
                        ? 'bg-slate-100 text-slate-950 border-white'
                        : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    ১০ গুটি (GDD)
                  </button>
                </div>
              </div>
            </div>

            {/* Starting Cash */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-400">Starting Cash</span>
                <span className="font-mono-num font-bold text-amber-300">
                  {settings.startingCash.toLocaleString('en-US')} টাকা
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[5000, 7500, 10000].map((cash) => (
                  <button
                    key={cash}
                    type="button"
                    onClick={() => onUpdateSettings({ startingCash: cash })}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors font-mono-num ${
                      settings.startingCash === cash
                        ? 'bg-slate-100 text-slate-950 border-white'
                        : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    {cash.toLocaleString('en-US')}৳
                  </button>
                ))}
              </div>
            </div>

            {/* Player Name Inputs */}
            <div className="grid grid-cols-2 gap-2">
              {Array.from({ length: settings.playerCount }).map((_, idx) => {
                const isBot = settings.mode === 'SOLO_AI' && idx > 0;
                return (
                  <label key={idx} className="block space-y-1">
                    <span className="text-[11px] text-slate-400">
                      {isBot ? `Bot ${idx}` : `Player ${idx + 1} নাম`}
                    </span>
                    <input
                      type="text"
                      value={playerNames[idx] ?? ''}
                      disabled={isBot}
                      onChange={(e) =>
                        setPlayerNames((prev) => ({ ...prev, [idx]: e.target.value }))
                      }
                      placeholder={`Player ${idx + 1}`}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950/90 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-amber-400 disabled:opacity-55"
                    />
                  </label>
                );
              })}
            </div>

            {/* Primary CTA */}
            <div className="pt-1 flex items-center gap-3">
              <button
                type="button"
                data-start="true"
                onClick={() => onStartGame(playerNames)}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-6 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-base transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>খেলা শুরু করো</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Flat Control Hint */}
      <footer className="relative z-10 px-6 pb-4 text-xs text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>Enter / Space Start</span>
        <span aria-hidden="true">·</span>
        <span>M Mute</span>
        <span aria-hidden="true">·</span>
        <span>Esc / P Pause</span>
        <span aria-hidden="true">·</span>
        <span>Tap Power-Up Icon to Inspect</span>
      </footer>
    </main>
  );
}
