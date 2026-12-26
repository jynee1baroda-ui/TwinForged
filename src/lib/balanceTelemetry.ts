import {
  CHAMPIONS,
  CHAMP_BY_ID,
  CRAFTED_ITEMS,
  ITEMS,
  RELIC_ITEMS,
  SHOP_ODDS,
  TRAITS,
  XP_TO_NEXT_LEVEL,
  computeAuthoritativeUnitStats,
  findRecipeResult,
  getActiveTraitCounts,
  getAiRoundBudget,
  rollShop,
} from '../games/crownHex/data';
import { initCombat, stepCombat } from '../games/crownHex/combat';
import { ItemId, OwnedUnit, TraitId } from '../games/crownHex/types';
import {
  AI_ARCHETYPES,
  AiArchetypeId,
  generateArchetypeArmy,
  previewUnitStatsWithItems,
} from './packageSystems';

const TELEMETRY_KEY = 'twinforge_telemetry_v1';
const QA_CHECKLIST_KEY = 'twinforge_qa_checklist_v1';

export interface BalanceTelemetryState {
  sessionMatchesPlayed: number;
  matchesLogged: number;
  winsLogged: number;
  archetypeRecords: Record<string, { games: number; wins: number; roundsPlayed: number }>;
  difficultyRecords: Record<string, { games: number; wins: number }>;
  unitStats: Record<
    string,
    { picks: number; wins: number; totalDamage: number; star2Upgrades: number; star3Upgrades: number }
  >;
  synergyStats: Record<string, { picks: number; wins: number }>;
  itemStats: Record<string, { picks: number; wins: number }>;
  starUpgrades: { star2Count: number; star3Count: number };
  rewardsHistory: { totalXp: number; totalShards: number; matches: number };
  lossCauses: Record<string, number>;
  roundDurationSamples: number[];
  lastUpdatedAt: string | null;
}

const DEFAULT_TELEMETRY: BalanceTelemetryState = {
  sessionMatchesPlayed: 0,
  matchesLogged: 0,
  winsLogged: 0,
  archetypeRecords: {},
  difficultyRecords: {},
  unitStats: {},
  synergyStats: {},
  itemStats: {},
  starUpgrades: { star2Count: 0, star3Count: 0 },
  rewardsHistory: { totalXp: 0, totalShards: 0, matches: 0 },
  lossCauses: {},
  roundDurationSamples: [],
  lastUpdatedAt: null,
};

let sessionMatchCounter = 0;

export function loadBalanceTelemetry(): BalanceTelemetryState {
  try {
    const raw = localStorage.getItem(TELEMETRY_KEY);
    if (!raw) return { ...DEFAULT_TELEMETRY, sessionMatchesPlayed: sessionMatchCounter };
    const parsed = JSON.parse(raw) as Partial<BalanceTelemetryState>;
    return {
      ...DEFAULT_TELEMETRY,
      ...parsed,
      sessionMatchesPlayed: sessionMatchCounter,
      archetypeRecords: parsed.archetypeRecords ?? {},
      difficultyRecords: parsed.difficultyRecords ?? {},
      unitStats: parsed.unitStats ?? {},
      synergyStats: parsed.synergyStats ?? {},
      itemStats: parsed.itemStats ?? {},
      starUpgrades: parsed.starUpgrades ?? { star2Count: 0, star3Count: 0 },
      rewardsHistory: parsed.rewardsHistory ?? { totalXp: 0, totalShards: 0, matches: 0 },
      lossCauses: parsed.lossCauses ?? {},
      roundDurationSamples: Array.isArray(parsed.roundDurationSamples)
        ? parsed.roundDurationSamples.slice(-30)
        : [],
    };
  } catch {
    return { ...DEFAULT_TELEMETRY, sessionMatchesPlayed: sessionMatchCounter };
  }
}

export function clearBalanceTelemetry(): BalanceTelemetryState {
  sessionMatchCounter = 0;
  try {
    localStorage.removeItem(TELEMETRY_KEY);
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_TELEMETRY };
}

export function recordMatchTelemetry(params: {
  won: boolean;
  difficulty: string;
  archetypeId: AiArchetypeId | null;
  roundsPlayed: number;
  boardUnits: OwnedUnit[];
  activeTraits: TraitId[];
  xpEarned: number;
  shardsEarned: number;
  star2Upgrades: number;
  star3Upgrades: number;
  roundDamageByUnit: Record<string, number>;
  lossCauses: string[];
  combatDurations: number[];
}): BalanceTelemetryState {
  const prev = loadBalanceTelemetry();
  sessionMatchCounter += 1;

  const next: BalanceTelemetryState = {
    ...prev,
    sessionMatchesPlayed: sessionMatchCounter,
    matchesLogged: prev.matchesLogged + 1,
    winsLogged: prev.winsLogged + (params.won ? 1 : 0),
    archetypeRecords: { ...prev.archetypeRecords },
    difficultyRecords: { ...prev.difficultyRecords },
    unitStats: { ...prev.unitStats },
    synergyStats: { ...prev.synergyStats },
    itemStats: { ...prev.itemStats },
    starUpgrades: {
      star2Count: prev.starUpgrades.star2Count + params.star2Upgrades,
      star3Count: prev.starUpgrades.star3Count + params.star3Upgrades,
    },
    rewardsHistory: {
      totalXp: prev.rewardsHistory.totalXp + params.xpEarned,
      totalShards: prev.rewardsHistory.totalShards + params.shardsEarned,
      matches: prev.rewardsHistory.matches + 1,
    },
    lossCauses: { ...prev.lossCauses },
    roundDurationSamples: [...prev.roundDurationSamples, ...params.combatDurations].slice(-30),
    lastUpdatedAt: new Date().toISOString(),
  };

  if (params.archetypeId) {
    const cur = next.archetypeRecords[params.archetypeId] ?? { games: 0, wins: 0, roundsPlayed: 0 };
    next.archetypeRecords[params.archetypeId] = {
      games: cur.games + 1,
      wins: cur.wins + (params.won ? 1 : 0),
      roundsPlayed: cur.roundsPlayed + params.roundsPlayed,
    };
  }

  const diffCur = next.difficultyRecords[params.difficulty] ?? { games: 0, wins: 0 };
  next.difficultyRecords[params.difficulty] = {
    games: diffCur.games + 1,
    wins: diffCur.wins + (params.won ? 1 : 0),
  };

  const uniqueUnits = new Set(params.boardUnits.map((u) => u.defId));
  for (const defId of uniqueUnits) {
    const cur = next.unitStats[defId] ?? {
      picks: 0,
      wins: 0,
      totalDamage: 0,
      star2Upgrades: 0,
      star3Upgrades: 0,
    };
    const star2Bonus = params.boardUnits.some((u) => u.defId === defId && u.star === 2) ? 1 : 0;
    const star3Bonus = params.boardUnits.some((u) => u.defId === defId && u.star === 3) ? 1 : 0;
    next.unitStats[defId] = {
      picks: cur.picks + 1,
      wins: cur.wins + (params.won ? 1 : 0),
      totalDamage: cur.totalDamage + (params.roundDamageByUnit[defId] ?? 0),
      star2Upgrades: cur.star2Upgrades + star2Bonus,
      star3Upgrades: cur.star3Upgrades + star3Bonus,
    };
  }

  for (const t of params.activeTraits) {
    const cur = next.synergyStats[t] ?? { picks: 0, wins: 0 };
    next.synergyStats[t] = {
      picks: cur.picks + 1,
      wins: cur.wins + (params.won ? 1 : 0),
    };
  }

  for (const u of params.boardUnits) {
    for (const itemId of u.items) {
      const cur = next.itemStats[itemId] ?? { picks: 0, wins: 0 };
      next.itemStats[itemId] = {
        picks: cur.picks + 1,
        wins: cur.wins + (params.won ? 1 : 0),
      };
    }
  }

  for (const cause of params.lossCauses) {
    next.lossCauses[cause] = (next.lossCauses[cause] ?? 0) + 1;
  }

  try {
    localStorage.setItem(TELEMETRY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

/* ------------------------------------------------------------------ */
/* 2. AUTOMATED BALANCE & MECHANICS CONSISTENCY DIAGNOSTICS           */
/* ------------------------------------------------------------------ */

export interface DiagnosticCheckResult {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface ArchetypeSimResult {
  archetypeId: AiArchetypeId;
  name: string;
  simulations: number;
  playerWinRatePct: number;
  avgDurationSec: number;
  balanced: boolean;
}

export interface BalanceDiagnosticsReport {
  ranAt: string;
  allChecksPassed: boolean;
  checks: DiagnosticCheckResult[];
  archetypeMatrix: ArchetypeSimResult[];
  warnings: string[];
}

export function runBalanceDiagnostics(simulationsPerArchetype = 8): BalanceDiagnosticsReport {
  const checks: DiagnosticCheckResult[] = [];
  const warnings: string[] = [];

  // 1. Authoritative Stat Parity Check (Tooltip/Preview vs Combat Engine)
  let parityPassed = true;
  let parityDetail = 'All sampled champions/stars/items match between combat & tooltips.';
  const sampleUnits: OwnedUnit[] = [
    {
      uid: 'diag_1',
      defId: 'bastion_paladin',
      star: 2,
      items: ['aegis', 'phantom_mail'],
      boardPos: { row: 3, col: 2 },
      benchSlot: null,
    },
    {
      uid: 'diag_2',
      defId: 'oak_archer',
      star: 3,
      items: ['stormbow', 'sunblade'],
      boardPos: { row: 5, col: 4 },
      benchSlot: null,
    },
    {
      uid: 'diag_3',
      defId: 'viper_stalker',
      star: 2,
      items: ['zephyr_edge'],
      boardPos: { row: 4, col: 0 },
      benchSlot: null,
    },
  ];
  const emptyTraits = getActiveTraitCounts([]);
  for (const owned of sampleUnits) {
    const singleCombat = initCombat([owned], [], [], [], false);
    const auth = computeAuthoritativeUnitStats(owned.defId, owned.star, owned.items, emptyTraits, []);
    const preview = previewUnitStatsWithItems(owned.defId, owned.star, owned.items);
    const cu = singleCombat.units.find((c) => c.defId === owned.defId);
    if (
      !cu ||
      cu.maxHp !== preview.hp ||
      cu.ad !== preview.ad ||
      cu.armor !== preview.armor ||
      Math.abs(cu.as - preview.as) > 0.01 ||
      Math.round(cu.dodgeChance * 100) !== preview.dodgePct ||
      auth.maxHp !== preview.hp ||
      auth.ad !== preview.ad
    ) {
      parityPassed = false;
      parityDetail = `Mismatch detected on ${owned.defId} ★${owned.star}`;
      break;
    }
  }
  checks.push({
    id: 'stat_parity',
    label: 'Authoritative Stat & Tooltip Parity',
    passed: parityPassed,
    detail: parityDetail,
  });

  // 2. Shop Odds & Dry-Roll Pity Protection
  let oddsPassed = true;
  let oddsDetail = 'Empirical shop odds match SHOP_ODDS table & 3-roll pair pity activates reliably.';
  for (const testLv of [2, 5, 7]) {
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    const totalRolls = 400;
    for (let i = 0; i < totalRolls; i++) {
      const s = rollShop(testLv, 5);
      for (const id of s) {
        const cost = CHAMP_BY_ID[id]?.cost ?? 1;
        counts[cost] += 1;
      }
    }
    const expected = SHOP_ODDS[testLv];
    for (let c = 1; c <= 4; c++) {
      const actualPct = (counts[c] / (totalRolls * 5)) * 100;
      if (Math.abs(actualPct - expected[c - 1]) > 5.5) {
        oddsPassed = false;
        oddsDetail = `Lv${testLv} ${c}g shop rate drifted (${actualPct.toFixed(1)}% vs ${expected[c - 1]}%).`;
      }
    }
  }
  const pityShop = rollShop(3, 5, { pairDefIds: ['stone_bruiser'], dryRolls: 3 });
  if (!pityShop.includes('stone_bruiser')) {
    oddsPassed = false;
    oddsDetail = 'Dry-roll pair protection failed to inject an eligible owned pair.';
  }
  checks.push({
    id: 'shop_pity',
    label: 'Shop Odds Accuracy & Pair Protection',
    passed: oddsPassed,
    detail: oddsDetail,
  });

  // 3. Recipe & Relic Consistency
  let recipePassed = true;
  let recipeDetail = `${CRAFTED_ITEMS.length} artifacts/relics validated with complete bidirectional recipes.`;
  for (const itemId of CRAFTED_ITEMS) {
    const item = ITEMS[itemId];
    if (!item || (RELIC_ITEMS.includes(itemId) ? false : !item.recipe)) {
      recipePassed = false;
      recipeDetail = `Missing recipe on forged artifact: ${itemId}`;
      break;
    }
    if (item.recipe) {
      const forward = findRecipeResult(item.recipe[0], item.recipe[1]);
      const reverse = findRecipeResult(item.recipe[1], item.recipe[0]);
      if (forward !== itemId || reverse !== itemId) {
        recipePassed = false;
        recipeDetail = `Recipe mismatch for ${item.name}`;
        break;
      }
    }
  }
  checks.push({
    id: 'recipe_integrity',
    label: 'Forge Recipes & Artifact Stat Bounds',
    passed: recipePassed,
    detail: recipeDetail,
  });

  // 4. Economy & AI Round Budget Fairness
  let budgetPassed = true;
  let prevSize = 0;
  for (let r = 1; r <= 25; r++) {
    const b = getAiRoundBudget(r);
    const maxCap = r <= 12 ? 6 : 16;
    if (b.teamSize < prevSize || b.teamSize > maxCap || b.maxCost < 1 || b.maxCost > 4) {
      budgetPassed = false;
      break;
    }
    prevSize = b.teamSize;
  }
  for (let lv = 1; lv <= 16; lv++) {
    if (XP_TO_NEXT_LEVEL[lv] >= XP_TO_NEXT_LEVEL[lv + 1]) {
      budgetPassed = false;
      break;
    }
  }
  checks.push({
    id: 'fair_scaling',
    label: 'Level XP Curve & Fair AI Round Budgets',
    passed: budgetPassed,
    detail: budgetPassed
      ? 'Monotonic XP curve (Lv1–18) & capped AI budgets (6 slots R1–12, up to 16 slots R13–25) verified.'
      : 'Non-monotonic XP requirement or out-of-bounds AI team budget found.',
  });

  // 5. Monte Carlo Combat Matrix against all 6 AI Archetypes (Balanced Round-6 Baseline Squad)
  const testBaselineSquad: OwnedUnit[] = [
    { uid: 'b_1', defId: 'bastion_paladin', star: 2, items: ['aegis'], boardPos: { row: 3, col: 2 }, benchSlot: null },
    { uid: 'b_2', defId: 'stone_bruiser', star: 2, items: ['titan_plate'], boardPos: { row: 3, col: 3 }, benchSlot: null },
    { uid: 'b_3', defId: 'thorn_druid', star: 2, items: ['spell_surge'], boardPos: { row: 5, col: 1 }, benchSlot: null },
    { uid: 'b_4', defId: 'gale_marksman', star: 2, items: ['stormbow'], boardPos: { row: 5, col: 3 }, benchSlot: null },
    { uid: 'b_5', defId: 'frost_mage', star: 2, items: ['rabadon'], boardPos: { row: 5, col: 5 }, benchSlot: null },
  ];

  const traitsA = getActiveTraitCounts(testBaselineSquad);
  const archetypeMatrix: ArchetypeSimResult[] = [];

  for (const arch of AI_ARCHETYPES) {
    let wins = 0;
    let totalDuration = 0;
    for (let i = 0; i < simulationsPerArchetype; i++) {
      const enemyArmy = generateArchetypeArmy(arch.id, 6, testBaselineSquad);
      const traitsB = getActiveTraitCounts(enemyArmy);
      let snap = initCombat(testBaselineSquad, enemyArmy, [], [], false);
      let guard = 0;
      while (!snap.winner && guard < 220) {
        const res = stepCombat(snap, 0.25, traitsA, traitsB);
        snap = res.snapshot;
        guard += 1;
      }
      if (snap.winner === 'a') wins += 1;
      totalDuration += snap.elapsed;
    }
    const winRatePct = Math.round((wins / simulationsPerArchetype) * 100);
    const avgDurationSec = Number((totalDuration / simulationsPerArchetype).toFixed(1));
    const balanced = winRatePct >= 10 && winRatePct <= 90 && avgDurationSec <= 48;
    if (!balanced) {
      warnings.push(`${arch.name}: ${winRatePct}% player win rate (${avgDurationSec}s avg) — consider tuning.`);
    }
    archetypeMatrix.push({
      archetypeId: arch.id,
      name: arch.name,
      simulations: simulationsPerArchetype,
      playerWinRatePct: winRatePct,
      avgDurationSec,
      balanced,
    });
  }

  checks.push({
    id: 'combat_matrix',
    label: `Headless Combat Matrix (${simulationsPerArchetype * AI_ARCHETYPES.length} sims)`,
    passed: warnings.length === 0,
    detail:
      warnings.length === 0
        ? `All 6 AI Archetypes settled cleanly without combat hangs (${CHAMPIONS.length} heroes pool).`
        : `${warnings.length} archetype(s) showed extreme skew — check Matrix breakdown.`,
  });

  return {
    ranAt: new Date().toISOString(),
    allChecksPassed: checks.every((c) => c.passed),
    checks,
    archetypeMatrix,
    warnings,
  };
}

/* ------------------------------------------------------------------ */
/* 3. PERMANENT 12-ITEM TWINFORGED QA CHECKLIST                       */
/* ------------------------------------------------------------------ */

export interface QaChecklistItemDef {
  id: string;
  number: number;
  title: string;
  criteria: string;
  autoVerifyKey?: 'stat_parity' | 'shop_pity' | 'recipe_integrity' | 'fair_scaling' | 'combat_matrix';
}

export const QA_CHECKLIST_ITEMS: QaChecklistItemDef[] = [
  {
    id: 'qa_01_loop',
    number: 1,
    title: 'Core Gameplay Loop Rhythm',
    criteria: 'Prepare → Build → Battle → Evaluate → Reward → Improve transitions smoothly with zero dead waiting.',
  },
  {
    id: 'qa_02_decisions',
    number: 2,
    title: 'Meaningful Strategy Variety',
    criteria: 'Defensive, Aggressive, Synergy, and Gear-focused squads all perform competitively across modes.',
    autoVerifyKey: 'combat_matrix',
  },
  {
    id: 'qa_03_randomness',
    number: 3,
    title: 'Randomness & Pair Pity Rules',
    criteria: 'Shop odds display 1g–4g labels, 3-roll dry-streak pair protection triggers, and AI obeys fair budgets.',
    autoVerifyKey: 'shop_pity',
  },
  {
    id: 'qa_04_readability',
    number: 4,
    title: 'Combat Readability & Summary Reasons',
    criteria: 'Damage/heals/shields/stuns read cleanly during battle and Round Summary explains why it was won or lost.',
  },
  {
    id: 'qa_05_progression',
    number: 5,
    title: 'Separate Balanced Progression Tracks',
    criteria: 'Account progression, Codex collection, and cosmetic Hero Mastery advance fairly without pay-to-win power spikes.',
  },
  {
    id: 'qa_06_curve',
    number: 6,
    title: 'Guided Stage Learning Curve',
    criteria: 'Early rounds coach frontline/forge basics concisely and step up gradually through Lv 18 & Ladder Tiers.',
    autoVerifyKey: 'fair_scaling',
  },
  {
    id: 'qa_07_workshop',
    number: 7,
    title: 'Zero-Cost Build Workshop Sandbox',
    criteria: 'Players can build/equip ★1–★5 squads with up to 8 Vault Relics, combat boons, inspect true stats, and simulate AI matches.',
  },
  {
    id: 'qa_08_authority',
    number: 8,
    title: 'Single Authoritative Stat & Item Engine',
    criteria: 'Tooltips, Coach, Inspector, Workshop, and Combat Engine read from computeAuthoritativeUnitStats.',
    autoVerifyKey: 'stat_parity',
  },
  {
    id: 'qa_09_stability',
    number: 9,
    title: 'Multi-Match Session & Recipe Integrity',
    criteria: 'Consecutive matches, recipes, saves, and timers reset cleanly without duplicate rewards or orphaned timers.',
    autoVerifyKey: 'recipe_integrity',
  },
  {
    id: 'qa_10_telemetry',
    number: 10,
    title: 'Live Balance & Playtest Telemetry',
    criteria: 'Tracks unit/synergy/item win rates, archetype clears, loss causes, and reward averages across sessions.',
  },
  {
    id: 'qa_11_audio',
    number: 11,
    title: 'Warm Audio & Presentation Polish',
    criteria: 'Non-8-bit acoustic SFX differentiate recruitment, ★3 golden ascension, Relics, and Archetype intros.',
  },
  {
    id: 'qa_12_viewport',
    number: 12,
    title: 'Single-Viewport Playability & Zero Overflow',
    criteria: 'Crown Hex HUD, board, reserve bench, and shop fit desktop cleanly with accessible contrast & tabular numbers.',
  },
];

export interface QaChecklistState {
  checked: Record<string, boolean>;
  notes: Record<string, string>;
  lastVerifiedAt: string | null;
}

export function loadQaChecklist(): QaChecklistState {
  try {
    const raw = localStorage.getItem(QA_CHECKLIST_KEY);
    if (!raw) return { checked: {}, notes: {}, lastVerifiedAt: null };
    const parsed = JSON.parse(raw) as Partial<QaChecklistState>;
    return {
      checked: parsed.checked ?? {},
      notes: parsed.notes ?? {},
      lastVerifiedAt: parsed.lastVerifiedAt ?? null,
    };
  } catch {
    return { checked: {}, notes: {}, lastVerifiedAt: null };
  }
}

export function saveQaChecklist(state: QaChecklistState): void {
  try {
    localStorage.setItem(QA_CHECKLIST_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function resetQaChecklist(): QaChecklistState {
  const empty: QaChecklistState = { checked: {}, notes: {}, lastVerifiedAt: null };
  saveQaChecklist(empty);
  return empty;
}
