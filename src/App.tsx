import { useEffect, useState } from 'react';
import { BookOpen, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { DoctorsModal } from './components/DoctorsModal';
import { EncyclopediaModal } from './components/EncyclopediaModal';
import { GameBoard } from './components/GameBoard';
import { GameOverModal, PauseModal } from './components/GameStatusModals';
import { PlayerHud } from './components/PlayerHud';
import { PowerUpActionModal } from './components/PowerUpActionModal';
import { PowerUpInspectorModal } from './components/PowerUpInspectorModal';
import { AuctionModal, PropertyDecisionModal } from './components/PropertyModals';
import { TitleScreen } from './components/TitleScreen';
import type { FriendPowerUpId } from './game/types';
import { useLudopolyGame } from './game/useLudopolyGame';

export default function App() {
  const {
    settings,
    state,
    diceAnimating,
    validTokenIds,
    updateSettings,
    startGame,
    restartMatch,
    backToTitle,
    togglePause,
    rollDice,
    executeTokenMove,
    buyPendingProperty,
    startAuctionForPendingProperty,
    placeAuctionBid,
    passAuctionBid,
    buildHotel,
    useStoredPowerUp,
    togglePowerUpSelectId,
    pickPowerUpDiceNumber,
    confirmPendingPowerUp,
    answerQuizChallenge,
    chooseDoctorsAssessment,
    answerDoctorQuestion,
    finishDoctorsAssessment,
  } = useLudopolyGame();

  const [inspectedPowerUp, setInspectedPowerUp] = useState<{
    id: FriendPowerUpId;
    remainingTurns?: number | null;
    canUseNow?: boolean;
  } | null>(null);
  const [encyclopediaOpen, setEncyclopediaOpen] = useState(false);

  // Global keyboard shortcuts (Enter/Space on Title, P/Esc Pause, M Mute, R Restart)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      const key = e.key.toLowerCase();

      if (state.phase === 'TITLE_MENU' && !encyclopediaOpen && !inspectedPowerUp) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startGame();
          return;
        }
      }

      if (key === 'm') {
        updateSettings({ soundEnabled: !settings.soundEnabled });
        return;
      }

      if (state.phase === 'PLAYING' || state.phase === 'PAUSED') {
        if (e.key === 'Escape' || key === 'p') {
          if (inspectedPowerUp) {
            setInspectedPowerUp(null);
          } else if (encyclopediaOpen) {
            setEncyclopediaOpen(false);
          } else {
            togglePause();
          }
          return;
        }
        if (key === 'r' && state.phase === 'PLAYING') {
          restartMatch();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    state.phase,
    settings.soundEnabled,
    encyclopediaOpen,
    inspectedPowerUp,
    startGame,
    updateSettings,
    togglePause,
    restartMatch,
  ]);

  const handleInspectPowerUp = (
    id: FriendPowerUpId,
    remainingTurns?: number | null,
    canUseNow = false
  ) => {
    setInspectedPowerUp({ id, remainingTurns, canUseNow });
  };

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100">
      {state.phase === 'TITLE_MENU' ? (
        <TitleScreen
          settings={settings}
          onUpdateSettings={updateSettings}
          onStartGame={startGame}
          onOpenEncyclopedia={() => setEncyclopediaOpen(true)}
        />
      ) : (
        <div className="min-h-screen w-full max-w-[1440px] mx-auto px-3 sm:px-5 py-3 flex flex-col gap-3">
          {/* Compact Game Utility Strip (No Website Header) */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm sm:text-base font-bold text-white truncate">
                লুডোপলি ফিট কনস্টিলেট বয়েজ
              </span>
              <span className="text-xs text-slate-400 font-mono-num hidden sm:inline whitespace-nowrap">
                · Rolls: {state.totalDiceRolls}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setEncyclopediaOpen(true);
                }}
                aria-label="Open Power-Ups and Rules guide"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4 text-cyan-300" />
                <span className="hidden sm:inline">Power-Ups</span>
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  updateSettings({ soundEnabled: !settings.soundEnabled });
                }}
                aria-label={settings.soundEnabled ? 'Mute audio [M]' : 'Unmute audio [M]'}
                className="p-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800"
              >
                {settings.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-amber-300" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  togglePause();
                }}
                aria-label="Pause game [P]"
                className="p-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800"
              >
                <Pause className="w-4 h-4" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  restartMatch();
                }}
                aria-label="Restart match [R]"
                className="p-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Main Tabletop Arena + Perimeter HUD Dock */}
          <div className="flex-1 flex flex-col lg:flex-row items-center lg:items-stretch justify-center gap-4">
            <div className="w-full lg:flex-1 flex items-center justify-center">
              <GameBoard
                state={state}
                validTokenIds={validTokenIds}
                onSelectToken={(tokenId) => executeTokenMove(tokenId)}
                onInspectPowerUp={handleInspectPowerUp}
              />
            </div>

            <PlayerHud
              state={state}
              diceAnimating={diceAnimating}
              onRollDice={rollDice}
              onInspectPowerUp={handleInspectPowerUp}
              onBuildHotel={buildHotel}
            />
          </div>
        </div>
      )}

      {/* Modals */}
      <PropertyDecisionModal
        state={state}
        onBuy={buyPendingProperty}
        onStartAuction={startAuctionForPendingProperty}
      />

      <AuctionModal
        state={state}
        onBid={placeAuctionBid}
        onPass={passAuctionBid}
      />

      <PowerUpActionModal
        state={state}
        onToggleSelectId={togglePowerUpSelectId}
        onPickDiceNumber={pickPowerUpDiceNumber}
        onConfirmPowerUp={confirmPendingPowerUp}
        onAnswerQuiz={answerQuizChallenge}
      />

      <DoctorsModal
        state={state}
        onChooseAssessment={chooseDoctorsAssessment}
        onAnswerDoctorQuestion={answerDoctorQuestion}
        onFinishDoctors={finishDoctorsAssessment}
      />

      <EncyclopediaModal
        isOpen={encyclopediaOpen}
        onClose={() => setEncyclopediaOpen(false)}
        onInspectPowerUp={(id) => handleInspectPowerUp(id, null, false)}
      />

      <PowerUpInspectorModal
        powerUpId={inspectedPowerUp?.id ?? null}
        remainingTurns={inspectedPowerUp?.remainingTurns}
        canUseNow={inspectedPowerUp?.canUseNow}
        onUseStored={(id) => {
          setInspectedPowerUp(null);
          useStoredPowerUp(id);
        }}
        onClose={() => setInspectedPowerUp(null)}
      />

      <PauseModal
        isOpen={state.phase === 'PAUSED'}
        onResume={togglePause}
        onRestart={restartMatch}
        onBackToTitle={backToTitle}
      />

      <GameOverModal
        state={state}
        onPlayAgain={restartMatch}
        onBackToTitle={backToTitle}
      />
    </div>
  );
}
