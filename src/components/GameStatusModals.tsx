import { Home, Play, RotateCcw, Trophy } from 'lucide-react';
import { PLAYER_THEME } from '../game/data';
import type { GameState } from '../game/types';

interface PauseModalProps {
  isOpen: boolean;
  onResume: () => void;
  onRestart: () => void;
  onBackToTitle: () => void;
}

export function PauseModal({
  isOpen,
  onResume,
  onRestart,
  onBackToTitle,
}: PauseModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
    >
      <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-xl p-6 space-y-4 animate-modal-pop text-center">
        <h2 className="text-2xl font-bold text-white">গেম পজ করা হয়েছে</h2>
        <p className="text-xs text-slate-400">Esc অথবা P চাপলে আবার খেলায় ফিরবে</p>

        <div className="space-y-2.5 pt-2">
          <button
            type="button"
            onClick={onResume}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Resume</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm border border-slate-700"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart Match</span>
          </button>
          <button
            type="button"
            onClick={onBackToTitle}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-300 font-medium text-sm border border-slate-800"
          >
            <Home className="w-4 h-4" />
            <span>Title Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  state: GameState;
  onPlayAgain: () => void;
  onBackToTitle: () => void;
}

export function GameOverModal({
  state,
  onPlayAgain,
  onBackToTitle,
}: GameOverModalProps) {
  if (state.phase !== 'GAME_OVER' || state.winnerId === null) return null;

  const winner = state.players[state.winnerId];
  const theme = PLAYER_THEME[winner.color];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Victory Summary"
    >
      <div className="w-full max-w-md bg-slate-900 border border-amber-500/60 rounded-xl p-6 space-y-5 animate-modal-pop text-center shadow-2xl">
        <div
          className="w-14 h-14 mx-auto rounded-xl flex items-center justify-center text-slate-950"
          style={{ backgroundColor: theme.hex }}
        >
          <Trophy className="w-8 h-8" />
        </div>

        <div className="space-y-1">
          <div className="text-xs font-semibold text-amber-300">CHAMPION OF CONSTELLATE BOYS</div>
          <h2 className="text-2xl font-bold text-white">{winner.name} জিতে গেছে!</h2>
          <p className="text-xs text-slate-300">{state.winReason}</p>
        </div>

        <div className="grid grid-cols-3 gap-2 bg-slate-950/75 border border-slate-800 rounded-lg p-3 text-xs">
          <div>
            <div className="text-slate-400">Cash</div>
            <div className="font-mono-num font-bold text-amber-300 text-sm">
              {winner.cash}৳
            </div>
          </div>
          <div>
            <div className="text-slate-400">Total Rolls</div>
            <div className="font-mono-num font-bold text-white text-sm">
              {state.totalDiceRolls}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Captures</div>
            <div className="font-mono-num font-bold text-emerald-300 text-sm">
              {winner.stats.capturesMade}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
          >
            <RotateCcw className="w-4 h-4" />
            <span>আবার খেলো</span>
          </button>
          <button
            type="button"
            onClick={onBackToTitle}
            className="py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm border border-slate-700"
          >
            Title Menu
          </button>
        </div>
      </div>
    </div>
  );
}
