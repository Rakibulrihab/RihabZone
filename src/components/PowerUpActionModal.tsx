import { Check, HelpCircle } from 'lucide-react';
import { PLAYER_THEME, POWER_UPS, PROPERTIES, STATIONS } from '../game/data';
import { TRACK_COORDS } from '../game/boardGeometry';
import type { GameState } from '../game/types';
import { PowerUpIcon } from './PowerUpIcon';

interface PowerUpActionModalProps {
  state: GameState;
  onToggleSelectId: (id: string) => void;
  onPickDiceNumber: (num: number) => void;
  onConfirmPowerUp: () => void;
  onAnswerQuiz: (optionIndex: number) => void;
}

export function PowerUpActionModal({
  state,
  onToggleSelectId,
  onPickDiceNumber,
  onConfirmPowerUp,
  onAnswerQuiz,
}: PowerUpActionModalProps) {
  // 1. Quiz Challenge Modal (Maruf BCS, Rupok Hard Medical, Tasbir 3-Drama Quiz)
  if (state.turnStep === 'QUIZ_CHALLENGE' && state.pendingQuiz) {
    const quiz = state.pendingQuiz;
    const q = quiz.questions[quiz.currentIndex];
    const targetPlayer = state.players[quiz.targetPlayerId];

    if (!q || targetPlayer.isAI) return null;

    const title =
      quiz.kind === 'TASBIR_DRAMA'
        ? `তাসবিরের ড্রামা কুইজ (${quiz.currentIndex + 1}/3)`
        : quiz.kind === 'MARUF_BCS'
        ? 'মারুফের বিসিএস সেন্টার গেট'
        : 'রূপকের রিসার্চ ও মেডিকেল কুইজ';

    return (
      <div
        className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-xl p-6 space-y-4 animate-modal-pop shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center text-indigo-300">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-400">
                {targetPlayer.name} · সঠিক হলে{' '}
                {quiz.kind === 'TASBIR_DRAMA' ? 'বড় ডিসকাউন্ট / ফ্রি স্টেশন!' : 'ফ্রি পাস!'}
              </div>
              <h2 className="text-lg font-bold text-white">{title}</h2>
            </div>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-4 text-sm text-slate-100 leading-relaxed">
            {q.prompt}
          </div>

          <div className="space-y-2">
            {q.options.map((opt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onAnswerQuiz(idx)}
                className="w-full text-left px-4 py-3 rounded-lg bg-slate-800/80 hover:bg-amber-500 hover:text-slate-950 border border-slate-700 text-sm font-medium text-slate-100 transition-colors"
              >
                {String.fromCharCode(65 + idx)}. {opt}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 2. Power-Up Interactive Selection Modal
  if (state.turnStep !== 'POWERUP_ACTION' || !state.pendingPowerUp) {
    return null;
  }

  const pending = state.pendingPowerUp;
  const player = state.players[pending.playerId];
  if (player.isAI) return null;

  const spec = POWER_UPS[pending.powerUpId];

  // Picker candidate sets
  const activeOwnTokens = state.tokens.filter(
    (t) =>
      t.playerId === player.id &&
      t.positionType !== 'FINISHED' &&
      (pending.powerUpId === 'robin' ? t.positionType === 'TRACK' : true)
  );
  const opponentTrackTokens = state.tokens.filter(
    (t) => t.playerId !== player.id && t.positionType === 'TRACK'
  );

  const ownProperties = PROPERTIES.filter(
    (p) => state.tileOwnership[p.trackIndex]?.ownerId === player.id
  );
  const unownedProperties = PROPERTIES.filter((p) => !state.tileOwnership[p.trackIndex]);
  const opponentProperties = PROPERTIES.filter(
    (p) =>
      state.tileOwnership[p.trackIndex] &&
      state.tileOwnership[p.trackIndex].ownerId !== player.id
  );

  let propertyCandidates = ownProperties;
  if (pending.powerUpId === 'asad') propertyCandidates = unownedProperties;
  else if (pending.powerUpId === 'biplob') propertyCandidates = opponentProperties;
  else if (pending.powerUpId === 'rupok') propertyCandidates = PROPERTIES;
  else if (pending.powerUpId === 'morshed') {
    propertyCandidates = ownProperties.filter(
      (p) => !state.tileOwnership[p.trackIndex]?.hasHotel
    );
  }

  const canConfirm =
    pending.step === 'PICK_MULTI_DICE'
      ? pending.selectedNumbers.length === pending.maxSelections
      : pending.selectedIds.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={spec.title}
    >
      <div className="w-full max-w-lg max-h-[88vh] flex flex-col bg-slate-900 border border-slate-700 rounded-xl p-6 space-y-4 animate-modal-pop shadow-2xl">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-950 shrink-0"
            style={{ backgroundColor: spec.accentHex }}
          >
            <PowerUpIcon iconKey={spec.iconKey} className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-400">{spec.friend} — {spec.duration}</div>
            <h2 className="text-lg font-bold text-white">{spec.title}</h2>
          </div>
        </div>

        <p className="text-xs text-slate-300 bg-slate-950/70 border border-slate-800 rounded-lg p-3">
          {spec.rules}
        </p>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {/* Nirjhar PDF Dice 1..6 */}
          {pending.step === 'PICK_DICE' && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-amber-300">
                নির্ঝরের PDF থেকে ছক্কার সংখ্যা সিলেক্ট করো:
              </div>
              <div className="grid grid-cols-6 gap-2">
                {[1, 2, 3, 4, 5, 6].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => onPickDiceNumber(num)}
                    className="py-3 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 border border-slate-700 font-mono-num text-lg font-bold text-white transition-colors"
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Niloy Multi-Dice Queue (3 upcoming opponents) */}
          {pending.step === 'PICK_MULTI_DICE' && (
            <div className="space-y-3">
              <div className="text-xs font-semibold text-amber-300">
                পরবর্তী {pending.maxSelections}টি প্রতিপক্ষ দানের জন্য ছক্কার মান ঠিক করো ({pending.selectedNumbers.length}/{pending.maxSelections}):
              </div>
              <div className="flex flex-wrap gap-2">
                {pending.selectedNumbers.map((n, i) => (
                  <span
                    key={i}
                    className="px-3 py-1 rounded-md bg-amber-500 text-slate-950 font-mono-num font-bold text-sm"
                  >
                    দান {i + 1}: {n}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-6 gap-2">
                {[1, 2, 3, 4, 5, 6].map((num) => (
                  <button
                    key={num}
                    type="button"
                    disabled={pending.selectedNumbers.length >= pending.maxSelections}
                    onClick={() => onPickDiceNumber(num)}
                    className="py-2.5 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 disabled:opacity-40 border border-slate-700 font-mono-num text-base font-bold text-white"
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Token Picker (Rihab, Robin, Mahmudul) */}
          {(pending.step === 'PICK_TOKEN' || pending.step === 'PICK_MULTI_TOKENS') && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-amber-300">
                সর্বোচ্চ {pending.maxSelections}টি গুটি সিলেক্ট করো ({pending.selectedIds.length}/{pending.maxSelections}):
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(pending.powerUpId === 'mahmudul' ? opponentTrackTokens : activeOwnTokens).map((t) => {
                  const selected = pending.selectedIds.includes(t.id);
                  const owner = state.players[t.playerId];
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onToggleSelectId(t.id)}
                      className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-semibold ${
                        selected
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-slate-800/70 border-slate-700 text-slate-200 hover:border-slate-500'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: PLAYER_THEME[t.color].hex }}
                        />
                        {owner.name} #{t.tokenIndex + 1} ({t.positionType === 'BASE' ? 'Base' : `Step ${t.stepsMoved}`})
                      </span>
                      {selected && <Check className="w-3.5 h-3.5 text-amber-300" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Property Picker (Asad, Morshed, Sharif, Fahim, Arnob, Biplob, Maruf, Rupok) */}
          {pending.step === 'PICK_PROPERTIES' && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-amber-300">
                সর্বোচ্চ {pending.maxSelections}টি Property সিলেক্ট করো ({pending.selectedIds.length}/{pending.maxSelections}):
              </div>
              {propertyCandidates.length === 0 ? (
                <p className="text-xs text-slate-400">
                  কোনো উপযুক্ত Property নেই — Confirm করলে Store বা Compensation পাবে।
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {propertyCandidates.map((prop) => {
                    const key = String(prop.trackIndex);
                    const selected = pending.selectedIds.includes(key);
                    return (
                      <button
                        key={prop.id}
                        type="button"
                        onClick={() => onToggleSelectId(key)}
                        className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs text-left ${
                          selected
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-slate-800/70 border-slate-700 text-slate-200 hover:border-slate-500'
                        }`}
                      >
                        <span className="font-semibold truncate">{prop.name}</span>
                        {selected && <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Station Picker for Tasbir Drama Quiz */}
          {pending.step === 'PICK_STATION' && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-amber-300">
                কোন Station-এর জন্য ৩টি ড্রামা কুইজ খেলবে?
              </div>
              <div className="grid grid-cols-2 gap-2">
                {STATIONS.map((st) => {
                  const key = String(st.trackIndex);
                  const selected = pending.selectedIds.includes(key);
                  const own = state.tileOwnership[st.trackIndex];
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onToggleSelectId(key)}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-xs text-left ${
                        selected
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-slate-800/70 border-slate-700 text-slate-200'
                      }`}
                    >
                      <div>
                        <div className="font-bold">{st.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {own?.ownerId !== undefined ? `মালিক: ${state.players[own.ownerId].name}` : 'Unowned'}
                        </div>
                      </div>
                      {selected && <Check className="w-3.5 h-3.5 text-amber-300" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Bike Spot Picker for Anindam */}
          {pending.step === 'PICK_BIKE_SPOTS' && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-amber-300">
                অনিন্দমের ৪টি বাইক পার্কিং ঘর সিলেক্ট করো ({pending.selectedIds.length}/{pending.maxSelections}):
              </div>
              <div className="grid grid-cols-4 gap-1.5 max-h-48 overflow-y-auto">
                {TRACK_COORDS.map((_, idx) => {
                  const key = String(idx);
                  const selected = pending.selectedIds.includes(key);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onToggleSelectId(key)}
                      className={`py-1.5 px-2 rounded border text-[11px] font-mono-num ${
                        selected
                          ? 'bg-orange-500 text-slate-950 border-orange-400 font-bold'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      ঘর #{idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {pending.step !== 'PICK_DICE' && (
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              disabled={!canConfirm && propertyCandidates.length > 0}
              onClick={onConfirmPowerUp}
              className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-sm"
            >
              Confirm করো
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
