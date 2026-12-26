import assert from 'node:assert/strict';
import { initCombat, stepCombat } from '../src/games/crownHex/combat';
import { generateAiArmy, getActiveTraitCounts } from '../src/games/crownHex/data';
import {
  DOUBLE_BOARD_COLS,
  DOUBLE_BOARD_ROWS,
  HALF_BOARD_COLS,
  createSeededRng,
  mapLocalUnitsToDoubleBoard,
} from '../src/lib/coopProtocol';
import type { OwnedUnit } from '../src/games/crownHex/types';

// 1. Seeded PRNG determinism
const rngA = createSeededRng(424242);
const rngB = createSeededRng(424242);
for (let i = 0; i < 20; i++) {
  assert.equal(rngA(), rngB(), `PRNG diverged at index ${i}`);
}

// 2. Local-to-double-board coordinate mapping
const sampleUnits: OwnedUnit[] = [
  { uid: 'u1', defId: 'iron_guard', star: 2, items: [], boardPos: { row: 3, col: 2 }, benchSlot: null },
];
const hostMapped = mapLocalUnitsToDoubleBoard(sampleUnits, 'host');
const guestMapped = mapLocalUnitsToDoubleBoard(sampleUnits, 'guest');
assert.equal(hostMapped[0].boardPos?.col, 2, 'Host col should stay on left half (0..5)');
assert.equal(guestMapped[0].boardPos?.col, 2 + HALF_BOARD_COLS, 'Guest col should shift to right half (6..11)');
assert.ok(hostMapped[0].uid.startsWith('h_'));
assert.ok(guestMapped[0].uid.startsWith('g_'));

// 3. Deterministic 12x6 double-board combat simulation
const runSim = (seed: number) => {
  const allies = [...hostMapped, ...guestMapped];
  const leftAi = generateAiArmy(2, 3).map((u) => ({ ...u, uid: `ail_${u.uid}` }));
  const rightAi = generateAiArmy(2, 7).map((u) => ({
    ...u,
    uid: `air_${u.uid}`,
    boardPos: u.boardPos ? { row: u.boardPos.row, col: u.boardPos.col + HALF_BOARD_COLS } : { row: 1, col: 8 },
  }));
  const enemies = [...leftAi, ...rightAi];
  const traitsA = getActiveTraitCounts(allies);
  const traitsB = getActiveTraitCounts(enemies);
  const rng = createSeededRng(seed);
  let snap = initCombat(allies, enemies, [], [], false, {
    boardCols: DOUBLE_BOARD_COLS,
    boardRows: DOUBLE_BOARD_ROWS,
    rng,
  });
  for (let i = 0; i < 600 && !snap.winner; i++) {
    snap = stepCombat(snap, 0.08, traitsA, traitsB, rng).snapshot;
  }
  return {
    winner: snap.winner,
    survivingA: snap.survivingA,
    survivingB: snap.survivingB,
    totalDmg: Math.round(snap.units.reduce((s, u) => s + u.damageDealt, 0)),
  };
};

const sim1 = runSim(999111);
const sim2 = runSim(999111);
assert.deepEqual(sim1, sim2, '12x6 double-board combat must be deterministic for identical seeds');
assert.ok(sim1.winner !== null, 'Combat simulation should finish with a winner');

console.log('VERIFICATION_PASSED', sim1);
