import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FINISHED_STEPS,
  MAX_TRACK_STEPS,
  PROPERTY_BY_TRACK,
  START_TRACK_INDEX,
  STATION_BY_TRACK,
  getTrackIndexAfterSteps,
  isSafeTrackTile,
} from './boardGeometry';
import {
  HARD_MEDICAL_QUESTIONS,
  PLAYER_THEME,
  POWER_UPS,
  PROPERTIES,
  STATIONS,
} from './data';
import {
  buildDialogue,
  calculateDoctorsRecovery,
  calculateRent,
  checkWinCondition,
  chooseAiToken,
  circularTrackDistance,
  createInitialGameState,
  generateDoctorsQuestions,
  generateDramaQuestions,
  getNearestOwnedPropertyTrack,
  getNextActivePlayerIndex,
  getRandomBcsQuestion,
  getRandomExtraDialogue,
  getRandomFriendTaunt,
  getStepsForTrackIndex,
  getValidTokenMoves,
  isTokenProtected,
  playerOwnsFullSet,
  randomPick,
  rollUnbiasedDice,
  spawnPowerUpIfReady,
} from './rules';
import type {
  FriendPowerUpId,
  GameSettings,
  GameState,
  PlayerState,
  TokenState,
} from './types';
import { soundFx } from '../utils/sound';

const DEFAULT_SETTINGS: GameSettings = {
  mode: 'SOLO_AI',
  playerCount: 4,
  startingCash: 10000,
  tokensPerPlayer: 4,
  soundEnabled: true,
  campusTwistsEnabled: true,
};

function prependDialogue(
  dialogues: GameState['dialogues'],
  speaker: string,
  text: string,
  tone: GameState['dialogues'][number]['tone'] = 'roast',
  color?: GameState['dialogues'][number]['color']
) {
  return [buildDialogue(speaker, text, tone, color), ...dialogues].slice(0, 40);
}

export function useLudopolyGame() {
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [state, setState] = useState<GameState>(() => {
    const initial = createInitialGameState(DEFAULT_SETTINGS);
    return { ...initial, phase: 'TITLE_MENU' };
  });
  const [diceAnimating, setDiceAnimating] = useState(false);
  const lastNamesRef = useRef<Record<number, string>>({});

  // Keep document.body.dataset.state synced with state machine
  useEffect(() => {
    const mapPhase: Record<GameState['phase'], string> = {
      TITLE_MENU: 'title',
      PLAYING: 'playing',
      PAUSED: 'paused',
      GAME_OVER: 'gameover',
    };
    document.body.dataset.state = mapPhase[state.phase];
  }, [state.phase]);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const startGame = useCallback(
    (playerNames?: Record<number, string>) => {
      if (playerNames) lastNamesRef.current = playerNames;
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const next = createInitialGameState(settings, lastNamesRef.current);
      setState(next);
      soundFx.powerUp(settings.soundEnabled);
    },
    [settings]
  );

  // Support ?autostart=1
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      startGame(lastNamesRef.current);
    }
  }, [startGame]);

  const restartMatch = useCallback(() => {
    startGame(lastNamesRef.current);
  }, [startGame]);

  const backToTitle = useCallback(() => {
    setState((prev) => ({ ...prev, phase: 'TITLE_MENU' }));
  }, []);

  const togglePause = useCallback(() => {
    setState((prev) => {
      if (prev.phase === 'PLAYING') return { ...prev, phase: 'PAUSED' };
      if (prev.phase === 'PAUSED') return { ...prev, phase: 'PLAYING' };
      return prev;
    });
  }, []);

  const finishTurnAdvance = useCallback((draft: GameState, grantBonusRoll: boolean): GameState => {
    // Check victory first
    const win = checkWinCondition(
      draft.players,
      draft.tokens,
      draft.settings.tokensPerPlayer
    );
    if (win.winnerId !== null) {
      soundFx.victory(draft.settings.soundEnabled);
      return {
        ...draft,
        phase: 'GAME_OVER',
        winnerId: win.winnerId,
        winReason: win.reason,
      };
    }

    // Check if current player went bankrupt
    const curr = draft.players[draft.currentPlayerIndex];
    if (curr && !curr.eliminated && curr.cash < 0) {
      if (!curr.usedDoctorsChance) {
        return {
          ...draft,
          turnStep: 'DOCTORS_ASSESSMENT',
          pendingDoctors: {
            playerId: curr.id,
            debtAmount: Math.abs(curr.cash),
            questions: generateDoctorsQuestions(),
            currentIndex: 0,
            correctCount: 0,
            stage: 'PROMPT',
            recoveryCash: 0,
          },
          dialogues: prependDialogue(
            draft.dialogues,
            'ব্যাংক ম্যানেজার',
            'তোর তো পকেট একদম ফকির! ৩ জন ডাক্তারের সামনে Assessment Test দিবি নাকি হার মানবি?',
            'system',
            curr.color
          ),
        };
      } else {
        // Already used second chance -> eliminate
        const nextPlayers = draft.players.map((p) =>
          p.id === curr.id ? { ...p, eliminated: true } : p
        );
        const nextOwnership = { ...draft.tileOwnership };
        for (const [k, own] of Object.entries(nextOwnership)) {
          if (own.ownerId === curr.id) delete nextOwnership[Number(k)];
        }
        const postElimWin = checkWinCondition(
          nextPlayers,
          draft.tokens,
          draft.settings.tokensPerPlayer
        );
        if (postElimWin.winnerId !== null) {
          soundFx.victory(draft.settings.soundEnabled);
          return {
            ...draft,
            players: nextPlayers,
            tileOwnership: nextOwnership,
            phase: 'GAME_OVER',
            winnerId: postElimWin.winnerId,
            winReason: postElimWin.reason,
          };
        }
        const nextIdx = getNextActivePlayerIndex(nextPlayers, draft.currentPlayerIndex);
        return {
          ...draft,
          players: nextPlayers,
          tileOwnership: nextOwnership,
          currentPlayerIndex: nextIdx,
          turnStep: 'WAIT_ROLL',
          diceValue: null,
          dialogues: prependDialogue(
            draft.dialogues,
            'বোর্ড',
            `${curr.name} দ্বিতীয়বার দেউলিয়া হয়ে খেলা থেকে আউট হয়ে গেছে!`,
            'system',
            curr.color
          ),
        };
      }
    }

    // Decrement paralysis on current player's tokens at end of their turn
    const updatedTokens = draft.tokens.map((t) =>
      t.playerId === curr.id && t.paralysisTurnsLeft > 0
        ? { ...t, paralysisTurnsLeft: t.paralysisTurnsLeft - 1 }
        : t
    );

    if (grantBonusRoll && !curr.eliminated) {
      return {
        ...draft,
        tokens: updatedTokens,
        turnStep: 'WAIT_ROLL',
        diceValue: null,
      };
    }

    const nextIdx = getNextActivePlayerIndex(draft.players, draft.currentPlayerIndex);
    return {
      ...draft,
      tokens: updatedTokens,
      currentPlayerIndex: nextIdx,
      turnStep: 'WAIT_ROLL',
      diceValue: null,
    };
  }, []);

  const triggerPowerUpPickup = useCallback(
    (draft: GameState, player: PlayerState, powerUpId: FriendPowerUpId): GameState => {
      const spec = POWER_UPS[powerUpId];
      soundFx.powerUp(draft.settings.soundEnabled);
      let next = {
        ...draft,
        players: draft.players.map((p) =>
          p.id === player.id
            ? { ...p, stats: { ...p.stats, powerUpsUsed: p.stats.powerUpsUsed + 1 } }
            : p
        ),
        dialogues: prependDialogue(
          draft.dialogues,
          spec.friend,
          getRandomFriendTaunt(powerUpId),
          'powerup',
          player.color
        ),
      };

      const ownProps = PROPERTIES.filter(
        (p) => next.tileOwnership[p.trackIndex]?.ownerId === player.id
      );
      const opponentProps = PROPERTIES.filter(
        (p) =>
          next.tileOwnership[p.trackIndex] &&
          next.tileOwnership[p.trackIndex].ownerId !== player.id
      );
      const ownTrackTokens = next.tokens.filter(
        (t) => t.playerId === player.id && t.positionType === 'TRACK'
      );
      const opponentTrackTokens = next.tokens.filter(
        (t) => t.playerId !== player.id && t.positionType === 'TRACK'
      );

      // Immediate passive/buff power-ups
      if (powerUpId === 'shuvo') {
        next.players = next.players.map((p) =>
          p.id === player.id ? { ...p, friendshipShieldActive: true } : p
        );
        return finishTurnAdvance(next, false);
      }
      if (powerUpId === 'sakib') {
        next.players = next.players.map((p) =>
          p.id === player.id ? { ...p, socialImmunityTurnsLeft: 3 } : p
        );
        return finishTurnAdvance(next, false);
      }
      if (powerUpId === 'mushfiq') {
        next.players = next.players.map((p) =>
          p.id === player.id ? { ...p, familyTurnStealsLeft: 3 } : p
        );
        return finishTurnAdvance(next, false);
      }

      // Check if needs to be stored due to missing prerequisites
      const storeInstead = () => {
        next.players = next.players.map((p) =>
          p.id === player.id
            ? { ...p, storedPowerUps: [...p.storedPowerUps, powerUpId] }
            : p
        );
        next.dialogues = prependDialogue(
          next.dialogues,
          'Inventory',
          `${player.name} "${spec.friend}" Power-Up-টা Inventory-তে Store করে রাখলো!`,
          'system',
          player.color
        );
        return finishTurnAdvance(next, false);
      };

      if (powerUpId === 'morshed' || powerUpId === 'sharif' || powerUpId === 'fahim' || powerUpId === 'arnob' || powerUpId === 'maruf') {
        if (ownProps.length === 0) return storeInstead();
      }
      if (powerUpId === 'biplob' && opponentProps.length === 0) return storeInstead();
      if (powerUpId === 'anindam' && ownProps.length === 0) return storeInstead();
      if (powerUpId === 'robin' && ownTrackTokens.length === 0) return storeInstead();
      if (powerUpId === 'mahmudul' && opponentTrackTokens.length === 0) return storeInstead();

      // Jihad marks next 3 opponents with forcedTokenPickByPlayerId immediately
      if (powerUpId === 'jihad') {
        let count = 0;
        let idx = next.currentPlayerIndex;
        const markedIds = new Set<number>();
        for (let step = 0; step < next.players.length - 1 && count < 3; step++) {
          idx = getNextActivePlayerIndex(next.players, idx);
          if (idx !== player.id) {
            markedIds.add(idx);
            count++;
          }
        }
        next.players = next.players.map((p) =>
          markedIds.has(p.id) ? { ...p, forcedTokenPickByPlayerId: player.id } : p
        );
        return finishTurnAdvance(next, false);
      }

      // Interactive Power-Up Steps
      if (powerUpId === 'nirjhar') {
        return {
          ...next,
          turnStep: 'POWERUP_ACTION',
          pendingPowerUp: {
            playerId: player.id,
            powerUpId,
            step: 'PICK_DICE',
            maxSelections: 1,
            selectedIds: [],
            selectedNumbers: [],
          },
        };
      }
      if (powerUpId === 'niloy') {
        return {
          ...next,
          turnStep: 'POWERUP_ACTION',
          pendingPowerUp: {
            playerId: player.id,
            powerUpId,
            step: 'PICK_MULTI_DICE',
            maxSelections: Math.min(3, next.players.filter((p) => !p.eliminated).length - 1 || 1),
            selectedIds: [],
            selectedNumbers: [],
          },
        };
      }
      if (powerUpId === 'rihab' || powerUpId === 'robin') {
        return {
          ...next,
          turnStep: 'POWERUP_ACTION',
          pendingPowerUp: {
            playerId: player.id,
            powerUpId,
            step: 'PICK_TOKEN',
            maxSelections: 1,
            selectedIds: [],
            selectedNumbers: [],
          },
        };
      }
      if (powerUpId === 'mahmudul') {
        return {
          ...next,
          turnStep: 'POWERUP_ACTION',
          pendingPowerUp: {
            playerId: player.id,
            powerUpId,
            step: 'PICK_MULTI_TOKENS',
            maxSelections: 3,
            selectedIds: [],
            selectedNumbers: [],
          },
        };
      }
      if (powerUpId === 'tasbir') {
        return {
          ...next,
          turnStep: 'POWERUP_ACTION',
          pendingPowerUp: {
            playerId: player.id,
            powerUpId,
            step: 'PICK_STATION',
            maxSelections: 1,
            selectedIds: [],
            selectedNumbers: [],
          },
        };
      }
      if (powerUpId === 'anindam') {
        return {
          ...next,
          turnStep: 'POWERUP_ACTION',
          pendingPowerUp: {
            playerId: player.id,
            powerUpId,
            step: 'PICK_BIKE_SPOTS',
            maxSelections: 4,
            selectedIds: [],
            selectedNumbers: [],
          },
        };
      }

      const maxPropsMap: Partial<Record<FriendPowerUpId, number>> = {
        asad: 3,
        morshed: 2,
        sharif: 2,
        fahim: 1,
        arnob: 2,
        biplob: 3,
        maruf: 1,
        rupok: 1,
      };
      return {
        ...next,
        turnStep: 'POWERUP_ACTION',
        pendingPowerUp: {
          playerId: player.id,
          powerUpId,
          step: 'PICK_PROPERTIES',
          maxSelections: maxPropsMap[powerUpId] ?? 1,
          selectedIds: [],
          selectedNumbers: [],
        },
      };
    },
    [finishTurnAdvance]
  );

  const executeTokenMove = useCallback(
    (tokenId: string, overrideDice?: number, noCapture = false) => {
      setState((prev) => {
        const dice = overrideDice ?? prev.diceValue;
        if (!dice) return prev;
        const token = prev.tokens.find((t) => t.id === tokenId);
        if (!token) return prev;
        const mover = prev.players[token.playerId];
        if (!mover) return prev;

        soundFx.step(prev.settings.soundEnabled);

        let next = { ...prev };
        let newToken: TokenState = { ...token };
        const passedTracks: number[] = [];

        if (token.positionType === 'BASE') {
          newToken = {
            ...token,
            positionType: 'TRACK',
            stepsMoved: 0,
            trackIndex: START_TRACK_INDEX[token.color],
            homeStep: 0,
          };
          passedTracks.push(newToken.trackIndex);
        } else {
          const targetSteps = token.stepsMoved + dice;
          for (let s = token.stepsMoved + 1; s <= Math.min(targetSteps, MAX_TRACK_STEPS); s++) {
            passedTracks.push(getTrackIndexAfterSteps(token.color, s));
          }
          if (targetSteps === FINISHED_STEPS) {
            newToken = {
              ...token,
              positionType: 'FINISHED',
              stepsMoved: FINISHED_STEPS,
              homeStep: 5,
            };
          } else if (targetSteps > MAX_TRACK_STEPS) {
            newToken = {
              ...token,
              positionType: 'HOME_COL',
              stepsMoved: targetSteps,
              homeStep: targetSteps - MAX_TRACK_STEPS - 1,
            };
          } else {
            const destTrack = getTrackIndexAfterSteps(token.color, targetSteps);
            newToken = {
              ...token,
              positionType: 'TRACK',
              stepsMoved: targetSteps,
              trackIndex: destTrack,
            };
          }
        }

        let updatedTokens = next.tokens.map((t) => (t.id === token.id ? newToken : t));
        let updatedPlayers = [...next.players];
        let grantBonusRoll = dice === 6;

        // Tick down active auras & zone turns on this roll
        let updatedAuras = next.auras
          .map((a) => (a.ownerId === mover.id ? { ...a, turnsLeft: a.turnsLeft - 1 } : a))
          .filter((a) => a.turnsLeft > 0);

        const updatedOwnership = { ...next.tileOwnership };
        for (const [k, own] of Object.entries(updatedOwnership)) {
          const idx = Number(k);
          updatedOwnership[idx] = {
            ...own,
            tuitionTurnsLeft: own.tuitionTurnsLeft ? Math.max(0, own.tuitionTurnsLeft - 1) : 0,
            loveZoneTurnsLeft: own.loveZoneTurnsLeft ? Math.max(0, own.loveZoneTurnsLeft - 1) : 0,
            neuroChamberTurnsLeft: own.neuroChamberTurnsLeft
              ? Math.max(0, own.neuroChamberTurnsLeft - 1)
              : 0,
            bcsCenterTurnsLeft: own.bcsCenterTurnsLeft
              ? Math.max(0, own.bcsCenterTurnsLeft - 1)
              : 0,
            medicalQuizTurnsLeft: own.medicalQuizTurnsLeft
              ? Math.max(0, own.medicalQuizTurnsLeft - 1)
              : 0,
          };
        }

        // Check Bike Teleport (অনিন্দম)
        let updatedBikeSpots = [...next.bikeSpots];
        if (newToken.positionType === 'TRACK') {
          const bikeIdx = updatedBikeSpots.findIndex((b) => b.trackIndex === newToken.trackIndex);
          if (bikeIdx !== -1) {
            const destPropTrack = getNearestOwnedPropertyTrack(
              newToken.color,
              newToken.stepsMoved,
              mover.id,
              updatedOwnership
            );
            if (destPropTrack !== null) {
              updatedBikeSpots.splice(bikeIdx, 1);
              newToken = {
                ...newToken,
                trackIndex: destPropTrack,
                stepsMoved: getStepsForTrackIndex(newToken.color, destPropTrack),
              };
              updatedTokens = updatedTokens.map((t) => (t.id === newToken.id ? newToken : t));
              next.dialogues = prependDialogue(
                next.dialogues,
                'অনিন্দম',
                getRandomFriendTaunt('anindam'),
                'powerup',
                mover.color
              );
            }
          }
        }

        // Check Pass-Through Tolls (Fahim Tuition)
        for (const pt of passedTracks) {
          const own = updatedOwnership[pt];
          if (own?.tuitionTurnsLeft && own.tuitionTurnsLeft > 0 && own.tuitionOwnerId !== mover.id && own.tuitionOwnerId !== undefined) {
            const fee = 75;
            const recId = own.tuitionOwnerId;
            updatedPlayers = updatedPlayers.map((p) => {
              if (p.id === mover.id) return { ...p, cash: p.cash - fee };
              if (p.id === recId) return { ...p, cash: p.cash + fee };
              return p;
            });
            next.dialogues = prependDialogue(
              next.dialogues,
              'ফাহিম',
              `${mover.name} টিউশন জোনের পাশ দিয়ে গেল — ${fee} টাকা মিডিয়া ফি কাটা হলো!`,
              'powerup',
              mover.color
            );
          }
        }

        // Check Captures & Robin Aura Kill Zone on final Track position
        if (newToken.positionType === 'TRACK' && !noCapture) {
          // 1. Direct landing capture
          if (!isSafeTrackTile(newToken.trackIndex)) {
            const enemies = updatedTokens.filter(
              (t) =>
                t.playerId !== mover.id &&
                t.positionType === 'TRACK' &&
                t.trackIndex === newToken.trackIndex
            );
            for (const enemy of enemies) {
              const enemyOwner = updatedPlayers[enemy.playerId];
              const prot = isTokenProtected(enemy, enemyOwner, updatedAuras);
              if (prot.protectedBy === null) {
                soundFx.capture(next.settings.soundEnabled);
                grantBonusRoll = true;
                updatedTokens = updatedTokens.map((t) =>
                  t.id === enemy.id
                    ? {
                        ...t,
                        positionType: 'BASE',
                        trackIndex: START_TRACK_INDEX[t.color],
                        stepsMoved: -1,
                      }
                    : t
                );
                updatedPlayers = updatedPlayers.map((p) =>
                  p.id === mover.id
                    ? { ...p, stats: { ...p.stats, capturesMade: p.stats.capturesMade + 1 } }
                    : p
                );
                next.dialogues = prependDialogue(
                  next.dialogues,
                  mover.name,
                  getRandomExtraDialogue('capture'),
                  'capture',
                  mover.color
                );
              } else if (prot.protectedBy === 'IRON_SHIELD') {
                updatedTokens = updatedTokens.map((t) =>
                  t.id === enemy.id ? { ...t, hasIronShield: false } : t
                );
                next.dialogues = prependDialogue(
                  next.dialogues,
                  'রিহাব',
                  getRandomExtraDialogue('shieldBlock'),
                  'powerup',
                  enemyOwner.color
                );
              } else if (prot.protectedBy === 'FRIENDSHIP') {
                updatedPlayers = updatedPlayers.map((p) =>
                  p.id === enemyOwner.id ? { ...p, friendshipShieldActive: false } : p
                );
                next.dialogues = prependDialogue(
                  next.dialogues,
                  'শুভ',
                  getRandomFriendTaunt('shuvo'),
                  'powerup',
                  enemyOwner.color
                );
              }
            }
          } else {
            next.dialogues = prependDialogue(
              next.dialogues,
              'Star Safe Zone',
              getRandomExtraDialogue('starSafe'),
              'roast',
              mover.color
            );
            // Optional Campus Twist on secondary Stars
            if (
              next.settings.campusTwistsEnabled &&
              newToken.trackIndex !== START_TRACK_INDEX[mover.color] &&
              Math.random() < 0.45
            ) {
              const bonus = Math.random() < 0.6 ? 150 : -100;
              updatedPlayers = updatedPlayers.map((p) =>
                p.id === mover.id ? { ...p, cash: p.cash + bonus } : p
              );
              next.dialogues = prependDialogue(
                next.dialogues,
                'ক্যাম্পাস টুইস্ট',
                bonus > 0
                  ? `${mover.name}: হলের ডাইনিং-এ হঠাৎ বিরিয়ানি! ১৫০ টাকা বোনাস পাইলি!`
                  : `${mover.name}: লাইব্রেরির লেট ফি! ১০০ টাকা কাটা গেল!`,
                'system',
                'amber'
              );
            }
          }

          // 2. Check if mover walked into/through someone's Robin Aura (±2 circular tiles)
          for (const aura of updatedAuras) {
            if (aura.ownerId === mover.id) continue;
            const auraTok = updatedTokens.find((t) => t.id === aura.tokenId);
            if (!auraTok || auraTok.positionType !== 'TRACK') continue;
            const touchedAura = passedTracks.some(
              (pt) => circularTrackDistance(pt, auraTok.trackIndex) <= 2
            );
            if (touchedAura) {
              const prot = isTokenProtected(newToken, mover, updatedAuras);
              if (prot.protectedBy === null) {
                soundFx.capture(next.settings.soundEnabled);
                newToken = {
                  ...newToken,
                  positionType: 'BASE',
                  trackIndex: START_TRACK_INDEX[newToken.color],
                  stepsMoved: -1,
                };
                updatedTokens = updatedTokens.map((t) => (t.id === newToken.id ? newToken : t));
                next.dialogues = prependDialogue(
                  next.dialogues,
                  'রবিন',
                  getRandomFriendTaunt('robin'),
                  'powerup',
                  next.players[aura.ownerId]?.color
                );
              }
            }
          }
        }

        // Check Arnob Love Zone (±1 tile toll)
        if (newToken.positionType === 'TRACK') {
          for (const [k, own] of Object.entries(updatedOwnership)) {
            if (
              own.loveZoneTurnsLeft &&
              own.loveZoneTurnsLeft > 0 &&
              own.loveZoneOwnerId !== undefined &&
              own.loveZoneOwnerId !== mover.id &&
              circularTrackDistance(Number(k), newToken.trackIndex) <= 1
            ) {
              const toll = 100;
              const recId = own.loveZoneOwnerId;
              updatedPlayers = updatedPlayers.map((p) => {
                if (p.id === mover.id) return { ...p, cash: p.cash - toll };
                if (p.id === recId) return { ...p, cash: p.cash + toll };
                return p;
              });
              next.dialogues = prependDialogue(
                next.dialogues,
                'অর্ণব',
                getRandomFriendTaunt('arnob'),
                'powerup',
                next.players[recId]?.color
              );
              break;
            }
          }
        }

        next = {
          ...next,
          players: updatedPlayers,
          tokens: updatedTokens,
          tileOwnership: updatedOwnership,
          auras: updatedAuras,
          bikeSpots: updatedBikeSpots,
        };

        // Check Power-Up Slot Pickup!
        if (newToken.positionType === 'TRACK') {
          const pickupIdx = next.boardPickups.findIndex(
            (p) => p.slotTrackIndex === newToken.trackIndex
          );
          if (pickupIdx !== -1) {
            const picked = next.boardPickups[pickupIdx];
            const remainingPickups = next.boardPickups.filter((_, i) => i !== pickupIdx);
            next.boardPickups = remainingPickups;
            return triggerPowerUpPickup(next, mover, picked.powerUpId);
          }

          // Check Maruf BCS or Rupok Medical Quiz Gate
          const tileOwn = next.tileOwnership[newToken.trackIndex];
          if (tileOwn?.bcsCenterTurnsLeft && tileOwn.bcsCenterTurnsLeft > 0 && tileOwn.bcsCenterOwnerId !== mover.id) {
            return {
              ...next,
              turnStep: 'QUIZ_CHALLENGE',
              pendingQuiz: {
                kind: 'MARUF_BCS',
                targetPlayerId: mover.id,
                ownerPlayerId: tileOwn.bcsCenterOwnerId ?? tileOwn.ownerId ?? 0,
                questions: [getRandomBcsQuestion()],
                currentIndex: 0,
                correctCount: 0,
                fineAmount: 150,
              },
            };
          }
          if (tileOwn?.medicalQuizTurnsLeft && tileOwn.medicalQuizTurnsLeft > 0 && tileOwn.medicalQuizOwnerId !== mover.id) {
            return {
              ...next,
              turnStep: 'QUIZ_CHALLENGE',
              pendingQuiz: {
                kind: 'RUPOK_MED',
                targetPlayerId: mover.id,
                ownerPlayerId: tileOwn.medicalQuizOwnerId ?? tileOwn.ownerId ?? 0,
                questions: [randomPick(HARD_MEDICAL_QUESTIONS)],
                currentIndex: 0,
                correctCount: 0,
                fineAmount: 200,
              },
            };
          }

          // Check Property or Station Landing
          const prop = PROPERTY_BY_TRACK.get(newToken.trackIndex);
          const station = STATION_BY_TRACK.get(newToken.trackIndex);
          if (prop || station) {
            if (!tileOwn || tileOwn.ownerId === undefined) {
              return {
                ...next,
                turnStep: 'PROPERTY_DECISION',
                pendingPropertyTrackIndex: newToken.trackIndex,
              };
            } else if (tileOwn.ownerId !== mover.id) {
              // Pay Rent!
              const rentOwnerId = tileOwn.ownerId;
              const rent = calculateRent(newToken.trackIndex, next);
              soundFx.cash(next.settings.soundEnabled);
              const ownerNet = rent.totalRent - rent.neuroCut;
              next.players = next.players.map((p) => {
                if (p.id === mover.id) {
                  return {
                    ...p,
                    cash: p.cash - rent.totalRent,
                    stats: { ...p.stats, rentsPaid: p.stats.rentsPaid + rent.totalRent },
                  };
                }
                if (p.id === rent.ownerId) {
                  return {
                    ...p,
                    cash: p.cash + ownerNet,
                    stats: { ...p.stats, rentsCollected: p.stats.rentsCollected + ownerNet },
                  };
                }
                if (rent.neuroOwnerId !== null && p.id === rent.neuroOwnerId) {
                  return { ...p, cash: p.cash + rent.neuroCut };
                }
                return p;
              });
              const line = prop ? randomPick(prop.dialogues) : randomPick(station!.dialogues);
              next.dialogues = prependDialogue(
                next.dialogues,
                next.players[rentOwnerId].name,
                `${line} (${rent.totalRent}৳ ভাড়া)`,
                'property',
                next.players[rentOwnerId].color
              );
              if (rent.neuroCut > 0 && rent.neuroOwnerId !== null) {
                next.dialogues = prependDialogue(
                  next.dialogues,
                  'বিপ্লব',
                  getRandomFriendTaunt('biplob'),
                  'powerup',
                  next.players[rent.neuroOwnerId].color
                );
              }
            }
          }
        }

        if (newToken.positionType === 'FINISHED') {
          grantBonusRoll = true;
          next.dialogues = prependDialogue(
            next.dialogues,
            mover.name,
            `দারুণ! একটা গুটি একদম Center Home-এ ঢুকে গেছে! Bonus Roll!`,
            'system',
            mover.color
          );
        }

        return finishTurnAdvance(next, grantBonusRoll);
      });
    },
    [finishTurnAdvance, triggerPowerUpPickup]
  );

  const rollDice = useCallback(() => {
    setDiceAnimating(true);
    setTimeout(() => setDiceAnimating(false), 280);

    setState((prev) => {
      if (prev.phase !== 'PLAYING' || prev.turnStep !== 'WAIT_ROLL') return prev;
      const currentPlayer = prev.players[prev.currentPlayerIndex];
      soundFx.diceRoll(prev.settings.soundEnabled);

      // Check Niloy Turn Dictator override
      let rolled = rollUnbiasedDice();
      let updatedPlayers = [...prev.players];
      if (currentPlayer.dictatedRollQueue.length > 0) {
        rolled = currentPlayer.dictatedRollQueue[0];
        updatedPlayers = updatedPlayers.map((p) =>
          p.id === currentPlayer.id
            ? { ...p, dictatedRollQueue: p.dictatedRollQueue.slice(1) }
            : p
        );
      }

      // Power-Up Cooldown Respawn check
      const spawnRes = spawnPowerUpIfReady(prev.boardPickups, prev.powerUpCooldownRolls);

      // Tick down Sakib Social Immunity on own roll
      updatedPlayers = updatedPlayers.map((p) => {
        if (p.id !== currentPlayer.id) return p;
        const nextSocial = Math.max(0, p.socialImmunityTurnsLeft - 1);
        const nextNoSix = rolled === 6 ? 0 : p.noSixStreak + 1;
        const nextConsecSix = rolled === 6 ? p.consecutiveSixes + 1 : 0;
        return {
          ...p,
          socialImmunityTurnsLeft: nextSocial,
          noSixStreak: nextNoSix,
          consecutiveSixes: nextConsecSix,
        };
      });

      let dialogues = prev.dialogues;
      if (spawnRes.spawned) {
        dialogues = prependDialogue(
          dialogues,
          'বোর্ড',
          `নতুন Power-Up স্পন হয়েছে: ${POWER_UPS[spawnRes.spawned.powerUpId].friend}!`,
          'system',
          'cyan'
        );
      }

      const refreshedCurrent = updatedPlayers[prev.currentPlayerIndex];
      // Triple 6 rule
      if (refreshedCurrent.consecutiveSixes >= 3) {
        updatedPlayers = updatedPlayers.map((p) =>
          p.id === currentPlayer.id ? { ...p, consecutiveSixes: 0 } : p
        );
        dialogues = prependDialogue(
          dialogues,
          currentPlayer.name,
          getRandomExtraDialogue('tripleSix'),
          'roast',
          currentPlayer.color
        );
        return finishTurnAdvance(
          {
            ...prev,
            players: updatedPlayers,
            diceValue: rolled,
            totalDiceRolls: prev.totalDiceRolls + 1,
            boardPickups: spawnRes.boardPickups,
            powerUpCooldownRolls: spawnRes.cooldownRolls,
            dialogues,
          },
          false
        );
      }

      // Check Mushfiq Family Turn steal
      const familyBeneficiary = updatedPlayers.find(
        (p) => p.id !== currentPlayer.id && !p.eliminated && p.familyTurnStealsLeft > 0
      );
      if (familyBeneficiary) {
        updatedPlayers = updatedPlayers.map((p) =>
          p.id === familyBeneficiary.id
            ? { ...p, familyTurnStealsLeft: p.familyTurnStealsLeft - 1 }
            : p
        );
        dialogues = prependDialogue(
          dialogues,
          'মুশফিক',
          `${currentPlayer.name}-এর ${rolled} চালটা ফ্যামিলির খাতিরে ${familyBeneficiary.name} নিয়ে নিলো!`,
          'powerup',
          familyBeneficiary.color
        );
        const benValid = getValidTokenMoves(prev.tokens, familyBeneficiary.id, rolled);
        if (benValid.length === 0) {
          return finishTurnAdvance(
            {
              ...prev,
              players: updatedPlayers,
              diceValue: rolled,
              totalDiceRolls: prev.totalDiceRolls + 1,
              boardPickups: spawnRes.boardPickups,
              powerUpCooldownRolls: spawnRes.cooldownRolls,
              dialogues,
            },
            false
          );
        }
        const chosen = chooseAiToken(prev, benValid, rolled);
        setTimeout(() => executeTokenMove(chosen.id, rolled, true), 180);
        return {
          ...prev,
          players: updatedPlayers,
          diceValue: rolled,
          totalDiceRolls: prev.totalDiceRolls + 1,
          boardPickups: spawnRes.boardPickups,
          powerUpCooldownRolls: spawnRes.cooldownRolls,
          dialogues,
          turnStep: 'AI_THINKING',
        };
      }

      if (rolled === 6) {
        dialogues = prependDialogue(
          dialogues,
          currentPlayer.name,
          getRandomExtraDialogue('rollSix'),
          'roast',
          currentPlayer.color
        );
      } else if (refreshedCurrent.noSixStreak >= 3) {
        dialogues = prependDialogue(
          dialogues,
          'রোস্টার',
          `${currentPlayer.name}: ${getRandomExtraDialogue('noSixStreak')}`,
          'roast',
          currentPlayer.color
        );
      }

      const validMoves = getValidTokenMoves(prev.tokens, currentPlayer.id, rolled);
      if (validMoves.length === 0) {
        dialogues = prependDialogue(
          dialogues,
          currentPlayer.name,
          `ছক্কায় ${rolled} উঠেছে, কিন্তু কোনো গুটি নড়ানোর সুযোগ নেই!`,
          'system',
          currentPlayer.color
        );
        return finishTurnAdvance(
          {
            ...prev,
            players: updatedPlayers,
            diceValue: rolled,
            totalDiceRolls: prev.totalDiceRolls + 1,
            boardPickups: spawnRes.boardPickups,
            powerUpCooldownRolls: spawnRes.cooldownRolls,
            dialogues,
          },
          false
        );
      }

      // Check Jihad Forced Token Pick
      if (currentPlayer.forcedTokenPickByPlayerId !== null) {
        const dictatorId = currentPlayer.forcedTokenPickByPlayerId;
        updatedPlayers = updatedPlayers.map((p) =>
          p.id === currentPlayer.id ? { ...p, forcedTokenPickByPlayerId: null } : p
        );
        const dictator = updatedPlayers[dictatorId];
        dialogues = prependDialogue(
          dialogues,
          'জিহাদ',
          `${dictator?.name ?? 'নেতা'} ঠিক করে দিচ্ছে ${currentPlayer.name} কোন গুটি চালাবে!`,
          'powerup',
          dictator?.color
        );
        if (dictator?.isAI) {
          const picked = validMoves[validMoves.length - 1];
          setTimeout(() => executeTokenMove(picked.id, rolled), 220);
          return {
            ...prev,
            players: updatedPlayers,
            diceValue: rolled,
            totalDiceRolls: prev.totalDiceRolls + 1,
            boardPickups: spawnRes.boardPickups,
            powerUpCooldownRolls: spawnRes.cooldownRolls,
            dialogues,
            turnStep: 'AI_THINKING',
          };
        }
      }

      // Auto-move if all valid tokens are in BASE (rolled 6) or only 1 distinct option exists
      if (currentPlayer.isAI) {
        const chosen = chooseAiToken(prev, validMoves, rolled);
        setTimeout(() => executeTokenMove(chosen.id, rolled), 350);
        return {
          ...prev,
          players: updatedPlayers,
          diceValue: rolled,
          totalDiceRolls: prev.totalDiceRolls + 1,
          boardPickups: spawnRes.boardPickups,
          powerUpCooldownRolls: spawnRes.cooldownRolls,
          dialogues,
          turnStep: 'AI_THINKING',
        };
      }

      if (validMoves.length === 1) {
        setTimeout(() => executeTokenMove(validMoves[0].id, rolled), 220);
        return {
          ...prev,
          players: updatedPlayers,
          diceValue: rolled,
          totalDiceRolls: prev.totalDiceRolls + 1,
          boardPickups: spawnRes.boardPickups,
          powerUpCooldownRolls: spawnRes.cooldownRolls,
          dialogues,
          turnStep: 'AI_THINKING',
        };
      }

      return {
        ...prev,
        players: updatedPlayers,
        diceValue: rolled,
        totalDiceRolls: prev.totalDiceRolls + 1,
        boardPickups: spawnRes.boardPickups,
        powerUpCooldownRolls: spawnRes.cooldownRolls,
        dialogues,
        turnStep: 'SELECT_TOKEN',
      };
    });
  }, [executeTokenMove, finishTurnAdvance]);

  const buyPendingProperty = useCallback(() => {
    setState((prev) => {
      if (prev.turnStep !== 'PROPERTY_DECISION' || prev.pendingPropertyTrackIndex === null) {
        return prev;
      }
      const trackIdx = prev.pendingPropertyTrackIndex;
      const buyer = prev.players[prev.currentPlayerIndex];
      const prop = PROPERTY_BY_TRACK.get(trackIdx);
      const station = STATION_BY_TRACK.get(trackIdx);
      if (!prop && !station) return prev;

      const basePrice = prop ? prop.buyPrice : station!.buyPrice;
      const existing = prev.tileOwnership[trackIdx];
      const isForeign = existing?.isForeignBy !== undefined && existing.isForeignBy !== buyer.id;
      const price = isForeign ? basePrice * 3 : basePrice;
      if (buyer.cash < price) return prev;

      soundFx.cash(prev.settings.soundEnabled);
      const foreignOwnerId = isForeign ? existing.isForeignBy : undefined;

      const nextPlayers = prev.players.map((p) => {
        if (p.id === buyer.id) return { ...p, cash: p.cash - price };
        if (foreignOwnerId !== undefined && p.id === foreignOwnerId) {
          return { ...p, cash: p.cash + basePrice * 2 };
        }
        return p;
      });

      const nextOwnership = {
        ...prev.tileOwnership,
        [trackIdx]: {
          ownerId: buyer.id,
          hasHotel: false,
        },
      };

      const name = prop ? prop.name : station!.name;
      let dialogues = prependDialogue(
        prev.dialogues,
        buyer.name,
        `${name} কিনে ফেললো (${price}৳)!`,
        'property',
        buyer.color
      );
      if (isForeign) {
        dialogues = prependDialogue(
          dialogues,
          'আসাদ',
          getRandomFriendTaunt('asad'),
          'powerup',
          prev.players[foreignOwnerId!]?.color
        );
      }

      return finishTurnAdvance(
        {
          ...prev,
          players: nextPlayers,
          tileOwnership: nextOwnership,
          pendingPropertyTrackIndex: null,
          dialogues,
        },
        prev.diceValue === 6
      );
    });
  }, [finishTurnAdvance]);

  const startAuctionForPendingProperty = useCallback(() => {
    setState((prev) => {
      if (prev.turnStep !== 'PROPERTY_DECISION' || prev.pendingPropertyTrackIndex === null) {
        return prev;
      }
      const trackIdx = prev.pendingPropertyTrackIndex;
      const prop = PROPERTY_BY_TRACK.get(trackIdx);
      const station = STATION_BY_TRACK.get(trackIdx);
      const name = prop ? prop.name : station?.name ?? 'Property';
      const basePrice = prop ? prop.buyPrice : station?.buyPrice ?? 1000;

      const firstBidder = getNextActivePlayerIndex(prev.players, prev.currentPlayerIndex);
      return {
        ...prev,
        turnStep: 'AUCTION',
        pendingPropertyTrackIndex: null,
        auction: {
          tileTrackIndex: trackIdx,
          tileName: name,
          basePrice,
          currentBid: Math.round(basePrice * 0.5),
          highestBidderId: null,
          activeBidderIndex: firstBidder,
          passedPlayerIds: [],
        },
      };
    });
  }, []);

  const placeAuctionBid = useCallback(
    (increment: number) => {
      setState((prev) => {
        if (prev.turnStep !== 'AUCTION' || !prev.auction) return prev;
        const auc = prev.auction;
        const bidder = prev.players[auc.activeBidderIndex];
        const newBid = auc.highestBidderId === null ? auc.currentBid + increment : auc.currentBid + increment;
        if (bidder.cash < newBid) return prev;

        const aliveIds = prev.players.filter((p) => !p.eliminated).map((p) => p.id);
        const remaining = aliveIds.filter((id) => !auc.passedPlayerIds.includes(id));
        if (remaining.length <= 1) {
          // Instant win
          soundFx.cash(prev.settings.soundEnabled);
          const nextPlayers = prev.players.map((p) =>
            p.id === bidder.id ? { ...p, cash: p.cash - newBid } : p
          );
          const nextOwn = {
            ...prev.tileOwnership,
            [auc.tileTrackIndex]: { ownerId: bidder.id, hasHotel: false },
          };
          return finishTurnAdvance(
            {
              ...prev,
              players: nextPlayers,
              tileOwnership: nextOwn,
              auction: null,
              dialogues: prependDialogue(
                prev.dialogues,
                bidder.name,
                `নিলামে ${auc.tileName} জিতে নিলো (${newBid}৳)!`,
                'property',
                bidder.color
              ),
            },
            prev.diceValue === 6
          );
        }

        // Advance to next non-passed bidder
        let nextIdx = auc.activeBidderIndex;
        for (let i = 0; i < prev.players.length; i++) {
          nextIdx = getNextActivePlayerIndex(prev.players, nextIdx);
          if (!auc.passedPlayerIds.includes(nextIdx) && nextIdx !== bidder.id) break;
        }
        return {
          ...prev,
          auction: {
            ...auc,
            currentBid: newBid,
            highestBidderId: bidder.id,
            activeBidderIndex: nextIdx,
          },
        };
      });
    },
    [finishTurnAdvance]
  );

  const passAuctionBid = useCallback(() => {
    setState((prev) => {
      if (prev.turnStep !== 'AUCTION' || !prev.auction) return prev;
      const auc = prev.auction;
      const passer = prev.players[auc.activeBidderIndex];
      const passed = [...auc.passedPlayerIds, passer.id];
      const remaining = prev.players
        .filter((p) => !p.eliminated && !passed.includes(p.id))
        .map((p) => p.id);

      if (remaining.length === 0 || (remaining.length === 1 && auc.highestBidderId === remaining[0])) {
        if (auc.highestBidderId !== null) {
          const winner = prev.players[auc.highestBidderId];
          soundFx.cash(prev.settings.soundEnabled);
          const nextPlayers = prev.players.map((p) =>
            p.id === winner.id ? { ...p, cash: p.cash - auc.currentBid } : p
          );
          const nextOwn = {
            ...prev.tileOwnership,
            [auc.tileTrackIndex]: { ownerId: winner.id, hasHotel: false },
          };
          return finishTurnAdvance(
            {
              ...prev,
              players: nextPlayers,
              tileOwnership: nextOwn,
              auction: null,
              dialogues: prependDialogue(
                prev.dialogues,
                winner.name,
                `নিলামে ${auc.tileName} দখল করলো (${auc.currentBid}৳)!`,
                'property',
                winner.color
              ),
            },
            prev.diceValue === 6
          );
        }
        return finishTurnAdvance(
          {
            ...prev,
            auction: null,
            dialogues: prependDialogue(
              prev.dialogues,
              'নিলাম',
              `কেউ বিড না করায় ${auc.tileName} খালি থেকে গেল!`,
              'system'
            ),
          },
          prev.diceValue === 6
        );
      }

      let nextIdx = auc.activeBidderIndex;
      for (let i = 0; i < prev.players.length; i++) {
        nextIdx = getNextActivePlayerIndex(prev.players, nextIdx);
        if (!passed.includes(nextIdx)) break;
      }

      return {
        ...prev,
        auction: {
          ...auc,
          passedPlayerIds: passed,
          activeBidderIndex: nextIdx,
        },
      };
    });
  }, [finishTurnAdvance]);

  const buildHotel = useCallback((trackIndex: number) => {
    setState((prev) => {
      const prop = PROPERTY_BY_TRACK.get(trackIndex);
      if (!prop) return prev;
      const own = prev.tileOwnership[trackIndex];
      const player = prev.players[prev.currentPlayerIndex];
      if (!own || own.ownerId !== player.id || own.hasHotel) return prev;
      if (!playerOwnsFullSet(prev.tileOwnership, player.id, prop.setId)) return prev;
      if (player.cash < prop.hotelCost) return prev;

      soundFx.cash(prev.settings.soundEnabled);
      return {
        ...prev,
        players: prev.players.map((p) =>
          p.id === player.id ? { ...p, cash: p.cash - prop.hotelCost } : p
        ),
        tileOwnership: {
          ...prev.tileOwnership,
          [trackIndex]: { ...own, hasHotel: true },
        },
        dialogues: prependDialogue(
          prev.dialogues,
          player.name,
          `${prop.name}-এ Hotel তৈরি! ${getRandomExtraDialogue('hotelBuilt')}`,
          'property',
          player.color
        ),
      };
    });
  }, []);

  // Power-Up Interactive Handlers
  const useStoredPowerUp = useCallback(
    (powerUpId: FriendPowerUpId) => {
      setState((prev) => {
        if (prev.turnStep !== 'WAIT_ROLL') return prev;
        const curr = prev.players[prev.currentPlayerIndex];
        const idx = curr.storedPowerUps.indexOf(powerUpId);
        if (idx === -1) return prev;
        const nextStored = [...curr.storedPowerUps];
        nextStored.splice(idx, 1);
        const updated = {
          ...prev,
          players: prev.players.map((p) =>
            p.id === curr.id ? { ...p, storedPowerUps: nextStored } : p
          ),
        };
        return triggerPowerUpPickup(updated, curr, powerUpId);
      });
    },
    [triggerPowerUpPickup]
  );

  const togglePowerUpSelectId = useCallback((id: string) => {
    setState((prev) => {
      if (!prev.pendingPowerUp) return prev;
      const cur = prev.pendingPowerUp.selectedIds;
      const exists = cur.includes(id);
      let nextIds = exists ? cur.filter((x) => x !== id) : [...cur, id];
      if (!exists && nextIds.length > prev.pendingPowerUp.maxSelections) {
        nextIds = nextIds.slice(1);
      }
      return {
        ...prev,
        pendingPowerUp: { ...prev.pendingPowerUp, selectedIds: nextIds },
      };
    });
  }, []);

  const pickPowerUpDiceNumber = useCallback(
    (num: number) => {
      setState((prev) => {
        if (!prev.pendingPowerUp) return prev;
        const pending = prev.pendingPowerUp;
        if (pending.powerUpId === 'nirjhar') {
          const valid = getValidTokenMoves(prev.tokens, pending.playerId, num);
          if (valid.length === 0) {
            return finishTurnAdvance(
              {
                ...prev,
                pendingPowerUp: null,
                diceValue: num,
                dialogues: prependDialogue(
                  prev.dialogues,
                  'নির্ঝর',
                  `PDF থেকে ${num} সিলেক্ট করলেও কোনো গুটি নড়ানোর নেই!`,
                  'powerup'
                ),
              },
              false
            );
          }
          if (valid.length === 1) {
            setTimeout(() => executeTokenMove(valid[0].id, num), 200);
            return {
              ...prev,
              pendingPowerUp: null,
              diceValue: num,
              turnStep: 'AI_THINKING',
            };
          }
          return {
            ...prev,
            pendingPowerUp: null,
            diceValue: num,
            turnStep: 'SELECT_TOKEN',
          };
        }
        // Niloy multi dice
        if (pending.selectedNumbers.length < pending.maxSelections) {
          return {
            ...prev,
            pendingPowerUp: {
              ...pending,
              selectedNumbers: [...pending.selectedNumbers, num],
            },
          };
        }
        return prev;
      });
    },
    [executeTokenMove, finishTurnAdvance]
  );

  const confirmPendingPowerUp = useCallback(() => {
    setState((prev) => {
      if (!prev.pendingPowerUp) return prev;
      const pending = prev.pendingPowerUp;
      const activator = prev.players[pending.playerId];
      let next: GameState = { ...prev, pendingPowerUp: null };

      if (pending.powerUpId === 'niloy') {
        let idx = pending.playerId;
        const updatedPlayers = [...next.players];
        for (const n of pending.selectedNumbers) {
          idx = getNextActivePlayerIndex(updatedPlayers, idx);
          if (idx !== pending.playerId) {
            updatedPlayers[idx] = {
              ...updatedPlayers[idx],
              dictatedRollQueue: [...updatedPlayers[idx].dictatedRollQueue, n],
            };
          }
        }
        next.players = updatedPlayers;
        return finishTurnAdvance(next, false);
      }

      if (pending.powerUpId === 'rihab') {
        const tid = pending.selectedIds[0];
        next.tokens = next.tokens.map((t) =>
          t.id === tid ? { ...t, hasIronShield: true } : t
        );
        return finishTurnAdvance(next, false);
      }

      if (pending.powerUpId === 'robin') {
        const tid = pending.selectedIds[0];
        next.auras = [
          ...next.auras,
          {
            id: `aura-${Date.now()}`,
            type: 'ROBIN_AURA',
            ownerId: pending.playerId,
            tokenId: tid,
            turnsLeft: 3,
          },
        ];
        return finishTurnAdvance(next, false);
      }

      if (pending.powerUpId === 'mahmudul') {
        const idSet = new Set(pending.selectedIds);
        next.tokens = next.tokens.map((t) =>
          idSet.has(t.id) ? { ...t, paralysisTurnsLeft: 2 } : t
        );
        return finishTurnAdvance(next, false);
      }

      if (pending.powerUpId === 'anindam') {
        const spots = pending.selectedIds.map((s) => ({
          trackIndex: Number(s),
          ownerId: pending.playerId,
        }));
        next.bikeSpots = [...next.bikeSpots, ...spots];
        return finishTurnAdvance(next, false);
      }

      if (pending.powerUpId === 'tasbir') {
        const stTrack = Number(pending.selectedIds[0] ?? STATIONS[0].trackIndex);
        return {
          ...next,
          turnStep: 'QUIZ_CHALLENGE',
          pendingQuiz: {
            kind: 'TASBIR_DRAMA',
            targetPlayerId: pending.playerId,
            ownerPlayerId: pending.playerId,
            questions: generateDramaQuestions(),
            currentIndex: 0,
            correctCount: 0,
            targetStationTrackIndex: stTrack,
          },
        };
      }

      // Property modifications (Asad, Morshed, Sharif, Fahim, Arnob, Biplob, Maruf, Rupok)
      const nextOwn = { ...next.tileOwnership };
      for (const s of pending.selectedIds) {
        const tIdx = Number(s);
        const existing = nextOwn[tIdx];
        if (pending.powerUpId === 'asad') {
          nextOwn[tIdx] = {
            ownerId: existing?.ownerId,
            hasHotel: existing?.hasHotel ?? false,
            isForeignBy: pending.playerId,
          };
        } else if (existing) {
          if (pending.powerUpId === 'morshed') nextOwn[tIdx] = { ...existing, hasHotel: true };
          else if (pending.powerUpId === 'sharif') nextOwn[tIdx] = { ...existing, hasLeaderTaxBy: pending.playerId };
          else if (pending.powerUpId === 'fahim') nextOwn[tIdx] = { ...existing, tuitionTurnsLeft: 4, tuitionOwnerId: pending.playerId };
          else if (pending.powerUpId === 'arnob') nextOwn[tIdx] = { ...existing, loveZoneTurnsLeft: 4, loveZoneOwnerId: pending.playerId };
          else if (pending.powerUpId === 'biplob') nextOwn[tIdx] = { ...existing, neuroChamberTurnsLeft: 10, neuroChamberOwnerId: pending.playerId };
          else if (pending.powerUpId === 'maruf') nextOwn[tIdx] = { ...existing, bcsCenterTurnsLeft: 6, bcsCenterOwnerId: pending.playerId };
          else if (pending.powerUpId === 'rupok') nextOwn[tIdx] = { ...existing, medicalQuizTurnsLeft: 6, medicalQuizOwnerId: pending.playerId };
        }
      }

      // Asad compensation if <3 empty properties existed
      if (pending.powerUpId === 'asad') {
        const missing = 3 - pending.selectedIds.length;
        if (missing > 0) {
          const comp = missing * 300;
          next.players = next.players.map((p) =>
            p.id === activator.id ? { ...p, cash: p.cash + comp } : p
          );
        }
      }

      next.tileOwnership = nextOwn;
      return finishTurnAdvance(next, false);
    });
  }, [finishTurnAdvance]);

  const answerQuizChallenge = useCallback(
    (optionIndex: number) => {
      setState((prev) => {
        if (prev.turnStep !== 'QUIZ_CHALLENGE' || !prev.pendingQuiz) return prev;
        const quiz = prev.pendingQuiz;
        const q = quiz.questions[quiz.currentIndex];
        const isCorrect = optionIndex === q.correctIndex;
        const nextCorrect = quiz.correctCount + (isCorrect ? 1 : 0);

        if (quiz.currentIndex + 1 < quiz.questions.length) {
          return {
            ...prev,
            pendingQuiz: {
              ...quiz,
              currentIndex: quiz.currentIndex + 1,
              correctCount: nextCorrect,
            },
          };
        }

        // Quiz Complete!
        let next = { ...prev, pendingQuiz: null };
        if (quiz.kind === 'TASBIR_DRAMA' && quiz.targetStationTrackIndex !== undefined) {
          const stTrack = quiz.targetStationTrackIndex;
          const st = STATION_BY_TRACK.get(stTrack);
          const discountMap: Record<number, number> = { 3: 0, 2: 300, 1: 600, 0: 900 };
          const cost = discountMap[nextCorrect] ?? 900;
          const buyer = next.players[quiz.targetPlayerId];

          if (nextCorrect === 3 || buyer.cash >= cost) {
            soundFx.cash(next.settings.soundEnabled);
            next.players = next.players.map((p) =>
              p.id === buyer.id ? { ...p, cash: p.cash - cost } : p
            );
            next.tileOwnership = {
              ...next.tileOwnership,
              [stTrack]: { ownerId: buyer.id, hasHotel: false },
            };
            next.dialogues = prependDialogue(
              next.dialogues,
              'তাসবির',
              `ড্রামা কুইজে ${nextCorrect}/3 সঠিক! ${st?.name ?? 'Station'} মাত্র ${cost} টাকায় দখল করে নিলো!`,
              'powerup',
              buyer.color
            );
          }
          return finishTurnAdvance(next, false);
        }

        // Maruf BCS / Rupok Medical Quiz Gate
        const target = next.players[quiz.targetPlayerId];
        if (nextCorrect > 0) {
          next.dialogues = prependDialogue(
            next.dialogues,
            quiz.kind === 'MARUF_BCS' ? 'মারুফ' : 'রূপক',
            `${target.name} সঠিক উত্তর দিয়েছে! ফ্রি পাস পেয়ে গেল!`,
            'powerup',
            target.color
          );
        } else {
          const fine = quiz.fineAmount ?? 150;
          soundFx.cash(next.settings.soundEnabled);
          next.players = next.players.map((p) => {
            if (p.id === quiz.targetPlayerId) return { ...p, cash: p.cash - fine };
            if (p.id === quiz.ownerPlayerId) return { ...p, cash: p.cash + fine };
            return p;
          });
          next.dialogues = prependDialogue(
            next.dialogues,
            quiz.kind === 'MARUF_BCS' ? 'মারুফ' : 'রূপক',
            `${target.name} ভুল উত্তর দিয়েছে! ${fine} টাকা জরিমানা কাটা হলো!`,
            'powerup',
            target.color
          );
        }
        return finishTurnAdvance(next, prev.diceValue === 6);
      });
    },
    [finishTurnAdvance]
  );

  // 3 Doctors Bankruptcy Assessment Handlers
  const chooseDoctorsAssessment = useCallback(
    (accept: boolean) => {
      setState((prev) => {
        if (!prev.pendingDoctors) return prev;
        const pid = prev.pendingDoctors.playerId;
        if (!accept) {
          const nextPlayers = prev.players.map((p) =>
            p.id === pid ? { ...p, eliminated: true, usedDoctorsChance: true } : p
          );
          return finishTurnAdvance(
            {
              ...prev,
              players: nextPlayers,
              pendingDoctors: null,
              dialogues: prependDialogue(
                prev.dialogues,
                prev.players[pid].name,
                'দেউলিয়া হয়ে খেলা থেকে বিদায় নিলো!',
                'system'
              ),
            },
            false
          );
        }
        return {
          ...prev,
          pendingDoctors: { ...prev.pendingDoctors, stage: 'QUIZ' },
        };
      });
    },
    [finishTurnAdvance]
  );

  const answerDoctorQuestion = useCallback((optionIdx: number) => {
    setState((prev) => {
      if (!prev.pendingDoctors) return prev;
      const doc = prev.pendingDoctors;
      const q = doc.questions[doc.currentIndex];
      const nextCorrect = doc.correctCount + (optionIdx === q.correctIndex ? 1 : 0);
      if (doc.currentIndex + 1 < doc.questions.length) {
        return {
          ...prev,
          pendingDoctors: {
            ...doc,
            currentIndex: doc.currentIndex + 1,
            correctCount: nextCorrect,
          },
        };
      }
      const res = calculateDoctorsRecovery(nextCorrect);
      return {
        ...prev,
        pendingDoctors: {
          ...doc,
          correctCount: nextCorrect,
          stage: 'RESULT',
          recoveryCash: res.recoveryCash,
        },
      };
    });
  }, []);

  const finishDoctorsAssessment = useCallback(() => {
    setState((prev) => {
      if (!prev.pendingDoctors) return prev;
      const doc = prev.pendingDoctors;
      const res = calculateDoctorsRecovery(doc.correctCount);
      const nextPlayers = prev.players.map((p) => {
        if (p.id !== doc.playerId) return p;
        return {
          ...p,
          usedDoctorsChance: true,
          eliminated: !res.survived,
          cash: res.survived ? res.recoveryCash : 0,
        };
      });
      return finishTurnAdvance(
        {
          ...prev,
          players: nextPlayers,
          pendingDoctors: null,
          dialogues: prependDialogue(
            prev.dialogues,
            '৩ Doctors Board',
            res.message,
            'system',
            prev.players[doc.playerId]?.color
          ),
        },
        false
      );
    });
  }, [finishTurnAdvance]);

  // Automated AI Turn Driver
  useEffect(() => {
    if (state.phase !== 'PLAYING') return;
    const curr = state.players[state.currentPlayerIndex];

    // 1. AI Wait Roll
    if (state.turnStep === 'WAIT_ROLL' && curr?.isAI) {
      const t = setTimeout(() => rollDice(), 650);
      return () => clearTimeout(t);
    }

    // 2. AI Property Decision
    if (state.turnStep === 'PROPERTY_DECISION' && curr?.isAI && state.pendingPropertyTrackIndex !== null) {
      const prop = PROPERTY_BY_TRACK.get(state.pendingPropertyTrackIndex);
      const station = STATION_BY_TRACK.get(state.pendingPropertyTrackIndex);
      const price = prop ? prop.buyPrice : station?.buyPrice ?? 1000;
      const t = setTimeout(() => {
        if (curr.cash >= price + 500) buyPendingProperty();
        else startAuctionForPendingProperty();
      }, 550);
      return () => clearTimeout(t);
    }

    // 3. AI Auction Bid
    if (state.turnStep === 'AUCTION' && state.auction) {
      const bidder = state.players[state.auction.activeBidderIndex];
      if (bidder?.isAI) {
        const minBid =
          state.auction.highestBidderId === null
            ? state.auction.currentBid
            : state.auction.currentBid + 100;
        const maxWilling = Math.round(state.auction.basePrice * 1.15);
        const t = setTimeout(() => {
          if (bidder.cash >= minBid && minBid <= maxWilling) {
            placeAuctionBid(minBid - state.auction!.currentBid);
          } else {
            passAuctionBid();
          }
        }, 450);
        return () => clearTimeout(t);
      }
    }

    // 4. AI Power-Up Action auto-resolve (all 19 Power-Ups)
    if (state.turnStep === 'POWERUP_ACTION' && state.pendingPowerUp) {
      const owner = state.players[state.pendingPowerUp.playerId];
      if (owner?.isAI) {
        const t = setTimeout(() => {
          setState((prev) => {
            if (!prev.pendingPowerUp) return prev;
            const p = prev.pendingPowerUp;
            let next: GameState = { ...prev, pendingPowerUp: null };

            if (p.powerUpId === 'nirjhar') {
              const valid = getValidTokenMoves(prev.tokens, p.playerId, 6);
              const pickDice = valid.length > 0 ? 6 : 1;
              const v2 = getValidTokenMoves(prev.tokens, p.playerId, pickDice);
              if (v2.length > 0) {
                setTimeout(() => executeTokenMove(v2[0].id, pickDice), 250);
                return { ...next, diceValue: pickDice, turnStep: 'AI_THINKING' };
              }
              return finishTurnAdvance(next, false);
            }

            if (p.powerUpId === 'niloy') {
              let idx = p.playerId;
              const updatedPlayers = [...next.players];
              for (let i = 0; i < Math.min(3, updatedPlayers.length - 1); i++) {
                idx = getNextActivePlayerIndex(updatedPlayers, idx);
                if (idx !== p.playerId) {
                  updatedPlayers[idx] = {
                    ...updatedPlayers[idx],
                    dictatedRollQueue: [...updatedPlayers[idx].dictatedRollQueue, 1],
                  };
                }
              }
              next.players = updatedPlayers;
              return finishTurnAdvance(next, false);
            }

            if (p.powerUpId === 'rihab') {
              const ownTok = next.tokens.find(
                (tok) => tok.playerId === p.playerId && tok.positionType !== 'FINISHED' && !tok.hasIronShield
              );
              if (ownTok) {
                next.tokens = next.tokens.map((tok) =>
                  tok.id === ownTok.id ? { ...tok, hasIronShield: true } : tok
                );
              }
              return finishTurnAdvance(next, false);
            }

            if (p.powerUpId === 'robin') {
              const ownTrackTok = next.tokens.find(
                (tok) => tok.playerId === p.playerId && tok.positionType === 'TRACK'
              );
              if (ownTrackTok) {
                next.auras = [
                  ...next.auras,
                  {
                    id: `aura-${Date.now()}`,
                    type: 'ROBIN_AURA',
                    ownerId: p.playerId,
                    tokenId: ownTrackTok.id,
                    turnsLeft: 3,
                  },
                ];
              }
              return finishTurnAdvance(next, false);
            }

            if (p.powerUpId === 'mahmudul') {
              const enemyIds = new Set(
                next.tokens
                  .filter((tok) => tok.playerId !== p.playerId && tok.positionType === 'TRACK')
                  .slice(0, 3)
                  .map((tok) => tok.id)
              );
              next.tokens = next.tokens.map((tok) =>
                enemyIds.has(tok.id) ? { ...tok, paralysisTurnsLeft: 2 } : tok
              );
              return finishTurnAdvance(next, false);
            }

            if (p.powerUpId === 'anindam') {
              const spots = [2, 15, 28, 41].map((tr) => ({
                trackIndex: tr,
                ownerId: p.playerId,
              }));
              next.bikeSpots = [...next.bikeSpots, ...spots];
              return finishTurnAdvance(next, false);
            }

            if (p.powerUpId === 'tasbir') {
              const targetSt = STATIONS.find((s) => !next.tileOwnership[s.trackIndex]) ?? STATIONS[0];
              return {
                ...next,
                turnStep: 'QUIZ_CHALLENGE',
                pendingQuiz: {
                  kind: 'TASBIR_DRAMA',
                  targetPlayerId: p.playerId,
                  ownerPlayerId: p.playerId,
                  questions: generateDramaQuestions(),
                  currentIndex: 0,
                  correctCount: 0,
                  targetStationTrackIndex: targetSt.trackIndex,
                },
              };
            }

            // Property-targeting AI power-ups
            const nextOwn = { ...next.tileOwnership };
            if (p.powerUpId === 'asad') {
              const emptyProps = PROPERTIES.filter((pr) => !nextOwn[pr.trackIndex]).slice(0, 3);
              for (const pr of emptyProps) {
                nextOwn[pr.trackIndex] = { hasHotel: false, isForeignBy: p.playerId };
              }
              const missing = 3 - emptyProps.length;
              if (missing > 0) {
                next.players = next.players.map((pl) =>
                  pl.id === p.playerId ? { ...pl, cash: pl.cash + missing * 300 } : pl
                );
              }
            } else if (p.powerUpId === 'biplob') {
              const oppProps = PROPERTIES.filter(
                (pr) => nextOwn[pr.trackIndex]?.ownerId !== undefined && nextOwn[pr.trackIndex].ownerId !== p.playerId
              ).slice(0, 3);
              for (const pr of oppProps) {
                nextOwn[pr.trackIndex] = { ...nextOwn[pr.trackIndex], neuroChamberTurnsLeft: 10, neuroChamberOwnerId: p.playerId };
              }
            } else {
              const ownProps = PROPERTIES.filter((pr) => nextOwn[pr.trackIndex]?.ownerId === p.playerId).slice(0, p.maxSelections);
              for (const pr of ownProps) {
                const ex = nextOwn[pr.trackIndex];
                if (p.powerUpId === 'morshed') nextOwn[pr.trackIndex] = { ...ex, hasHotel: true };
                else if (p.powerUpId === 'sharif') nextOwn[pr.trackIndex] = { ...ex, hasLeaderTaxBy: p.playerId };
                else if (p.powerUpId === 'fahim') nextOwn[pr.trackIndex] = { ...ex, tuitionTurnsLeft: 4, tuitionOwnerId: p.playerId };
                else if (p.powerUpId === 'arnob') nextOwn[pr.trackIndex] = { ...ex, loveZoneTurnsLeft: 4, loveZoneOwnerId: p.playerId };
                else if (p.powerUpId === 'maruf') nextOwn[pr.trackIndex] = { ...ex, bcsCenterTurnsLeft: 6, bcsCenterOwnerId: p.playerId };
                else if (p.powerUpId === 'rupok') nextOwn[pr.trackIndex] = { ...ex, medicalQuizTurnsLeft: 6, medicalQuizOwnerId: p.playerId };
              }
            }
            next.tileOwnership = nextOwn;
            return finishTurnAdvance(next, false);
          });
        }, 500);
        return () => clearTimeout(t);
      }
    }

    // 5. AI Quiz Challenge
    if (state.turnStep === 'QUIZ_CHALLENGE' && state.pendingQuiz) {
      const target = state.players[state.pendingQuiz.targetPlayerId];
      if (target?.isAI) {
        const t = setTimeout(() => {
          const q = state.pendingQuiz!.questions[state.pendingQuiz!.currentIndex];
          const guess = Math.random() < 0.55 ? q.correctIndex : (q.correctIndex + 1) % 4;
          answerQuizChallenge(guess);
        }, 550);
        return () => clearTimeout(t);
      }
    }

    // 6. AI Doctors Assessment
    if (state.turnStep === 'DOCTORS_ASSESSMENT' && state.pendingDoctors) {
      const p = state.players[state.pendingDoctors.playerId];
      if (p?.isAI) {
        const t = setTimeout(() => {
          if (state.pendingDoctors!.stage === 'PROMPT') chooseDoctorsAssessment(true);
          else if (state.pendingDoctors!.stage === 'QUIZ') {
            const q = state.pendingDoctors!.questions[state.pendingDoctors!.currentIndex];
            const guess = Math.random() < 0.55 ? q.correctIndex : (q.correctIndex + 1) % 4;
            answerDoctorQuestion(guess);
          } else {
            finishDoctorsAssessment();
          }
        }, 500);
        return () => clearTimeout(t);
      }
    }
  }, [
    state,
    rollDice,
    buyPendingProperty,
    startAuctionForPendingProperty,
    placeAuctionBid,
    passAuctionBid,
    executeTokenMove,
    finishTurnAdvance,
    answerQuizChallenge,
    chooseDoctorsAssessment,
    answerDoctorQuestion,
    finishDoctorsAssessment,
  ]);

  const validTokenIds = new Set<string>(
    state.turnStep === 'SELECT_TOKEN' && state.diceValue !== null
      ? getValidTokenMoves(
          state.tokens,
          state.players[state.currentPlayerIndex].id,
          state.diceValue
        ).map((t) => t.id)
      : []
  );

  return {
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
  };
}
