import { AlertTriangle, Stethoscope } from 'lucide-react';
import { calculateDoctorsRecovery } from '../game/rules';
import type { GameState } from '../game/types';

interface DoctorsModalProps {
  state: GameState;
  onChooseAssessment: (accept: boolean) => void;
  onAnswerDoctorQuestion: (optionIdx: number) => void;
  onFinishDoctors: () => void;
}

export function DoctorsModal({
  state,
  onChooseAssessment,
  onAnswerDoctorQuestion,
  onFinishDoctors,
}: DoctorsModalProps) {
  if (state.turnStep !== 'DOCTORS_ASSESSMENT' || !state.pendingDoctors) {
    return null;
  }

  const docState = state.pendingDoctors;
  const player = state.players[docState.playerId];
  if (player.isAI) return null;

  const currentQ = docState.questions[docState.currentIndex];
  const result = calculateDoctorsRecovery(docState.correctCount);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="৩ Doctors Assessment"
    >
      <div className="w-full max-w-lg bg-slate-900 border border-red-500/50 rounded-xl p-6 space-y-4 animate-modal-pop shadow-2xl">
        {docState.stage === 'PROMPT' && (
          <>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-lg bg-red-500/20 border border-red-400/40 flex items-center justify-center text-red-400">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs text-red-300 font-semibold">Bankruptcy Alert · Once Per Game</div>
                <h2 className="text-xl font-bold text-white">{player.name} — দেউলিয়া!</h2>
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-4 text-sm text-amber-200 leading-relaxed">
              “তোর তো পকেট একদম ফকির! তুই কি হার মেনে খেলা থেকে বের হয়ে যাবি, নাকি ৩ জন ডাক্তারের সামনে Assessment Test দিবি?”
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onChooseAssessment(true)}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
              >
                <Stethoscope className="w-4 h-4" />
                <span>৩ Doctors Test দেবো</span>
              </button>
              <button
                type="button"
                onClick={() => onChooseAssessment(false)}
                className="py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-red-600/80 text-slate-200 font-semibold text-sm border border-slate-700"
              >
                হার মেনে বের হই
              </button>
            </div>
          </>
        )}

        {docState.stage === 'QUIZ' && currentQ && (
          <>
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-cyan-300 font-semibold">
                  ডাক্তার {docState.currentIndex + 1}/3 · {currentQ.category}
                </div>
                <h2 className="text-lg font-bold text-white">{currentQ.doctorName}</h2>
              </div>
              <span className="font-mono-num text-xs text-slate-300">
                সঠিক: {docState.correctCount}
              </span>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-4 text-sm text-slate-100 leading-relaxed">
              {currentQ.prompt}
            </div>

            <div className="space-y-2">
              {currentQ.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onAnswerDoctorQuestion(idx)}
                  className="w-full text-left px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 border border-slate-700 text-sm font-medium text-slate-100 transition-colors"
                >
                  {String.fromCharCode(65 + idx)}. {opt}
                </button>
              ))}
            </div>
          </>
        )}

        {docState.stage === 'RESULT' && (
          <>
            <div className="space-y-1">
              <div className="text-xs text-slate-400">৩ Doctors Assessment ফলাফল</div>
              <h2 className="text-2xl font-bold text-white font-mono-num">
                স্কোর: {docState.correctCount} / 3
              </h2>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-4 text-sm text-amber-200 leading-relaxed">
              “{result.message}”
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onFinishDoctors}
                className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
              >
                {result.survived ? `কামব্যাক করো (${result.recoveryCash}৳)` : 'বোর্ড থেকে বের হও'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
