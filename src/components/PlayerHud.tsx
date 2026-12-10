import { Dices, Flame, Home, Shield, Sparkles, Zap } from 'lucide-react';
import { PLAYER_THEME, POWER_UPS, PROPERTIES, STATIONS } from '../game/data';
import { playerOwnsFullSet } from '../game/rules';
import type { FriendPowerUpId, GameState } from '../game/types';
import { PowerUpIcon } from './PowerUpIcon';

interface PlayerHudProps {
  state: GameState;
  diceAnimating: boolean;
  onRollDice: () => void;
  onInspectPowerUp: (id: FriendPowerUpId, remainingTurns?: number | null, canUseNow?: boolean) => void;
  onBuildHotel: (trackIndex: number) => void;
}

function DiceFaceSvg({ value }: { value: number | null }) {
  const dots: Record<number, Array<[number, number]>> = {
    1: [[50, 50]],
    2: [
      [28, 28],
      [72, 72],
    ],
    3: [
      [28, 28],
      [50, 50],
      [72, 72],
    ],
    4: [
      [28, 28],
      [72, 28],
      [28, 72],
      [72, 72],
    ],
    5: [
      [28, 28],
      [72, 28],
      [50, 50],
      [28, 72],
      [72, 72],
    ],
    6: [
      [28, 24],
      [72, 24],
      [28, 50],
      [72, 50],
      [28, 76],
      [72, 76],
    ],
  };
  const activeDots = value ? dots[value] ?? dots[1] : [];

  return (
    <svg viewBox="0 0 100 100" className="w-12 h-12 shrink-0" aria-hidden="true">
      <rect
        x="4"
        y="4"
        width="92"
        height="92"
        rx="18"
        fill="#f8fafc"
        stroke="#cbd5e1"
        strokeWidth="4"
      />
      {activeDots.map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="9" fill="#0f172a" />
      ))}
      {!value && (
        <text
          x="50"
          y="58"
          textAnchor="middle"
          fill="#64748b"
          fontSize="28"
          fontWeight="800"
        >
          ?
        </text>
      )}
    </svg>
  );
}

export function PlayerHud({
  state,
  diceAnimating,
  onRollDice,
  onInspectPowerUp,
  onBuildHotel,
}: PlayerHudProps) {
  const currentPlayer = state.players[state.currentPlayerIndex];
  const currentTheme = PLAYER_THEME[currentPlayer.color];

  // Properties where the current human player owns the full set and can build a hotel
  const buildableHotelProps = !currentPlayer.isAI
    ? PROPERTIES.filter((p) => {
        const own = state.tileOwnership[p.trackIndex];
        return (
          own?.ownerId === currentPlayer.id &&
          !own.hasHotel &&
          playerOwnsFullSet(state.tileOwnership, currentPlayer.id, p.setId) &&
          currentPlayer.cash >= p.hotelCost
        );
      })
    : [];

  return (
    <aside className="w-full lg:w-[400px] xl:w-[430px] shrink-0 flex flex-col gap-3">
      {/* Turn & Dice Control Panel */}
      <div className="bg-slate-900 border border-slate-700/80 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-3.5 h-3.5 rounded-full shrink-0"
              style={{ backgroundColor: currentTheme.hex }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="text-[11px] text-slate-400">বর্তমান দান (Current Turn)</div>
              <div className="text-base font-bold text-white truncate">
                {currentPlayer.name}
              </div>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[11px] text-slate-400">Next Power-Up</div>
            <div className="font-mono-num text-xs font-semibold text-cyan-300">
              {state.boardPickups.length >= 3
                ? 'Max 3 Active'
                : `${state.powerUpCooldownRolls} Rolls বাকি`}
            </div>
          </div>
        </div>

        {/* Dice + Primary Roll Action */}
        <div className="flex items-center gap-3 bg-slate-950/70 border border-slate-800 rounded-lg p-3">
          <div className={diceAnimating ? 'animate-dice-roll' : ''}>
            <DiceFaceSvg value={state.diceValue} />
          </div>

          <div className="flex-1 min-w-0">
            {state.turnStep === 'WAIT_ROLL' && !currentPlayer.isAI ? (
              <div className="space-y-1">
                {currentPlayer.consecutiveSixes > 0 && (
                  <div className="text-[11px] font-bold text-emerald-300">
                    Bonus Roll! (৬ উঠেছে — আবার মারো)
                  </div>
                )}
                <button
                  type="button"
                  onClick={onRollDice}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap"
                >
                  <Dices className="w-4 h-4" />
                  <span>Roll করো! (ভাগ্য পরীক্ষা)</span>
                </button>
              </div>
            ) : state.turnStep === 'SELECT_TOKEN' && !currentPlayer.isAI ? (
              <div className="space-y-1">
                <div className="text-sm font-bold text-amber-300">
                  ছক্কায় {state.diceValue} উঠেছে!
                </div>
                <p className="text-xs text-slate-300">
                  বোর্ডের হাইলাইট করা যেকোনো ১টি গুটিতে Tap করো।
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="text-sm font-semibold text-slate-200">
                  {currentPlayer.isAI ? 'Bot চাল দিচ্ছে...' : 'Action সম্পন্ন করো'}
                </div>
                {state.diceValue !== null && (
                  <p className="text-xs font-mono-num text-slate-400">
                    শেষ দান: {state.diceValue}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Quick Hotel Upgrade Button when Set Completed */}
        {buildableHotelProps.length > 0 && state.turnStep === 'WAIT_ROLL' && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {buildableHotelProps.map((prop) => (
              <button
                key={prop.id}
                type="button"
                onClick={() => onBuildHotel(prop.trackIndex)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30 text-xs font-semibold"
              >
                <span>🏨 {prop.name}-এ Hotel ({prop.hotelCost}৳)</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Player Roster & Stored Power-Ups */}
      <div className="bg-slate-900 border border-slate-700/80 rounded-xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-xs text-slate-400 px-0.5">
          <span className="font-semibold">প্লেয়ার স্ট্যাটাস</span>
          <span>Tap badge to inspect Power-Up</span>
        </div>

        <div className="space-y-2">
          {state.players.map((p) => {
            const theme = PLAYER_THEME[p.color];
            const isActive = state.players[state.currentPlayerIndex]?.id === p.id;
            const homeCount = state.tokens.filter(
              (t) => t.playerId === p.id && t.positionType === 'FINISHED'
            ).length;
            const ownedProps = PROPERTIES.filter(
              (prop) => state.tileOwnership[prop.trackIndex]?.ownerId === p.id
            ).length;
            const ownedStations = STATIONS.filter(
              (st) => state.tileOwnership[st.trackIndex]?.ownerId === p.id
            ).length;
            const canUseStored = isActive && !p.isAI && state.turnStep === 'WAIT_ROLL';

            return (
              <div
                key={p.id}
                className={`rounded-lg border p-2.5 transition-colors ${
                  p.eliminated
                    ? 'bg-slate-950/40 border-slate-800/60 opacity-45'
                    : isActive
                    ? 'bg-slate-800/80 border-amber-400/70'
                    : 'bg-slate-950/55 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: theme.hex }}
                    />
                    <span className="text-xs font-bold text-white truncate">
                      {p.name}
                    </span>
                    {p.eliminated && (
                      <span className="text-[10px] text-red-400">Eliminated</span>
                    )}
                  </div>
                  <span className="font-mono-num text-xs font-bold text-amber-300 shrink-0">
                    {p.cash.toLocaleString('en-US')}৳
                  </span>
                </div>

                {!p.eliminated && (
                  <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-400 font-mono-num">
                    <span className="inline-flex items-center gap-1">
                      <Home className="w-3 h-3 text-slate-400" />
                      {homeCount}/{state.settings.tokensPerPlayer}
                    </span>
                    <span>Prop: {ownedProps}</span>
                    <span>Stn: {ownedStations}</span>
                    {p.socialImmunityTurnsLeft > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-cyan-300">
                        <Shield className="w-3 h-3" />
                        {p.socialImmunityTurnsLeft}t
                      </span>
                    )}
                    {p.friendshipShieldActive && (
                      <span className="text-emerald-300">Pact</span>
                    )}
                    {p.familyTurnStealsLeft > 0 && (
                      <span className="text-amber-300">Fam×{p.familyTurnStealsLeft}</span>
                    )}
                  </div>
                )}

                {/* Stored Power-Ups (Clickable Tap-to-Inspect!) */}
                {p.storedPowerUps.length > 0 && !p.eliminated && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {p.storedPowerUps.map((pid, idx) => {
                      const spec = POWER_UPS[pid];
                      return (
                        <button
                          key={`${pid}-${idx}`}
                          type="button"
                          onClick={() => onInspectPowerUp(pid, null, canUseStored)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-slate-950 hover:brightness-110 transition-transform active:scale-95"
                          style={{ backgroundColor: spec.accentHex }}
                        >
                          <PowerUpIcon iconKey={spec.iconKey} className="w-3 h-3" />
                          <span>{spec.friend}</span>
                          {canUseStored && <Zap className="w-2.5 h-2.5" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Savage Roast Feed */}
      <div className="bg-slate-900 border border-slate-700/80 rounded-xl p-3.5 flex-1 flex flex-col min-h-[170px] max-h-[260px]">
        <div className="flex items-center justify-between text-xs font-semibold text-amber-300 mb-2">
          <span className="inline-flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5" />
            Savage Roast ও ডায়ালগ ফিড
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
            <Sparkles className="w-3 h-3" />
            Live
          </span>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {state.dialogues.map((d) => (
            <div
              key={d.id}
              className="bg-slate-950/75 border border-slate-800 rounded-lg px-3 py-2 text-xs leading-relaxed"
            >
              <span className="font-bold text-amber-400">{d.speaker}: </span>
              <span className="text-slate-200">{d.text}</span>
            </div>
          ))}
        </div>
      </div>

    </aside>
  );
}
