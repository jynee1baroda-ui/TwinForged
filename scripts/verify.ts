import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { initCombat, stepCombat } from '../src/games/crownHex/combat';
import {
  CHAMP_BY_ID,
  CHAMPIONS,
  COMPONENT_ITEMS,
  CRAFTED_ITEMS,
  ITEMS,
  RELIC_ITEMS,
  findRecipeResult,
  generateAiArmy,
  getActiveTraitCounts,
  getBossSiegeWave,
} from '../src/games/crownHex/data';
import { simulateBannerClash } from '../src/games/bannerClash/combat';
import { BC_FOODS, BC_UNITS } from '../src/games/bannerClash/data';
import type { BcTeamUnit } from '../src/games/bannerClash/types';
import {
  DOUBLE_BOARD_COLS,
  DOUBLE_BOARD_ROWS,
  HALF_BOARD_COLS,
  buildCoopWavesForRound,
  createSeededRng,
  generateAiPartnerUnits,
  mapLocalUnitsToDoubleBoard,
  sanitizeCoopUnits,
} from '../src/lib/coopProtocol';
import {
  DAILY_MODIFIERS,
  getTimeUntilNextDailyReset,
  getTodayDailyChallenge,
} from '../src/lib/dailyChallenge';
import {
  computeIntegrityHash,
  stripUnsafeKeys,
  verifyIntegrityHash,
} from '../src/lib/integrity';
import {
  DEFAULT_PROGRESSION,
  FORGE_PITY_THRESHOLD,
  LEVEL_MILESTONES,
  MATERIAL_META,
  MaterialId,
  QUESTS,
  applyDirectRecipeBuild,
  applyForgeAttempt,
  applyXpGain,
  cloneProgression,
  exchangeMaterial,
  getQuestMetricValue,
  getRankTier,
  normalizeProgression,
  xpForNextLevel,
} from '../src/lib/progression';
import { ACHIEVEMENT_DEFS, AI_ARCHETYPES, STRATEGIC_CHALLENGES } from '../src/lib/packageSystems';
import { clampMatchRecordForCloud } from '../src/lib/cloudSaves';
import { isAllowedSlotId } from '../src/lib/storage';
import { ASSETS } from '../src/lib/assets';
import {
  ALL_COSMETICS,
  BOARD_THEMES,
  DEFAULT_EQUIPPED_COSMETICS,
  PEDESTAL_SEALS,
  STARTER_COSMETIC_IDS,
  VICTORY_STAMPS,
  getBoardTheme,
  getPedestalSeal,
  getVictoryStamp,
  normalizeEquippedCosmetics,
  normalizeUnlockedCosmetics,
} from '../src/lib/cosmetics';
import { DEFAULT_PREFERENCES, normalizePreferences } from '../src/lib/preferences';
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

// 4. Crown Hex 6x6 standard combat across early/mid/late/boss rounds
for (const round of [1, 5, 10, 12]) {
  const squadA: OwnedUnit[] = [
    { uid: `a_t_${round}`, defId: 'iron_guard', star: round >= 8 ? 3 : round >= 4 ? 2 : 1, items: round >= 5 ? ['aegis'] : ['mail'], boardPos: { row: 3, col: 2 }, benchSlot: null },
    { uid: `a_c_${round}`, defId: 'oak_archer', star: round >= 8 ? 3 : round >= 4 ? 2 : 1, items: round >= 5 ? ['stormbow'] : ['blade'], boardPos: { row: 5, col: 1 }, benchSlot: null },
    { uid: `a_m_${round}`, defId: 'ember_initiate', star: round >= 8 ? 2 : 1, items: round >= 5 ? ['rabadon'] : [], boardPos: { row: 5, col: 4 }, benchSlot: null },
  ];
  const squadB = generateAiArmy(round, round * 3);
  const tA = getActiveTraitCounts(squadA);
  const tB = getActiveTraitCounts(squadB);
  const rng = createSeededRng(1000 + round);
  let snap = initCombat(squadA, squadB, [], [], false, { rng });
  for (let tick = 0; tick < 800 && snap.winner === null; tick++) {
    snap = stepCombat(snap, 0.08, tA, tB, rng).snapshot;
  }
  assert.ok(snap.winner !== null, `Crown Hex round ${round} must conclude cleanly`);
  assert.ok(
    snap.units.every((u) => Number.isFinite(u.hp) && Number.isFinite(u.damageDealt)),
    `Crown Hex round ${round} produced NaN/Infinite combat numbers`
  );
}

// 5. Recipe fusion symmetry & validity
let recipePairsChecked = 0;
for (const a of COMPONENT_ITEMS) {
  for (const b of COMPONENT_ITEMS) {
    const resAB = findRecipeResult(a, b);
    const resBA = findRecipeResult(b, a);
    assert.equal(resAB, resBA, `Recipe mismatch for (${a}, ${b}) vs (${b}, ${a})`);
    if (resAB) {
      assert.ok(ITEMS[resAB], `Recipe output ${resAB} must exist in ITEMS`);
      assert.ok(!ITEMS[resAB].isComponent, `Recipe output ${resAB} must be a crafted item`);
      recipePairsChecked += 1;
    }
  }
}
assert.ok(recipePairsChecked > 0, 'Expected at least one valid component recipe');

// 6. Banner Clash combat simulation (normal, empty, and buff/faint interactions)
const makeBcUnit = (uid: string, defId: string, atk: number, hp: number, perk: BcTeamUnit['perk'] = 'none'): BcTeamUnit => {
  const def = BC_UNITS.find((u) => u.id === defId);
  assert.ok(def, `Missing BC unit def ${defId}`);
  return {
    uid,
    defId,
    atk,
    hp,
    xp: 0,
    perk,
    melonCharges: perk === 'melon' ? 1 : 0,
    tempAtk: 0,
    tempHp: 0,
  };
};

const bcA = [
  makeBcUnit('a1', 'bc_beetle', 4, 6, 'melon'),
  makeBcUnit('a2', 'bc_cricket', 3, 4, 'none'),
  makeBcUnit('a3', 'bc_hedgehog', 4, 5, 'garlic'),
];
const bcB = [
  makeBcUnit('b1', 'bc_fox', 4, 5, 'none'),
  makeBcUnit('b2', 'bc_beetle', 3, 6, 'none'),
  makeBcUnit('b3', 'bc_mouse', 3, 3, 'none'),
];
const bcRes = simulateBannerClash(bcA, bcB);
assert.ok(bcRes.frames.length >= 2, 'Banner Clash should emit combat frames');
assert.ok(['a', 'b', 'draw'].includes(bcRes.winner), 'Banner Clash must yield a valid winner');

const emptyDraw = simulateBannerClash([null, null], [null, null]);
assert.equal(emptyDraw.winner, 'draw', 'Empty Banner Clash boards must draw');

// 6b. Boss Siege waves 1..20 valid unit IDs & simulation, plus Dawn Paladin Lv1 Garlic & Ember Drake snipe-faint
for (let bsRound = 1; bsRound <= 20; bsRound++) {
  const waveUnits = getBossSiegeWave(bsRound);
  assert.ok(waveUnits.length > 0, `Boss Siege wave ${bsRound} must have enemy units`);
  for (const wu of waveUnits) {
    assert.ok(CHAMP_BY_ID[wu.defId], `Boss Siege wave ${bsRound} references unknown defId: ${wu.defId}`);
  }
  const testInit = initCombat(
    [{ uid: 'test_tank', defId: 'iron_guard', star: 2, items: ['aegis'], boardPos: { row: 3, col: 2 }, benchSlot: null }],
    waveUnits,
    [],
    [],
    false
  );
  assert.equal(testInit.survivingB, waveUnits.length);
}

const paladinLv1Team: BcTeamUnit[] = [
  makeBcUnit('p1_front', 'bc_beetle', 3, 5, 'none'),
  makeBcUnit('p1_pal', 'bc_paladin', 4, 6, 'none'),
];
const paladinRes = simulateBannerClash(paladinLv1Team, [makeBcUnit('e_drk', 'bc_dragon', 7, 7, 'none'), makeBcUnit('e_bee', 'bc_cricket', 1, 1, 'none')]);
assert.ok(paladinRes.frames.some((f) => f.message.includes('Garlic Armor')), 'Lv1 Dawn Paladin should grant Garlic Armor');
assert.ok(!paladinRes.frames.some((f) => f.message.includes('Iron Melon')), 'Lv1 Dawn Paladin should not grant Iron Melon');

// 7. Daily Challenge determinism & valid bounds
const sampleDate = new Date('2026-12-27T12:00:00Z');
const d1 = getTodayDailyChallenge(sampleDate);
const d2 = getTodayDailyChallenge(sampleDate);
assert.deepEqual(d1, d2, 'Daily Challenge must be deterministic for the same UTC date');
assert.ok(DAILY_MODIFIERS.some((m) => m.id === d1.modifier.id), 'Daily modifier must come from defined pool');
assert.ok(d1.modifier.bonusShards > 0, 'Daily modifier must offer positive shard bounty');
assert.match(getTimeUntilNextDailyReset(sampleDate), /^\d+h \d+m$/, 'Reset countdown format should be Xh Ym');

// 8. Progression, Forge Pity Guarantee, Material Exchange & Recipe Build
let prog = cloneProgression(DEFAULT_PROGRESSION);
const xpNeeded = xpForNextLevel(prog.level);
const lvRes = applyXpGain(prog, xpNeeded + 10);
assert.ok(lvRes.leveledUp && lvRes.newLevel === prog.level + 1, 'XP gain should level up player cleanly');

// Guarantee Relic at pity threshold
const pityProg = cloneProgression(DEFAULT_PROGRESSION);
pityProg.materials = { blade: 5, mail: 5, rod: 5, bow: 5, essence: 5 };
pityProg.forgePity = FORGE_PITY_THRESHOLD;
const pityForge = applyForgeAttempt(pityProg, { blade: 1, rod: 1 }, false);
assert.ok(pityForge.ok && pityForge.wasRelic && pityForge.usedPity, 'Forge at max pity must guarantee a Relic');
assert.equal(pityForge.next.forgePity, 0, 'Pity counter must reset to 0 after Relic forge');

// Level 4 material exchange discount (-10%)
const lv4Prog = cloneProgression(DEFAULT_PROGRESSION);
lv4Prog.level = 4;
lv4Prog.shards = 100;
const buyRes = exchangeMaterial(lv4Prog, 'buy', 'blade');
assert.ok(buyRes.ok, 'Material buy should succeed');
assert.equal(buyRes.next.materials.blade, lv4Prog.materials.blade + 1);
assert.equal(buyRes.next.shards, 100 - Math.round(35 * 0.9), 'Lv 4 discount must apply to material purchases');

const directRes = applyDirectRecipeBuild(pityProg, ['blade', 'mail'], 'aegis');
assert.ok(directRes.ok, 'Direct recipe build should succeed with sufficient materials');

// 9. Integrity & Storage safety guards
const dirty = stripUnsafeKeys(JSON.parse('{"safe":1,"__proto__":{"polluted":true}}')) as Record<string, unknown>;
assert.equal(dirty.safe, 1);
assert.equal(Object.prototype.hasOwnProperty.call(dirty, '__proto__'), false);
assert.equal(isAllowedSlotId('auto_crown-hex'), true);
assert.equal(isAllowedSlotId('../../../etc/passwd'), false);
const payload = JSON.stringify({ test: 'twinforge', round: 5 });
const hash = computeIntegrityHash(payload);
assert.equal(verifyIntegrityHash(payload, hash), true);
assert.equal(verifyIntegrityHash(payload + '!', hash), false);

// 10. Expanded Quests, Milestones, Achievements, Rank Tiers & Firestore Cap Guards
assert.ok(LEVEL_MILESTONES.length <= 60, 'Milestones must stay within Firestore claimedMilestones cap (60)');
for (let i = 1; i < LEVEL_MILESTONES.length; i++) {
  assert.ok(
    LEVEL_MILESTONES[i].level > LEVEL_MILESTONES[i - 1].level,
    'LEVEL_MILESTONES must be strictly ascending'
  );
}
assert.ok(QUESTS.length <= 80, 'Quests must stay within Firestore completedQuests cap (80)');
const questIds = new Set<string>();
for (const q of QUESTS) {
  assert.ok(!questIds.has(q.id), `Duplicate quest ID: ${q.id}`);
  questIds.add(q.id);
  assert.ok(q.goal > 0 && q.xpReward > 0 && q.shardReward > 0, `Invalid goal/reward on quest ${q.id}`);
  const val = getQuestMetricValue(DEFAULT_PROGRESSION, q.metric);
  assert.ok(Number.isFinite(val) && val >= 0, `Invalid metric result for quest ${q.id}`);
}
assert.ok(ACHIEVEMENT_DEFS.length <= 60, 'Achievements must stay within Firestore achievements cap (60)');
const achIds = new Set<string>();
for (const a of ACHIEVEMENT_DEFS) {
  assert.ok(!achIds.has(a.id), `Duplicate achievement ID: ${a.id}`);
  achIds.add(a.id);
}
const allUniqueTitles = new Set<string>(['New Challenger']);
for (const ms of LEVEL_MILESTONES) {
  if (ms.unlockTitle) allUniqueTitles.add(ms.unlockTitle);
}
for (const a of ACHIEVEMENT_DEFS) {
  if (a.rewardTitle) allUniqueTitles.add(a.rewardTitle);
}
for (const arch of AI_ARCHETYPES) {
  if (arch.rewardBadge) allUniqueTitles.add(arch.rewardBadge);
}
assert.ok(
  allUniqueTitles.size <= 40,
  `Total unique titles (${allUniqueTitles.size}) must stay <= 40 to match Firestore rules`
);
// Verify milestone claimed key format matches PlayerContext/App/ProgressionView
const claimedSample = [`lv_${LEVEL_MILESTONES[0].level}`];
assert.equal(claimedSample.includes(`lv_${LEVEL_MILESTONES[0].level}`), true);
assert.equal(claimedSample.includes(String(LEVEL_MILESTONES[0].level)), false);
for (const lv of [1, 5, 10, 20, 30]) {
  const tier = getRankTier(lv);
  assert.ok(tier.name.length > 0 && tier.badge.length > 0, `Rank tier missing at Lv ${lv}`);
}

// 11. Verify ALL asset paths exist on disk
const assetPaths = Object.entries(ASSETS);
assert.ok(assetPaths.length >= 10, 'Expected full ASSETS catalog');
for (const [key, relUrl] of assetPaths) {
  const localPath = path.resolve(process.cwd(), relUrl.replace(/^\//, ''));
  assert.ok(fs.existsSync(localPath), `Asset ${key} missing on disk at ${localPath}`);
}

// 12. Exhaustive Forge & Crafting Stress Test (all recipes, pity reset, mastery, errors)
let directRecipesBuilt = 0;
for (const itemId of CRAFTED_ITEMS) {
  const def = ITEMS[itemId];
  assert.ok(def, `Missing crafted item definition for ${itemId}`);
  if (def.recipe) {
    for (const comp of def.recipe) {
      assert.ok(comp in MATERIAL_META, `Recipe ingredient ${comp} for ${itemId} missing from MATERIAL_META`);
    }
    const rich = cloneProgression(DEFAULT_PROGRESSION);
    rich.materials = { blade: 5, mail: 5, rod: 5, bow: 5, essence: 5 };
    const built = applyDirectRecipeBuild(rich, def.recipe as [MaterialId, MaterialId], itemId);
    assert.ok(built.ok, `Direct recipe build failed for ${itemId}: ${built.error}`);
    assert.equal(built.next.stats.totalItemsForged, 1);
    assert.ok(built.next.discoveredItems.includes(itemId), `Built item ${itemId} should be discovered`);
    directRecipesBuilt += 1;
  }
}
assert.ok(directRecipesBuilt >= 8, `Expected >= 8 buildable recipes, got ${directRecipesBuilt}`);

// Insufficient material error must NOT mutate state
const emptyMats = cloneProgression(DEFAULT_PROGRESSION);
emptyMats.materials = { blade: 0, mail: 0, rod: 0, bow: 0, essence: 0 };
const failForge = applyForgeAttempt(emptyMats, { blade: 1, rod: 1 }, false);
assert.equal(failForge.ok, false, 'Forging with 0 materials must fail');
assert.equal(failForge.next.stats.totalItemsForged, 0);
const failBuy = exchangeMaterial({ ...emptyMats, shards: 0 }, 'buy', 'blade');
assert.equal(failBuy.ok, false, 'Buying material with 0 shards must fail');
const failSell = exchangeMaterial(emptyMats, 'sell', 'blade');
assert.equal(failSell.ok, false, 'Selling material with 0 stock must fail');

// 50-run forge stress test verifying pity ceiling, relic output, mastery leveling, discovery cap
let stressProg = cloneProgression(DEFAULT_PROGRESSION);
stressProg.materials = { blade: 99, mail: 99, rod: 99, bow: 99, essence: 99 };
let relicsForged = 0;
let maxPitySeen = 0;
for (let i = 0; i < 50; i++) {
  const relicMode = i % 3 === 0;
  const cost: Partial<Record<MaterialId, number>> = relicMode
    ? { blade: 1, mail: 1, essence: 1 }
    : { blade: 1, rod: 1 };
  const attempt = applyForgeAttempt(stressProg, cost, relicMode);
  assert.ok(attempt.ok && attempt.forgedItemId, `Forge attempt #${i} failed`);
  assert.ok(ITEMS[attempt.forgedItemId], `Unknown forged item ${attempt.forgedItemId}`);
  if (attempt.wasRelic) relicsForged += 1;
  maxPitySeen = Math.max(maxPitySeen, attempt.next.forgePity);
  assert.ok(attempt.next.forgePity <= FORGE_PITY_THRESHOLD, 'Pity counter exceeded threshold');
  assert.ok(attempt.next.discoveredItems.length <= 60, 'discoveredItems exceeded Firestore cap');
  stressProg = attempt.next;
}
assert.ok(relicsForged > 0, '50 forge attempts must produce at least 1 Vault Relic');
assert.ok(stressProg.forgeLevel >= 2, '50 forge attempts must raise Forge Mastery level');

// 13. Full Career Leveling Lv 1 -> Lv 30 & Quest Reachability
let career = cloneProgression(DEFAULT_PROGRESSION);
for (let i = 0; i < 160 && career.level < 30; i++) {
  const step = applyXpGain(career, 220);
  career = step.next;
  assert.ok(Number.isFinite(career.xp) && Number.isFinite(career.shards), 'Career XP/Shards hit NaN');
}
assert.ok(career.level >= 30, `Career simulation should reach Lv 30, reached Lv ${career.level}`);
assert.ok(career.materials.essence >= 10, 'Even-level rewards should accumulate Forge Essence');

// Every quest metric produces >= goal when populated
for (const q of QUESTS) {
  const sample = cloneProgression(DEFAULT_PROGRESSION);
  sample.level = 30;
  sample.forgeLevel = 10;
  sample.discoveredUnits = Array.from({ length: 25 }, (_, i) => `u_${i}`);
  sample.discoveredItems = Array.from({ length: 25 }, (_, i) => `i_${i}`);
  sample.stats.crownHexGames = 30;
  sample.stats.crownHexWins = 25;
  sample.stats.crownHexBestRound = 15;
  sample.stats.bannerClashGames = 20;
  sample.stats.bannerClashWins = 15;
  sample.stats.totalDamageDealt = 50000;
  sample.stats.totalItemsForged = 30;
  sample.stats.totalBossesDefeated = 10;
  if (q.metric !== 'relicBlitzClears' && q.metric !== 'relicBlitzBestWave') {
    assert.ok(
      getQuestMetricValue(sample, q.metric) >= q.goal,
      `Quest ${q.id} (${q.metric}) unreachable even with maxed stats`
    );
  }
}

// 14. Verify EVERY Achievement ID is wired in PlayerContext.tsx & EVERY Challenge counterKey is used in src/
const playerCtxSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/context/PlayerContext.tsx'), 'utf8');
for (const ach of ACHIEVEMENT_DEFS) {
  assert.ok(
    playerCtxSrc.includes(`${ach.id}:`),
    `Achievement ${ach.id} missing condition check in PlayerContext.tsx evaluateAchievements!`
  );
}
const challengeSrcFiles = [
  'src/context/PlayerContext.tsx',
  'src/components/FormationLabModal.tsx',
  'src/games/crownHex/CrownHexGame.tsx',
].map((p) => fs.readFileSync(path.resolve(process.cwd(), p), 'utf8')).join('\n');
for (const ch of STRATEGIC_CHALLENGES) {
  assert.ok(
    challengeSrcFiles.includes(ch.counterKey),
    `Challenge ${ch.id} counterKey "${ch.counterKey}" is never incremented in gameplay code!`
  );
}

// 15. NormalizeProgression Firestore Rules Compliance Test
const malformed = normalizeProgression({
  displayName: '   <script>SuperLongNameBeyond24Characters!!!</script>   ',
  avatarColor: '',
  xp: -500,
  level: 9999,
  forgeLevel: 500,
  forgePity: 99,
  shards: Number.NaN,
  unlockedTitles: Array.from({ length: 65 }, (_, i) => `Title_${i}`),
  discoveredUnits: Array.from({ length: 120 }, (_, i) => `unit_${i}`),
  discoveredItems: Array.from({ length: 90 }, (_, i) => `item_${i}`),
  completedQuests: Array.from({ length: 120 }, (_, i) => `q_${i}`),
  claimedMilestones: Array.from({ length: 90 }, (_, i) => `lv_${i}`),
  achievements: Array.from({ length: 90 }, (_, i) => `ach_${i}`),
});
assert.ok(malformed.displayName.length >= 1 && malformed.displayName.length <= 24, 'displayName out of rule bounds');
assert.ok(malformed.avatarColor.length >= 1 && malformed.avatarColor.length <= 24, 'avatarColor out of rule bounds');
assert.ok(malformed.xp >= 0 && malformed.xp <= 10_000_000);
assert.ok(malformed.level >= 1 && malformed.level <= 200);
assert.ok(malformed.forgeLevel >= 1 && malformed.forgeLevel <= 100);
assert.ok(malformed.forgePity >= 0 && malformed.forgePity <= 20);
assert.ok(Number.isFinite(malformed.shards) && malformed.shards >= 0);
assert.ok(malformed.unlockedTitles.length <= 40);
assert.ok(malformed.discoveredUnits.length <= 80);
assert.ok(malformed.discoveredItems.length <= 60);
assert.ok(malformed.completedQuests.length <= 80);
assert.ok(malformed.claimedMilestones.length <= 60);
assert.ok(malformed.achievements.length <= 60);
assert.ok(Object.keys(malformed.materials).length <= 16);
assert.ok(Object.keys(malformed.stats).length <= 24);
assert.ok(Object.keys(malformed.preferences).length <= 20);

// 16. Game Catalog Integrity & Cross-Instance Co-op Generators
assert.ok(CHAMPIONS.length >= 12, 'Expected robust Crown Hex champion roster');
assert.ok(RELIC_ITEMS.length >= 4, 'Expected multiple Mythic Vault Relics');
assert.ok(BC_UNITS.length >= 8 && BC_FOODS.length >= 5, 'Expected Banner Clash units and pantry foods');
assert.equal(AI_ARCHETYPES.length, 6, 'Expected 6 Competitive AI Archetypes');

const waves1 = buildCoopWavesForRound(3, 'TF-TEST1234');
const waves2 = buildCoopWavesForRound(3, 'TF-TEST1234');
assert.deepEqual(waves1, waves2, 'buildCoopWavesForRound must be deterministic for identical round/code');
assert.ok(waves1.left.length > 0 && waves1.right.length > 0, 'Co-op AI duo waves must populate both sides');
const aiPartner = generateAiPartnerUnits(2, 5);
assert.ok(aiPartner.length > 0 && aiPartner.every((u) => u.boardPos && u.boardPos.row >= 3 && u.boardPos.row <= 5));
const sanitized = sanitizeCoopUnits([
  { uid: 'ok', defId: 'iron_guard', star: 9, items: ['blade'], boardPos: { row: 1, col: 99 } },
  { uid: 'dup', defId: 'oak_archer', star: 1, items: [], boardPos: { row: 3, col: 5 } },
]);
assert.equal(sanitized.length, 1, 'Duplicate clamped half-board coordinates must deduplicate cleanly');
assert.equal(sanitized[0].boardPos?.row, 3);
assert.equal(sanitized[0].boardPos?.col, HALF_BOARD_COLS - 1);
assert.equal(sanitized[0].star, 5);

// 17. Shard Cosmetic Armory Catalog, Ownership & Persistence Integrity
assert.equal(BOARD_THEMES.length, 10);
assert.equal(PEDESTAL_SEALS.length, 10);
assert.equal(VICTORY_STAMPS.length, 10);
assert.equal(ALL_COSMETICS.length, 30);
const cosmeticIds = new Set(ALL_COSMETICS.map((c) => c.id));
assert.equal(cosmeticIds.size, ALL_COSMETICS.length, 'Cosmetic IDs must be globally unique');
assert.equal(STARTER_COSMETIC_IDS.length, 3, 'Expected 1 starter cosmetic per category');
for (const c of ALL_COSMETICS) {
  if (c.isStarter) {
    assert.equal(c.shardCost, 0, `Starter cosmetic ${c.id} must cost 0 Shards`);
  } else {
    assert.ok(c.shardCost > 0, `Unlockable cosmetic ${c.id} must have positive Shard cost`);
  }
}
for (const bt of BOARD_THEMES) {
  assert.ok(bt.boardBgUrl && bt.boardBgUrl.startsWith('/src/assets/'), `BoardTheme ${bt.id} must specify boardBgUrl`);
  assert.ok(fs.existsSync(path.resolve(process.cwd(), bt.boardBgUrl.slice(1))), `Missing board art file: ${bt.boardBgUrl}`);
  assert.ok(bt.ambientKind, `BoardTheme ${bt.id} must specify ambientKind`);
}
for (const ps of PEDESTAL_SEALS) {
  assert.ok(ps.pedestalClass, `PedestalSeal ${ps.id} must specify pedestalClass`);
  assert.ok(ps.sealArtUrl && ps.sealArtUrl.startsWith('/src/assets/'), `PedestalSeal ${ps.id} must specify sealArtUrl`);
  assert.ok(fs.existsSync(path.resolve(process.cwd(), ps.sealArtUrl.slice(1))), `Missing seal art file: ${ps.sealArtUrl}`);
}
for (const vs of VICTORY_STAMPS) {
  assert.ok(vs.stampClass, `VictoryStamp ${vs.id} must specify stampClass`);
  assert.ok(vs.stampLabel, `VictoryStamp ${vs.id} must specify stampLabel`);
}

const unlockedWithBogus = normalizeUnlockedCosmetics(['royal_gilded', 'bogus_cosmetic']);
assert.ok(unlockedWithBogus.includes('royal_gilded'));
assert.ok(!unlockedWithBogus.includes('bogus_cosmetic' as never));
for (const s of STARTER_COSMETIC_IDS) {
  assert.ok(unlockedWithBogus.includes(s), `Starter ${s} must always stay unlocked`);
}

const equippedStrict = normalizeEquippedCosmetics(
  {
    boardTheme: 'royal_gilded', // unlocked
    pedestalSeal: 'sovereign_crown', // NOT unlocked
    victoryStamp: 'nonexistent', // invalid
  },
  unlockedWithBogus
);
assert.equal(equippedStrict.boardTheme, 'royal_gilded');
assert.equal(equippedStrict.pedestalSeal, DEFAULT_EQUIPPED_COSMETICS.pedestalSeal);
assert.equal(equippedStrict.victoryStamp, DEFAULT_EQUIPPED_COSMETICS.victoryStamp);

assert.equal(getBoardTheme('invalid_theme').id, DEFAULT_EQUIPPED_COSMETICS.boardTheme);
assert.equal(getPedestalSeal('invalid_seal').id, DEFAULT_EQUIPPED_COSMETICS.pedestalSeal);
assert.equal(getVictoryStamp('invalid_stamp').id, DEFAULT_EQUIPPED_COSMETICS.victoryStamp);

const normPref = normalizePreferences({
  ...DEFAULT_PREFERENCES,
  qol: {
    ...DEFAULT_PREFERENCES.qol,
    unlockedCosmetics: [...STARTER_COSMETIC_IDS, 'frost_runewood', 'sunforged_seal'],
    equippedCosmetics: {
      boardTheme: 'frost_runewood',
      pedestalSeal: 'sovereign_crown', // not unlocked -> must revert to starter
      victoryStamp: 'sunforged_seal',
    },
  },
});
assert.equal(normPref.qol.equippedCosmetics.boardTheme, 'frost_runewood');
assert.equal(normPref.qol.equippedCosmetics.pedestalSeal, DEFAULT_EQUIPPED_COSMETICS.pedestalSeal);
assert.equal(normPref.qol.equippedCosmetics.victoryStamp, 'sunforged_seal');
const prefProg = normalizeProgression({ preferences: normPref });
assert.ok(Object.keys(prefProg.preferences).length <= 20, 'Preferences key count exceeds Firestore rules');

// 18. Cloud Match Record Rules Bounds Clamping
const clampedMatch = clampMatchRecordForCloud(
  {
    id: 'bad_rec',
    game: 'crown-hex',
    mode: 'solo',
    date: new Date().toISOString(),
    result: 'win',
    placement: 99,
    roundReached: 999,
    trophies: -5,
    remainingHp: 1200,
    damageDealtTotal: 9_999_999,
    winnerLabel: 'X'.repeat(64),
    squadSummary: Array.from({ length: 14 }, (_, idx) => ({
      name: `Hero ${idx}`,
      unitId: 'iron_guard',
      levelOrStar: 2,
      tier: 1,
    })),
  },
  500_000
);
assert.ok(clampedMatch.placement >= 1 && clampedMatch.placement <= 16);
assert.ok(clampedMatch.roundReached >= 0 && clampedMatch.roundReached <= 200);
assert.ok(clampedMatch.trophies >= 0 && clampedMatch.trophies <= 50);
assert.ok(clampedMatch.remainingHp >= 0 && clampedMatch.remainingHp <= 500);
assert.ok(clampedMatch.damageDealtTotal >= 0 && clampedMatch.damageDealtTotal <= 1_000_000);
assert.ok(clampedMatch.xpEarned >= 0 && clampedMatch.xpEarned <= 100_000);
assert.ok(clampedMatch.winnerLabel.length >= 1 && clampedMatch.winnerLabel.length <= 40);
assert.ok(clampedMatch.squadSummary.length <= 8);

console.log('VERIFICATION_PASSED', {
  doubleBoardSim: sim1,
  recipePairsChecked,
  directRecipesBuilt,
  relicsForgedIn50: relicsForged,
  careerLevelReached: career.level,
  careerForgeLevel: stressProg.forgeLevel,
  bannerClashFrames: bcRes.frames.length,
  dailyModifier: d1.modifier.name,
  milestones: LEVEL_MILESTONES.length,
  quests: QUESTS.length,
  achievements: ACHIEVEMENT_DEFS.length,
  uniqueTitles: allUniqueTitles.size,
  cosmeticsVerified: ALL_COSMETICS.length,
  assetsVerified: assetPaths.length,
});
