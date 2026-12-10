import { Bike, Building2, Lock, Shield, Star, Train, Trophy, Zap } from 'lucide-react';
import {
  HOME_COLUMN_COORDS,
  PROPERTY_BY_TRACK,
  START_TRACK_INDEX,
  STATION_BY_TRACK,
  TRACK_COORDS,
  getTileKind,
} from '../game/boardGeometry';
import { PLAYER_THEME, POWER_UPS } from '../game/data';
import { circularTrackDistance } from '../game/rules';
import type { FriendPowerUpId, GameState, PlayerColor, TokenState } from '../game/types';
import { PowerUpIcon } from './PowerUpIcon';

interface GameBoardProps {
  state: GameState;
  validTokenIds: Set<string>;
  onSelectToken: (tokenId: string) => void;
  onInspectPowerUp: (id: FriendPowerUpId, remainingTurns?: number | null) => void;
  onSelectBoardTileForPowerUp?: (trackIndex: number) => void;
}

const SHORT_PROP_NAMES: Record<string, string> = {
  tinshed: 'টিনশেড',
  hasnahena: 'বাগান',
  premchand: 'সাইকিয়া.',
  newman: 'নিউম্যান',
  alauddin: 'আলাউদ্দিন',
  ladies_hostel: 'লেডিস',
  main_hostel: 'মেইন হো.',
  intern_hostel: 'ইন্টার্ন',
  edward: 'এডওয়ার্ড',
  college_bhavan: 'কলেজ',
  opd: 'OPD',
  emergency: 'ইমার্জ.',
};

const SHORT_STATION_NAMES: Record<string, string> = {
  police: 'পুলিশ',
  fire: 'ফায়ার',
  wasa: 'ওয়াসা',
  power: 'বিদ্যুৎ',
};

const SET_COLORS: Record<string, string> = {
  set1: '#ef4444',
  set2: '#22c55e',
  set3: '#eab308',
  set4: '#3b82f6',
};

export function GameBoard({
  state,
  validTokenIds,
  onSelectToken,
  onInspectPowerUp,
  onSelectBoardTileForPowerUp,
}: GameBoardProps) {
  const tokensByTrack = new Map<number, TokenState[]>();
  const tokensByHomeCol = new Map<string, TokenState[]>();
  const baseTokensByPlayer = new Map<number, TokenState[]>();
  const finishedCounts = new Map<number, number>();

  for (const t of state.tokens) {
    if (t.positionType === 'BASE') {
      const list = baseTokensByPlayer.get(t.playerId) ?? [];
      list.push(t);
      baseTokensByPlayer.set(t.playerId, list);
    } else if (t.positionType === 'TRACK') {
      const list = tokensByTrack.get(t.trackIndex) ?? [];
      list.push(t);
      tokensByTrack.set(t.trackIndex, list);
    } else if (t.positionType === 'HOME_COL') {
      const key = `${t.color}-${t.homeStep}`;
      const list = tokensByHomeCol.get(key) ?? [];
      list.push(t);
      tokensByHomeCol.set(key, list);
    } else if (t.positionType === 'FINISHED') {
      finishedCounts.set(t.playerId, (finishedCounts.get(t.playerId) ?? 0) + 1);
    }
  }

  const pickupByTrack = new Map(state.boardPickups.map((p) => [p.slotTrackIndex, p]));
  const bikeByTrack = new Map(state.bikeSpots.map((b) => [b.trackIndex, b]));

  const auraTracks = new Set<number>();
  for (const aura of state.auras) {
    if (aura.turnsLeft <= 0) continue;
    const t = state.tokens.find((tok) => tok.id === aura.tokenId);
    if (t && t.positionType === 'TRACK') {
      for (let idx = 0; idx < 52; idx++) {
        if (circularTrackDistance(t.trackIndex, idx) <= 2) {
          auraTracks.add(idx);
        }
      }
    }
  }

  const isTileInLoveZone = (trackIndex: number): { active: boolean; turnsLeft: number } => {
    for (const [k, own] of Object.entries(state.tileOwnership)) {
      if (own.loveZoneTurnsLeft && own.loveZoneTurnsLeft > 0) {
        if (circularTrackDistance(Number(k), trackIndex) <= 1) {
          return { active: true, turnsLeft: own.loveZoneTurnsLeft };
        }
      }
    }
    return { active: false, turnsLeft: 0 };
  };

  const renderTokenChip = (t: TokenState, compact = false) => {
    const isSelectable = validTokenIds.has(t.id);
    const theme = PLAYER_THEME[t.color];
    const hasAura = state.auras.some((a) => a.tokenId === t.id && a.turnsLeft > 0);
    const sizeClass = compact ? 'w-3.5 h-3.5 text-[8px]' : 'w-5 h-5 text-[10px]';

    return (
      <button
        key={t.id}
        type="button"
        disabled={!isSelectable}
        onClick={(e) => {
          e.stopPropagation();
          if (isSelectable) onSelectToken(t.id);
        }}
        title={`${PLAYER_THEME[t.color].defaultName} #${t.tokenIndex + 1}${
          t.hasIronShield ? ' (Iron Shield)' : ''
        }${t.paralysisTurnsLeft > 0 ? ` (Locked ${t.paralysisTurnsLeft}t)` : ''}`}
        aria-label={`Token ${t.color} ${t.tokenIndex + 1}${isSelectable ? ' selectable' : ''}`}
        className={`relative rounded-full font-mono-num font-bold flex items-center justify-center shadow-md transition-transform ${sizeClass} ${
          isSelectable
            ? 'ring-2 ring-white scale-110 cursor-pointer hover:scale-125 z-20'
            : 'cursor-default'
        } ${hasAura ? 'ring-2 ring-pink-400' : ''}`}
        style={{
          backgroundColor: theme.hex,
          color: t.color === 'yellow' ? '#0b1120' : '#ffffff',
          border: '1.5px solid rgba(255,255,255,0.85)',
        }}
      >
        <span>{t.tokenIndex + 1}</span>
        {t.hasIronShield && (
          <Shield
            className="w-2.5 h-2.5 text-cyan-300 absolute -top-1 -right-1 drop-shadow"
            aria-hidden="true"
          />
        )}
        {t.paralysisTurnsLeft > 0 && (
          <Lock
            className="w-2.5 h-2.5 text-emerald-300 absolute -bottom-1 -right-1 drop-shadow"
            aria-hidden="true"
          />
        )}
      </button>
    );
  };

  const renderBase = (color: PlayerColor, gridArea: string) => {
    const player = state.players.find((p) => p.color === color);
    const theme = PLAYER_THEME[color];
    const baseTokens = player ? baseTokensByPlayer.get(player.id) ?? [] : [];
    const isCurrent = player && state.players[state.currentPlayerIndex]?.id === player.id;
    const isDimmed = !player || player.eliminated;

    return (
      <div
        key={`base-${color}`}
        style={{ gridArea }}
        className={`relative p-2 sm:p-2.5 rounded-lg border flex flex-col justify-between transition-opacity ${
          isDimmed ? 'opacity-40 bg-slate-900/70 border-slate-800' : 'bg-slate-900/95 border-slate-700'
        } ${isCurrent ? 'ring-2 ring-amber-400' : ''}`}
      >
        <div
          className="h-1.5 w-full rounded-full mb-1"
          style={{ backgroundColor: theme.hex }}
        />
        <div className="flex items-center justify-between gap-1 text-[10px] sm:text-xs leading-tight">
          <span className="font-bold text-slate-100 truncate">
            {player ? player.name : theme.labelBn}
          </span>
          {player && !player.eliminated && (
            <span className="font-mono-num text-amber-300 font-semibold shrink-0">
              {player.cash.toLocaleString('en-US')}৳
            </span>
          )}
        </div>

        <div
          className={`flex-1 grid gap-1 place-items-center bg-slate-950/75 rounded-md p-1.5 mt-1 border border-slate-800 ${
            state.settings.tokensPerPlayer === 10 ? 'grid-cols-5' : 'grid-cols-2'
          }`}
        >
          {player && !player.eliminated ? (
            baseTokens.length > 0 ? (
              baseTokens.map((t) => renderTokenChip(t, state.settings.tokensPerPlayer === 10))
            ) : (
              <span className="col-span-full text-[10px] text-slate-500">সব গুটি মাঠে</span>
            )
          ) : (
            <span className="col-span-full text-[10px] text-slate-600">
              {player?.eliminated ? 'Eliminated' : 'Empty'}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      data-testid="game-board"
      className="w-full max-w-[min(86vh,700px)] aspect-square mx-auto bg-[#121a2b] border-2 border-slate-700 rounded-xl p-1.5 sm:p-2 shadow-2xl select-none"
    >
      <div
        className="w-full h-full grid gap-[2px]"
        style={{
          gridTemplateColumns: 'repeat(15, minmax(0, 1fr))',
          gridTemplateRows: 'repeat(15, minmax(0, 1fr))',
        }}
      >
        {/* 4 Corner Bases */}
        {renderBase('red', '1 / 1 / 7 / 7')}
        {renderBase('green', '1 / 10 / 7 / 16')}
        {renderBase('yellow', '10 / 10 / 16 / 16')}
        {renderBase('blue', '10 / 1 / 16 / 7')}

        {/* Center Home (3x3) */}
        <div
          style={{ gridArea: '7 / 7 / 10 / 10' }}
          className="relative rounded-md overflow-hidden border border-amber-500/70 bg-slate-900 flex items-center justify-center"
        >
          <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full" aria-hidden="true">
            <polygon points="0,0 50,50 0,100" fill="#ef4444" fillOpacity="0.28" />
            <polygon points="0,0 100,0 50,50" fill="#22c55e" fillOpacity="0.28" />
            <polygon points="100,0 100,100 50,50" fill="#eab308" fillOpacity="0.28" />
            <polygon points="0,100 100,100 50,50" fill="#3b82f6" fillOpacity="0.28" />
          </svg>
          <div className="relative z-10 flex flex-col items-center justify-center text-center p-1">
            <Trophy className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400" />
            <span className="text-[9px] sm:text-[10px] font-bold text-amber-200 leading-none mt-0.5">
              HOME
            </span>
            <div className="flex flex-wrap justify-center gap-1 mt-1">
              {state.players.map((p) => {
                const cnt = finishedCounts.get(p.id) ?? 0;
                if (cnt === 0) return null;
                return (
                  <span
                    key={p.id}
                    className="text-[9px] font-mono-num font-bold px-1 rounded"
                    style={{
                      backgroundColor: PLAYER_THEME[p.color].hex,
                      color: p.color === 'yellow' ? '#0b1120' : '#ffffff',
                    }}
                  >
                    {cnt}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* 20 Home Column Tiles */}
        {(['red', 'green', 'yellow', 'blue'] as PlayerColor[]).map((color) =>
          HOME_COLUMN_COORDS[color].map((coord, stepIdx) => {
            const tokensHere = tokensByHomeCol.get(`${color}-${stepIdx}`) ?? [];
            return (
              <div
                key={`hc-${color}-${stepIdx}`}
                style={{
                  gridRow: coord.row + 1,
                  gridColumn: coord.col + 1,
                  backgroundColor: `${PLAYER_THEME[color].hex}2e`,
                  borderColor: `${PLAYER_THEME[color].hex}66`,
                }}
                className="relative rounded-[3px] border flex flex-wrap items-center justify-center gap-0.5 p-0.5"
              >
                {tokensHere.map((t) => renderTokenChip(t, true))}
              </div>
            );
          })
        )}

        {/* 52 Outer Track Tiles */}
        {TRACK_COORDS.map((coord, trackIndex) => {
          const kind = getTileKind(trackIndex);
          const prop = PROPERTY_BY_TRACK.get(trackIndex);
          const station = STATION_BY_TRACK.get(trackIndex);
          const ownership = state.tileOwnership[trackIndex];
          const pickup = pickupByTrack.get(trackIndex);
          const bike = bikeByTrack.get(trackIndex);
          const tokensHere = tokensByTrack.get(trackIndex) ?? [];
          const loveZone = isTileInLoveZone(trackIndex);
          const inRobinAura = auraTracks.has(trackIndex);

          const startColor = (Object.entries(START_TRACK_INDEX).find(
            ([, idx]) => idx === trackIndex
          )?.[0] ?? null) as PlayerColor | null;

          let bgClass = 'bg-slate-800/80 border-slate-700/80';
          if (startColor) {
            bgClass = 'bg-slate-800 border-amber-400/60';
          } else if (kind === 'STAR') {
            bgClass = 'bg-slate-800 border-amber-500/40';
          } else if (prop) {
            bgClass = 'bg-slate-900 border-slate-600/80';
          } else if (station) {
            bgClass = 'bg-slate-900 border-cyan-500/40';
          } else if (kind === 'POWERUP_SLOT') {
            bgClass = 'bg-slate-800/90 border-cyan-400/35';
          }

          const ownerColor =
            ownership?.ownerId !== undefined
              ? PLAYER_THEME[state.players[ownership.ownerId]?.color ?? 'red']
              : null;

          return (
            <div
              key={`track-${trackIndex}`}
              onClick={() => onSelectBoardTileForPowerUp?.(trackIndex)}
              style={{
                gridRow: coord.row + 1,
                gridColumn: coord.col + 1,
                boxShadow: ownerColor ? `inset 0 0 0 1.5px ${ownerColor.hex}` : undefined,
              }}
              title={
                prop
                  ? `${prop.name} (${prop.buyPrice}৳)`
                  : station
                  ? `${station.name} (${station.buyPrice}৳)`
                  : pickup
                  ? `Power-Up: ${POWER_UPS[pickup.powerUpId].friend}`
                  : `Tile ${trackIndex + 1}`
              }
              className={`relative rounded-[3px] border flex flex-col items-center justify-center overflow-hidden p-[1px] ${bgClass} ${
                inRobinAura ? 'ring-1 ring-pink-500' : ''
              } ${loveZone.active ? 'ring-1 ring-rose-400/80' : ''}`}
            >
              {/* Property Set Bar */}
              {prop && (
                <div
                  className="w-full h-[3px] shrink-0"
                  style={{ backgroundColor: SET_COLORS[prop.setId] }}
                />
              )}
              {/* Start Color Indicator */}
              {startColor && (
                <div
                  className="w-full h-[3px] shrink-0"
                  style={{ backgroundColor: PLAYER_THEME[startColor].hex }}
                />
              )}

              {/* Tile Micro Content (under tokens) */}
              <div className="flex-1 w-full flex flex-col items-center justify-center text-center leading-none pointer-events-none">
                {(kind === 'START_STAR' || kind === 'STAR') && (
                  <Star className="w-3 h-3 text-amber-400 fill-amber-400/40" />
                )}

                {prop && (
                  <>
                    <span className="text-[6px] sm:text-[7.5px] font-semibold text-slate-200 truncate max-w-full px-[1px]">
                      {SHORT_PROP_NAMES[prop.id]}
                    </span>
                    <span className="text-[5.5px] sm:text-[7px] font-mono-num text-amber-300/90">
                      {ownership?.isForeignBy !== undefined ? `${prop.buyPrice * 3}৳` : `${prop.buyPrice}৳`}
                    </span>
                  </>
                )}

                {station && (
                  <>
                    <Train className="w-2.5 h-2.5 text-cyan-300" />
                    <span className="text-[7px] font-semibold text-cyan-200 truncate max-w-full">
                      {SHORT_STATION_NAMES[station.id]}
                    </span>
                  </>
                )}

                {kind === 'POWERUP_SLOT' && !pickup && (
                  <Zap className="w-2.5 h-2.5 text-cyan-400/45" />
                )}
              </div>

              {/* Hotel / Zone Badges */}
              {ownership?.hasHotel && (
                <Building2
                  className="w-2.5 h-2.5 text-amber-300 absolute top-[4px] right-[1px]"
                  aria-label="Hotel built"
                />
              )}

              {/* Tap-to-Inspect Board Pickup Button */}
              {pickup && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onInspectPowerUp(pickup.powerUpId, null);
                  }}
                  aria-label={`Inspect ${POWER_UPS[pickup.powerUpId].friend} power-up`}
                  className="absolute inset-0.5 rounded-[2px] flex flex-col items-center justify-center text-slate-950 font-bold z-10 hover:brightness-110 transition-transform active:scale-95"
                  style={{ backgroundColor: POWER_UPS[pickup.powerUpId].accentHex }}
                >
                  <PowerUpIcon iconKey={POWER_UPS[pickup.powerUpId].iconKey} className="w-3 h-3" />
                  <span className="text-[6px] leading-none font-bold truncate max-w-full px-[1px]">
                    {POWER_UPS[pickup.powerUpId].friend}
                  </span>
                </button>
              )}

              {/* Bike Spot Badge */}
              {bike && !pickup && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onInspectPowerUp('anindam', null);
                  }}
                  aria-label="Inspect অনিন্দম Bike Teleport"
                  className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-orange-500 text-slate-950 flex items-center justify-center z-10"
                >
                  <Bike className="w-2.5 h-2.5" />
                </button>
              )}

              {/* Active Property Power-Up Inspector Dots */}
              {ownership && (ownership.tuitionTurnsLeft || ownership.bcsCenterTurnsLeft || ownership.medicalQuizTurnsLeft || ownership.neuroChamberTurnsLeft || ownership.isForeignBy !== undefined || ownership.hasLeaderTaxBy !== undefined) ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (ownership.tuitionTurnsLeft) onInspectPowerUp('fahim', ownership.tuitionTurnsLeft);
                    else if (ownership.bcsCenterTurnsLeft) onInspectPowerUp('maruf', ownership.bcsCenterTurnsLeft);
                    else if (ownership.medicalQuizTurnsLeft) onInspectPowerUp('rupok', ownership.medicalQuizTurnsLeft);
                    else if (ownership.neuroChamberTurnsLeft) onInspectPowerUp('biplob', ownership.neuroChamberTurnsLeft);
                    else if (ownership.isForeignBy !== undefined) onInspectPowerUp('asad', null);
                    else if (ownership.hasLeaderTaxBy !== undefined) onInspectPowerUp('sharif', null);
                  }}
                  aria-label="Inspect active property power-up"
                  className="absolute top-[4px] left-[1px] w-2.5 h-2.5 rounded-full bg-amber-400 border border-slate-950 z-10"
                />
              ) : null}

              {/* Tokens Occupying This Tile */}
              {tokensHere.length > 0 && (
                <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-[1px] p-[1px] z-20 pointer-events-auto">
                  {tokensHere.map((t) => renderTokenChip(t, tokensHere.length > 1))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
