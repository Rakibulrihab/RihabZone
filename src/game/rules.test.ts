import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDoctorsRecovery,
  calculateRent,
  checkWinCondition,
  createInitialGameState,
  getValidTokenMoves,
  rollUnbiasedDice,
  spawnPowerUpIfReady,
} from './rules';
import { POWER_UPS, POWER_UP_LIST } from './data';
import { FINISHED_STEPS } from './boardGeometry';

test('Anindam and Tasbir Bangla spellings are corrected everywhere', () => {
  assert.equal(POWER_UPS.anindam.friend, 'অনিন্দম');
  assert.equal(POWER_UPS.tasbir.friend, 'তাসবির');
  assert.equal(POWER_UP_LIST.length, 19);
  for (const p of POWER_UP_LIST) {
    assert.ok(!p.friend.includes('অরিন্দম'), 'Old misspelling অরিন্দম must not exist');
    assert.ok(!p.friend.includes('তাসবীর'), 'Old misspelling তাসবীর must not exist');
    assert.ok(p.dialogues.length >= 2 && p.extraTaunts.length >= 2);
  }
});

test('rollUnbiasedDice only returns integers 1..6', () => {
  for (let i = 0; i < 200; i++) {
    const d = rollUnbiasedDice();
    assert.ok(Number.isInteger(d) && d >= 1 && d <= 6);
  }
});

test('getValidTokenMoves enforces base spawn on 6, paralysis lock, and exact finish', () => {
  const state = createInitialGameState({
    mode: 'SOLO_AI',
    playerCount: 2,
    startingCash: 10000,
    tokensPerPlayer: 10,
    soundEnabled: false,
    campusTwistsEnabled: true,
  });

  // Base tokens cannot move on 4
  assert.equal(getValidTokenMoves(state.tokens, 0, 4).length, 0);
  // Base tokens can spawn on 6
  assert.equal(getValidTokenMoves(state.tokens, 0, 6).length, 10);

  // Move one token near finish and lock another
  state.tokens[0].positionType = 'HOME_COL';
  state.tokens[0].stepsMoved = FINISHED_STEPS - 2;
  state.tokens[1].positionType = 'TRACK';
  state.tokens[1].stepsMoved = 10;
  state.tokens[1].paralysisTurnsLeft = 2;

  const validOn3 = getValidTokenMoves(state.tokens, 0, 3);
  assert.equal(validOn3.length, 0); // token 0 needs 2, token 1 is paralyzed, rest in base need 6

  const validOn2 = getValidTokenMoves(state.tokens, 0, 2);
  assert.equal(validOn2.length, 1);
  assert.equal(validOn2[0].id, state.tokens[0].id);
});

test('calculateRent handles hotel, Sharif +20% leader tax, Biplob 30% cut, and Station scaling', () => {
  const state = createInitialGameState({
    mode: 'PASS_AND_PLAY',
    playerCount: 4,
    startingCash: 10000,
    tokensPerPlayer: 4,
    soundEnabled: false,
    campusTwistsEnabled: false,
  });

  // Property track 1 (Tinshed: base 60, hotel 250)
  state.tileOwnership[1] = {
    ownerId: 0,
    hasHotel: true,
    hasLeaderTaxBy: 0,
    neuroChamberTurnsLeft: 5,
    neuroChamberOwnerId: 2,
  };
  const propRent = calculateRent(1, state);
  assert.equal(propRent.leaderTaxAdded, 50); // 20% of 250
  assert.equal(propRent.totalRent, 300);
  assert.equal(propRent.neuroCut, 90); // 30% of 300
  assert.equal(propRent.neuroOwnerId, 2);

  // Stations: 11 and 24 owned by player 1 -> 2 stations = 1000 TK
  state.tileOwnership[11] = { ownerId: 1, hasHotel: false };
  state.tileOwnership[24] = { ownerId: 1, hasHotel: false };
  const stRent = calculateRent(11, state);
  assert.equal(stRent.totalRent, 1000);
});

test('spawnPowerUpIfReady respects max 3 pickups and 10-roll cooldown', () => {
  const pickups = [{ slotTrackIndex: 3, powerUpId: 'rihab' as const }];
  const r1 = spawnPowerUpIfReady(pickups, 2);
  assert.equal(r1.boardPickups.length, 1);
  assert.equal(r1.cooldownRolls, 1);

  const r2 = spawnPowerUpIfReady(pickups, 1);
  assert.equal(r2.boardPickups.length, 2);
  assert.equal(r2.cooldownRolls, 10);
});

test('calculateDoctorsRecovery and checkWinCondition behave as specified', () => {
  assert.equal(calculateDoctorsRecovery(0).survived, false);
  assert.equal(calculateDoctorsRecovery(1).recoveryCash, 1500);
  assert.equal(calculateDoctorsRecovery(2).recoveryCash, 3000);
  assert.equal(calculateDoctorsRecovery(3).recoveryCash, 5000);

  const state = createInitialGameState({
    mode: 'SOLO_AI',
    playerCount: 2,
    startingCash: 10000,
    tokensPerPlayer: 4,
    soundEnabled: false,
    campusTwistsEnabled: true,
  });
  state.players[1].eliminated = true;
  const win = checkWinCondition(state.players, state.tokens, 4);
  assert.equal(win.winnerId, 0);
});
