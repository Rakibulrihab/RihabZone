import {
  FINISHED_STEPS,
  MAX_TRACK_STEPS,
  POWERUP_SLOT_INDICES,
  PROPERTY_BY_TRACK,
  START_TRACK_INDEX,
  STATION_BY_TRACK,
  getPlayerColorsForCount,
  getTrackIndexAfterSteps,
  isSafeTrackTile,
} from './boardGeometry';
import {
  BCS_QUESTIONS,
  DOCTORS_QUESTIONS,
  DRAMA_QUIZ_SETS,
  EXTRA_DIALOGUES,
  PLAYER_THEME,
  POWER_UPS,
  POWER_UP_LIST,
  PROPERTIES,
  STATIONS,
} from './data';
import type {
  ActiveAuraEffect,
  BoardPowerUpPickup,
  DialogueEntry,
  FriendPowerUpId,
  GameSettings,
  GameState,
  PlayerState,
  QuizQuestion,
  TokenState,
} from './types';

export function randomPick<T>(arr: readonly T[]): T {
  const idx = Math.floor(Math.random() * arr.length);
  return arr[idx];
}

/**
 * Zero-bias cryptographic random dice roll (1..6) using rejection sampling
 */
export function rollUnbiasedDice(): number {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.getRandomValues) {
    return Math.floor(Math.random() * 6) + 1;
  }
  const arr = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / 6) * 6;
  let val = 0;
  do {
    cryptoObj.getRandomValues(arr);
    val = arr[0];
  } while (val >= limit);
  return (val % 6) + 1;
}

export function circularTrackDistance(a: number, b: number): number {
  const diff = Math.abs(a - b);
  return Math.min(diff, 52 - diff);
}

export function buildDialogue(
  speaker: string,
  text: string,
  tone: DialogueEntry['tone'] = 'roast',
  color?: DialogueEntry['color']
): DialogueEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    speaker,
    text,
    tone,
    color,
  };
}

export function spawnInitialPickups(): BoardPowerUpPickup[] {
  const shuffledSlots = [...POWERUP_SLOT_INDICES].sort(() => Math.random() - 0.5).slice(0, 3);
  return shuffledSlots.map((slot) => ({
    slotTrackIndex: slot,
    powerUpId: randomPick(POWER_UP_LIST).id,
  }));
}

export function spawnPowerUpIfReady(
  boardPickups: BoardPowerUpPickup[],
  cooldownRolls: number
): { boardPickups: BoardPowerUpPickup[]; cooldownRolls: number; spawned?: BoardPowerUpPickup } {
  if (boardPickups.length >= 3) {
    return { boardPickups, cooldownRolls: 10 };
  }
  const nextCooldown = cooldownRolls - 1;
  if (nextCooldown > 0) {
    return { boardPickups, cooldownRolls: nextCooldown };
  }
  const occupied = new Set(boardPickups.map((p) => p.slotTrackIndex));
  const freeSlots = POWERUP_SLOT_INDICES.filter((s) => !occupied.has(s));
  if (freeSlots.length === 0) {
    return { boardPickups, cooldownRolls: 10 };
  }
  const slot = randomPick(freeSlots);
  const picked = randomPick(POWER_UP_LIST);
  const spawned: BoardPowerUpPickup = {
    slotTrackIndex: slot,
    powerUpId: picked.id,
  };
  return {
    boardPickups: [...boardPickups, spawned],
    cooldownRolls: 10,
    spawned,
  };
}

export function createInitialGameState(
  settings: GameSettings,
  customNames?: Partial<Record<number, string>>
): GameState {
  const colors = getPlayerColorsForCount(settings.playerCount);
  const players: PlayerState[] = colors.map((color, idx) => {
    const isAI = settings.mode === 'SOLO_AI' && idx > 0;
    const baseName = customNames?.[idx]?.trim() || PLAYER_THEME[color].defaultName;
    return {
      id: idx,
      name: isAI ? `${baseName} (Bot)` : baseName,
      color,
      isAI,
      cash: settings.startingCash,
      eliminated: false,
      usedDoctorsChance: false,
      noSixStreak: 0,
      consecutiveSixes: 0,
      storedPowerUps: [],
      friendshipShieldActive: false,
      socialImmunityTurnsLeft: 0,
      dictatedRollQueue: [],
      forcedTokenPickByPlayerId: null,
      familyTurnStealsLeft: 0,
      familyStealOwnerId: null,
      stats: {
        capturesMade: 0,
        rentsCollected: 0,
        rentsPaid: 0,
        powerUpsUsed: 0,
      },
    };
  });

  const tokens: TokenState[] = [];
  players.forEach((p) => {
    for (let i = 0; i < settings.tokensPerPlayer; i++) {
      tokens.push({
        id: `t-${p.id}-${i}`,
        playerId: p.id,
        color: p.color,
        tokenIndex: i,
        positionType: 'BASE',
        trackIndex: START_TRACK_INDEX[p.color],
        homeStep: 0,
        stepsMoved: -1,
        hasIronShield: false,
        paralysisTurnsLeft: 0,
      });
    }
  });

  return {
    phase: 'PLAYING',
    turnStep: 'WAIT_ROLL',
    settings,
    players,
    tokens,
    currentPlayerIndex: 0,
    diceValue: null,
    totalDiceRolls: 0,
    powerUpCooldownRolls: 10,
    boardPickups: spawnInitialPickups(),
    tileOwnership: {},
    auras: [],
    bikeSpots: [],
    pendingPropertyTrackIndex: null,
    auction: null,
    pendingPowerUp: null,
    pendingQuiz: null,
    pendingDoctors: null,
    winnerId: null,
    winReason: null,
    dialogues: [
      buildDialogue(
        'অ্যানাউন্সার',
        'লুডোপলি ফিট কনস্টিলেট বয়েজে স্বাগতম! ছক্কা মারো, প্রোপার্টি দখল করো, আর বন্ধুদের পাওয়ার-আপে রোস্ট করতে থাকো!',
        'system',
        'amber'
      ),
    ],
  };
}

export function getValidTokenMoves(
  tokens: TokenState[],
  playerId: number,
  dice: number
): TokenState[] {
  return tokens.filter((t) => {
    if (t.playerId !== playerId) return false;
    if (t.paralysisTurnsLeft > 0) return false;
    if (t.positionType === 'FINISHED') return false;
    if (t.positionType === 'BASE') {
      return dice === 6;
    }
    return t.stepsMoved + dice <= FINISHED_STEPS;
  });
}

export function playerOwnsFullSet(
  tileOwnership: GameState['tileOwnership'],
  playerId: number,
  setId: string
): boolean {
  const setProps = PROPERTIES.filter((p) => p.setId === setId);
  return setProps.every((p) => tileOwnership[p.trackIndex]?.ownerId === playerId);
}

export function getPlayerStationCount(
  tileOwnership: GameState['tileOwnership'],
  playerId: number
): number {
  return STATIONS.filter((s) => tileOwnership[s.trackIndex]?.ownerId === playerId).length;
}

export function calculateRent(
  trackIndex: number,
  state: GameState
): {
  totalRent: number;
  ownerId: number | null;
  neuroCut: number;
  neuroOwnerId: number | null;
  leaderTaxAdded: number;
} {
  const own = state.tileOwnership[trackIndex];
  if (!own || own.ownerId === undefined) {
    return { totalRent: 0, ownerId: null, neuroCut: 0, neuroOwnerId: null, leaderTaxAdded: 0 };
  }
  const prop = PROPERTY_BY_TRACK.get(trackIndex);
  const station = STATION_BY_TRACK.get(trackIndex);

  let base = 0;
  if (prop) {
    base = own.hasHotel ? prop.hotelRent : prop.baseRent;
  } else if (station) {
    const ownedStations = getPlayerStationCount(state.tileOwnership, own.ownerId);
    // 1 -> 25% (500), 2 -> 50% (1000), 3 -> 75% (1500), 4 -> 100% (2000)
    base = Math.min(4, Math.max(1, ownedStations)) * 500;
  }

  let leaderTaxAdded = 0;
  if (own.hasLeaderTaxBy !== undefined && own.hasLeaderTaxBy === own.ownerId) {
    leaderTaxAdded = Math.round(base * 0.2);
  }
  const totalRent = base + leaderTaxAdded;

  let neuroCut = 0;
  let neuroOwnerId: number | null = null;
  if (
    own.neuroChamberTurnsLeft &&
    own.neuroChamberTurnsLeft > 0 &&
    own.neuroChamberOwnerId !== undefined &&
    own.neuroChamberOwnerId !== own.ownerId
  ) {
    neuroCut = Math.round(totalRent * 0.3);
    neuroOwnerId = own.neuroChamberOwnerId;
  }

  return {
    totalRent,
    ownerId: own.ownerId,
    neuroCut,
    neuroOwnerId,
    leaderTaxAdded,
  };
}

export function calculateDoctorsRecovery(correctCount: number): {
  survived: boolean;
  recoveryCash: number;
  message: string;
} {
  if (correctCount <= 0) {
    return {
      survived: false,
      recoveryCash: 0,
      message: 'তিন ডাক্তারের কাছেই ডাব্বা! তোর দ্বারা আর হবে না ভাই — ডিক্লেয়ার্ড ডেড, বের হ বোর্ড থেকে!',
    };
  }
  if (correctCount === 1) {
    return {
      survived: true,
      recoveryCash: 1500,
      message: 'যাক, কোনোমতে টেনেটুনে পাস করে ১,৫০০ টাকা ভিক্ষা পাইলি! এই কয়টা টাকা নিয়ে বেশি ফাল পাড়িস না!',
    };
  }
  if (correctCount === 2) {
    return {
      survived: true,
      recoveryCash: 3000,
      message: 'নট ব্যাড! ২/৩ পেরে ৩,০০০ টাকা ক্যাশ পেয়ে গেছিস — আইসিইউ থেকে সোজা অ্যাকশনে ফেরত যা!',
    };
  }
  return {
    survived: true,
    recoveryCash: 5000,
    message: 'ওরে ব্রিলিয়ান্ট! দেউলিয়া হয়ে মাথা খুলে গেছে নাকি? ফুল মার্কস পেয়ে ৫,০০০ টাকা নিয়ে কামব্যাক কর!',
  };
}

export function generateDoctorsQuestions(): QuizQuestion[] {
  const med = randomPick(DOCTORS_QUESTIONS.MEDICINE);
  const surg = randomPick(DOCTORS_QUESTIONS.SURGERY);
  const ent = randomPick(DOCTORS_QUESTIONS.ENT);
  return [med, surg, ent];
}

export function generateDramaQuestions(): QuizQuestion[] {
  return [
    randomPick(DRAMA_QUIZ_SETS.pak),
    randomPick(DRAMA_QUIZ_SETS.bolly),
    randomPick(DRAMA_QUIZ_SETS.bd),
  ];
}

export function getNextActivePlayerIndex(players: PlayerState[], currentIdx: number): number {
  const total = players.length;
  for (let offset = 1; offset <= total; offset++) {
    const idx = (currentIdx + offset) % total;
    if (!players[idx].eliminated) return idx;
  }
  return currentIdx;
}

export function checkWinCondition(
  players: PlayerState[],
  tokens: TokenState[],
  tokensPerPlayer: number
): { winnerId: number | null; reason: string | null } {
  const alive = players.filter((p) => !p.eliminated);
  if (alive.length === 1) {
    return {
      winnerId: alive[0].id,
      reason: 'Last Man Standing — বাকি সবাই দেউলিয়া হয়ে বোর্ড থেকে আউট!',
    };
  }
  for (const p of alive) {
    const finishedCount = tokens.filter(
      (t) => t.playerId === p.id && t.positionType === 'FINISHED'
    ).length;
    if (finishedCount >= tokensPerPlayer) {
      return {
        winnerId: p.id,
        reason: `Ludo Victory — নিজের সব ${tokensPerPlayer}টি গুটি নিরাপদে Center Home-এ পৌঁছে দিয়েছে!`,
      };
    }
  }
  return { winnerId: null, reason: null };
}

export function isTokenProtected(
  target: TokenState,
  targetOwner: PlayerState,
  auras: ActiveAuraEffect[]
): { protectedBy: 'STAR' | 'ROBIN_AURA' | 'SOCIAL' | 'IRON_SHIELD' | 'FRIENDSHIP' | null } {
  if (target.positionType !== 'TRACK') return { protectedBy: 'STAR' };
  if (isSafeTrackTile(target.trackIndex)) return { protectedBy: 'STAR' };
  if (auras.some((a) => a.tokenId === target.id && a.turnsLeft > 0)) {
    return { protectedBy: 'ROBIN_AURA' };
  }
  if (targetOwner.socialImmunityTurnsLeft > 0) {
    return { protectedBy: 'SOCIAL' };
  }
  if (target.hasIronShield) {
    return { protectedBy: 'IRON_SHIELD' };
  }
  if (targetOwner.friendshipShieldActive) {
    return { protectedBy: 'FRIENDSHIP' };
  }
  return { protectedBy: null };
}

export function getNearestOwnedPropertyTrack(
  color: TokenState['color'],
  currentSteps: number,
  ownerId: number,
  tileOwnership: GameState['tileOwnership']
): number | null {
  const ownedTracks = Object.entries(tileOwnership)
    .filter(([, own]) => own.ownerId === ownerId && PROPERTY_BY_TRACK.has(Number(own)))
    .map(([t]) => Number(t));

  // Fallback check directly over PROPERTIES
  const ownedProps = PROPERTIES.filter((p) => tileOwnership[p.trackIndex]?.ownerId === ownerId);
  const candidates = ownedProps.map((p) => p.trackIndex);
  if (candidates.length === 0 && ownedTracks.length === 0) return null;

  const currentTrack = getTrackIndexAfterSteps(color, currentSteps);
  let bestTrack = candidates[0] ?? ownedTracks[0];
  let bestDist = 999;
  for (const t of candidates) {
    const dist = circularTrackDistance(currentTrack, t);
    if (dist < bestDist) {
      bestDist = dist;
      bestTrack = t;
    }
  }
  return bestTrack;
}

export function getStepsForTrackIndex(color: TokenState['color'], targetTrack: number): number {
  const start = START_TRACK_INDEX[color];
  return (targetTrack - start + 52) % 52;
}

export function chooseAiToken(state: GameState, validTokens: TokenState[], dice: number): TokenState {
  // Prefer finishing a token, capturing an enemy, landing on power-up or unowned property, or spawning on 6
  let best = validTokens[0];
  let bestScore = -9999;

  for (const t of validTokens) {
    let score = 0;
    if (t.positionType === 'BASE' && dice === 6) {
      score += 55;
    } else {
      const nextSteps = t.stepsMoved + dice;
      if (nextSteps === FINISHED_STEPS) score += 120;
      else if (nextSteps > MAX_TRACK_STEPS) score += 70;
      else {
        const nextTrack = getTrackIndexAfterSteps(t.color, nextSteps);
        const enemyHere = state.tokens.some(
          (other) =>
            other.playerId !== t.playerId &&
            other.positionType === 'TRACK' &&
            other.trackIndex === nextTrack &&
            !isSafeTrackTile(nextTrack)
        );
        if (enemyHere) score += 90;
        if (state.boardPickups.some((p) => p.slotTrackIndex === nextTrack)) score += 60;
        const prop = PROPERTY_BY_TRACK.get(nextTrack);
        const own = state.tileOwnership[nextTrack];
        if (prop && !own) score += 35;
        if (own && own.ownerId !== t.playerId) score -= 40;
        if (isSafeTrackTile(nextTrack)) score += 25;
        score += nextSteps * 0.5;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

export function getRandomFriendTaunt(id: FriendPowerUpId): string {
  const spec = POWER_UPS[id];
  const pool = [...spec.dialogues, ...spec.extraTaunts];
  return randomPick(pool);
}

export function getRandomExtraDialogue(key: keyof typeof EXTRA_DIALOGUES): string {
  return randomPick(EXTRA_DIALOGUES[key]);
}

export function getRandomBcsQuestion(): QuizQuestion {
  return randomPick(BCS_QUESTIONS);
}
