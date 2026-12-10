export type PlayerColor = 'red' | 'green' | 'yellow' | 'blue';

export type GameMode = 'SOLO_AI' | 'PASS_AND_PLAY';

export type GamePhase =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'GAME_OVER';

export type TurnStep =
  | 'WAIT_ROLL'
  | 'SELECT_TOKEN'
  | 'PROPERTY_DECISION'
  | 'AUCTION'
  | 'POWERUP_ACTION'
  | 'QUIZ_CHALLENGE'
  | 'DOCTORS_ASSESSMENT'
  | 'AI_THINKING';

export type PowerUpType = 'ludo' | 'mono';

export type FriendPowerUpId =
  | 'rihab'
  | 'shuvo'
  | 'mushfiq'
  | 'nirjhar'
  | 'niloy'
  | 'mahmudul'
  | 'sakib'
  | 'jihad'
  | 'robin'
  | 'asad'
  | 'morshed'
  | 'sharif'
  | 'fahim'
  | 'arnob'
  | 'biplob'
  | 'maruf'
  | 'rupok'
  | 'tasbir'
  | 'anindam';

export interface PowerUpSpec {
  id: FriendPowerUpId;
  type: PowerUpType;
  friend: string;
  title: string;
  trait: string;
  duration: string;
  target: string;
  rules: string;
  accentHex: string;
  iconKey: string;
  canStore: boolean;
  dialogues: string[];
  extraTaunts: string[];
}

export interface TokenState {
  id: string;
  playerId: number;
  color: PlayerColor;
  tokenIndex: number;
  /**
   * -1 = In Base
   * 0..51 = Outer Track index
   * 52..56 = Home Column (5 steps)
   * 57 = Center Home (Finished)
   */
  positionType: 'BASE' | 'TRACK' | 'HOME_COL' | 'FINISHED';
  trackIndex: number; // 0..51 when TRACK
  homeStep: number; // 0..4 when HOME_COL, 5 when FINISHED
  stepsMoved: number; // total steps moved from start (0..56)
  hasIronShield: boolean; // Rihab shield
  paralysisTurnsLeft: number; // Mahmudul lock
}

export type TileKind =
  | 'START_STAR'
  | 'STAR'
  | 'POWERUP_SLOT'
  | 'PROPERTY'
  | 'STATION'
  | 'PATH';

export interface PropertyDef {
  id: string;
  trackIndex: number;
  name: string;
  campusContext: string;
  setId: 'set1' | 'set2' | 'set3' | 'set4';
  setName: string;
  buyPrice: number;
  baseRent: number;
  hotelRent: number;
  hotelCost: number;
  dialogues: string[];
}

export interface StationDef {
  id: string;
  trackIndex: number;
  name: string;
  buyPrice: number;
  dialogues: string[];
}

export interface TileOwnership {
  ownerId?: number;
  hasHotel: boolean;
  isForeignBy?: number; // Asad 3x foreign price trap
  hasLeaderTaxBy?: number; // Sharif +20% tax
  tuitionTurnsLeft?: number; // Fahim pass-through toll
  tuitionOwnerId?: number;
  loveZoneTurnsLeft?: number; // Arnob +-1 tile zone
  loveZoneOwnerId?: number;
  neuroChamberTurnsLeft?: number; // Biplob 30% cut
  neuroChamberOwnerId?: number;
  bcsCenterTurnsLeft?: number; // Maruf BCS MCQ gate
  bcsCenterOwnerId?: number;
  medicalQuizTurnsLeft?: number; // Rupok Hard Medical Quiz
  medicalQuizOwnerId?: number;
}

export interface BoardPowerUpPickup {
  slotTrackIndex: number;
  powerUpId: FriendPowerUpId;
}

export interface ActiveAuraEffect {
  id: string;
  type: 'ROBIN_AURA';
  ownerId: number;
  tokenId: string;
  turnsLeft: number;
}

export interface BikeSpot {
  trackIndex: number;
  ownerId: number;
}

export interface QuizQuestion {
  id: string;
  category: 'MEDICINE' | 'SURGERY' | 'ENT' | 'BCS' | 'HARD_MEDICAL' | 'PAK_DRAMA' | 'BOLLYWOOD' | 'BD_DRAMA';
  doctorName?: string;
  prompt: string;
  options: string[];
  correctIndex: number;
}

export interface PlayerState {
  id: number;
  name: string;
  color: PlayerColor;
  isAI: boolean;
  cash: number;
  eliminated: boolean;
  usedDoctorsChance: boolean;
  noSixStreak: number;
  consecutiveSixes: number;
  storedPowerUps: FriendPowerUpId[];
  // Active player-wide buffs/debuffs
  friendshipShieldActive: boolean; // Shuvo
  socialImmunityTurnsLeft: number; // Sakib
  dictatedRollQueue: number[]; // Niloy: forced dice value on next turn
  forcedTokenPickByPlayerId: number | null; // Jihad: enemy decides token
  familyTurnStealsLeft: number; // Mushfiq: next 3 opponent rolls go to this player
  familyStealOwnerId: number | null; // If set, opponent rolls are gifted to this owner
  stats: {
    capturesMade: number;
    rentsCollected: number;
    rentsPaid: number;
    powerUpsUsed: number;
  };
}

export interface DialogueEntry {
  id: string;
  speaker: string;
  tone: 'roast' | 'powerup' | 'property' | 'capture' | 'system';
  text: string;
  color?: PlayerColor | 'cyan' | 'amber';
}

export interface AuctionState {
  tileTrackIndex: number;
  tileName: string;
  basePrice: number;
  currentBid: number;
  highestBidderId: number | null;
  activeBidderIndex: number;
  passedPlayerIds: number[];
}

export interface PendingQuizChallenge {
  kind: 'MARUF_BCS' | 'RUPOK_MED' | 'TASBIR_DRAMA';
  targetPlayerId: number;
  ownerPlayerId: number;
  questions: QuizQuestion[];
  currentIndex: number;
  correctCount: number;
  targetStationTrackIndex?: number;
  fineAmount?: number;
}

export interface PendingDoctorsState {
  playerId: number;
  debtAmount: number;
  questions: QuizQuestion[];
  currentIndex: number;
  correctCount: number;
  stage: 'PROMPT' | 'QUIZ' | 'RESULT';
  recoveryCash: number;
}

export interface PendingPowerUpAction {
  playerId: number;
  powerUpId: FriendPowerUpId;
  step:
    | 'PICK_TOKEN'
    | 'PICK_MULTI_TOKENS'
    | 'PICK_DICE'
    | 'PICK_MULTI_DICE'
    | 'PICK_PROPERTIES'
    | 'PICK_BIKE_SPOTS'
    | 'PICK_STATION';
  maxSelections: number;
  selectedIds: string[];
  selectedNumbers: number[];
}

export interface GameSettings {
  mode: GameMode;
  playerCount: 2 | 3 | 4;
  startingCash: number;
  tokensPerPlayer: 4 | 10;
  soundEnabled: boolean;
  campusTwistsEnabled: boolean;
}

export interface GameState {
  phase: GamePhase;
  turnStep: TurnStep;
  settings: GameSettings;
  players: PlayerState[];
  tokens: TokenState[];
  currentPlayerIndex: number;
  diceValue: number | null;
  totalDiceRolls: number;
  powerUpCooldownRolls: number;
  boardPickups: BoardPowerUpPickup[];
  tileOwnership: Record<number, TileOwnership>;
  auras: ActiveAuraEffect[];
  bikeSpots: BikeSpot[];
  pendingPropertyTrackIndex: number | null;
  auction: AuctionState | null;
  pendingPowerUp: PendingPowerUpAction | null;
  pendingQuiz: PendingQuizChallenge | null;
  pendingDoctors: PendingDoctorsState | null;
  winnerId: number | null;
  winReason: string | null;
  dialogues: DialogueEntry[];
}
